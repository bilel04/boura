-- Audit des droits de la base Boura : LECTURE SEULE, aucune donnée client.
-- Ne renvoie que des noms d'objets, de rôles et de droits.
--
-- Dashboard Supabase : SQL Editor, coller tout le fichier, Run, puis exporter en CSV.
-- En ligne de commande (vérifie au passage le certificat livré avec l'API) :
--   PGSSLMODE=verify-full PGSSLROOTCERT=apps/backend/certs/supabase-prod-ca-2021.crt \
--   psql "$DATABASE_URL" --csv -f scripts/security/audit-permissions.sql
--
-- Le résultat décrit les faiblesses de la base : ne pas le publier ni le versionner.

WITH
watched AS (
  SELECT oid, rolname FROM pg_roles
  WHERE rolname IN ('anon', 'authenticated', 'service_role', 'authenticator',
                    'postgres', 'boura_api', 'boura_migrator', 'boura_backup', current_user)
),
schemas AS (
  SELECT oid, nspname, nspowner, nspacl FROM pg_namespace
  WHERE nspname NOT LIKE 'pg\_%' AND nspname <> 'information_schema'
),
relations AS (
  SELECT c.oid, c.relkind, c.relname, c.relowner, c.relacl, c.relrowsecurity,
         c.relforcerowsecurity, c.reloptions, s.nspname
  FROM pg_class c JOIN schemas s ON s.oid = c.relnamespace
  WHERE s.nspname IN ('public', 'storage', 'graphql_public') AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
),
report (section, object, detail) AS (
  SELECT '01 serveur', 'version', current_setting('server_version')
  UNION ALL
  SELECT '01 serveur', 'connexion chiffrée',
         COALESCE((SELECT ssl::text FROM pg_stat_ssl WHERE pid = pg_backend_pid()), 'inconnu')
         || ' (vue depuis le pooler si la connexion passe par lui)'
  UNION ALL
  SELECT '02 rôle', r.rolname,
         concat_ws(' ', CASE WHEN r.rolcanlogin THEN 'LOGIN' END, CASE WHEN r.rolsuper THEN 'SUPERUSER' END,
                   CASE WHEN r.rolcreatedb THEN 'CREATEDB' END, CASE WHEN r.rolcreaterole THEN 'CREATEROLE' END,
                   CASE WHEN r.rolbypassrls THEN 'BYPASSRLS' END,
                   'membre de: ' || (SELECT string_agg(g.rolname, ',' ORDER BY g.rolname)
                                     FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid
                                     WHERE m.member = r.oid))
  FROM pg_roles r JOIN watched w ON w.oid = r.oid
  UNION ALL
  SELECT '03 schémas exposés par la Data API', r.rolname, setting
  FROM pg_roles r, unnest(r.rolconfig) AS setting
  WHERE r.rolname = 'authenticator' AND setting LIKE 'pgrst.%'
  UNION ALL
  SELECT '04 schéma', s.nspname,
         'propriétaire ' || pg_get_userbyid(s.nspowner) || ' | ' || COALESCE(
           (SELECT string_agg(COALESCE(g.rolname, 'PUBLIC') || ':' || a.privilege_type, ', ' ORDER BY 1)
            FROM aclexplode(s.nspacl) a LEFT JOIN pg_roles g ON g.oid = a.grantee), 'droits par défaut')
  FROM schemas s
  UNION ALL
  SELECT '05 table ou vue', nspname || '.' || relname,
         concat_ws(' | ', 'type ' || relkind::text, 'propriétaire ' || pg_get_userbyid(relowner),
                   CASE WHEN relkind IN ('r', 'p') THEN 'rls=' || relrowsecurity || ' force=' || relforcerowsecurity END,
                   CASE WHEN relkind IN ('v', 'm') THEN 'options=' || COALESCE(array_to_string(reloptions, ','), 'aucune') END)
  FROM relations WHERE relkind <> 'S'
  UNION ALL
  SELECT '06 droit sur objet', nspname || '.' || relname,
         COALESCE(g.rolname, 'PUBLIC') || ': ' || string_agg(a.privilege_type, ',' ORDER BY a.privilege_type)
  FROM relations CROSS JOIN LATERAL aclexplode(relacl) a
  LEFT JOIN pg_roles g ON g.oid = a.grantee
  WHERE a.grantee = 0 OR a.grantee IN (SELECT oid FROM watched)
  GROUP BY nspname, relname, g.rolname
  UNION ALL
  SELECT '07 droit sur colonne', r.nspname || '.' || r.relname || '.' || c.attname,
         COALESCE(g.rolname, 'PUBLIC') || ': ' || a.privilege_type
  FROM relations r JOIN pg_attribute c ON c.attrelid = r.oid AND c.attacl IS NOT NULL
  CROSS JOIN LATERAL aclexplode(c.attacl) a LEFT JOIN pg_roles g ON g.oid = a.grantee
  UNION ALL
  SELECT '08 fonction', s.nspname || '.' || p.proname,
         concat_ws(' | ', 'propriétaire ' || pg_get_userbyid(p.proowner),
                   CASE WHEN p.prosecdef THEN 'SECURITY DEFINER' END,
                   COALESCE('droits ' || array_to_string(p.proacl, ' '), 'exécutable par PUBLIC (défaut)'))
  FROM pg_proc p JOIN schemas s ON s.oid = p.pronamespace
  WHERE s.nspname = 'public'
  UNION ALL
  SELECT '09 droits par défaut des futurs objets',
         pg_get_userbyid(d.defaclrole) || ' dans ' || COALESCE(n.nspname, '(tous les schémas)'),
         'type ' || d.defaclobjtype::text || ' : ' || array_to_string(d.defaclacl, ' ')
  FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
  UNION ALL
  SELECT '10 politique RLS', schemaname || '.' || tablename,
         concat_ws(' | ', policyname, cmd, 'rôles ' || array_to_string(roles, ','),
                   'using ' || qual, 'check ' || with_check)
  FROM pg_policies WHERE schemaname IN ('public', 'storage')
  UNION ALL
  SELECT '11 extension', e.extname, 'schéma ' || n.nspname
  FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
  UNION ALL
  -- Une requête construite à la volée : le script reste valable hors de Supabase.
  -- La liste des types est mise en texte avant le passage en XML, qui l'éclaterait en
  -- éléments ; « illisible » signale une lecture ratée, jamais une absence de restriction
  SELECT '12 bucket', (xpath('/row/id/text()', b))[1]::text,
         'public=' || COALESCE((xpath('/row/public/text()', b))[1]::text, 'illisible')
         || ' | taille max=' || COALESCE((xpath('/row/max_size/text()', b))[1]::text, 'illisible')
         || ' | types=' || COALESCE((xpath('/row/mime_types/text()', b))[1]::text, 'illisible')
  FROM unnest(xpath('/table/row', query_to_xml(
         CASE WHEN to_regclass('storage.buckets') IS NULL
              THEN 'SELECT 1 AS id WHERE false'
              ELSE $q$
                SELECT id, public, COALESCE(file_size_limit::text, 'aucune') AS max_size,
                       CASE WHEN allowed_mime_types IS NULL THEN 'tous'
                            WHEN cardinality(allowed_mime_types) = 0 THEN 'liste vide (à vérifier)'
                            ELSE (SELECT string_agg(t, ',' ORDER BY t COLLATE "C") FROM unnest(allowed_mime_types) AS t)
                       END AS mime_types
                FROM storage.buckets
              $q$ END,
         false, false, ''))) AS b
)
SELECT section, object, detail FROM report ORDER BY section, object, detail;
