-- Vérification après la migration RestrictMigrationsJournal : LECTURE SEULE, aucune donnée client.
-- SQL Editor de Supabase : coller tout le fichier, puis Run. Un seul tableau en résultat.
-- Il décrit les droits de la base : ne pas le publier ni le versionner.
WITH
roles AS (
  SELECT rolname FROM pg_roles
  WHERE rolname IN ('anon', 'authenticated', 'service_role', 'boura_api', 'boura_backup', 'boura_migrator')
),
checks (section, object, detail) AS (
  SELECT '1 migrations', 'appliquées', count(*)::text || ', dernière : ' || (array_agg(name ORDER BY timestamp DESC))[1]
  FROM public.migrations
  UNION ALL
  SELECT '2 droits sur public.migrations', r.rolname, COALESCE(
    (SELECT string_agg(p, ',' ORDER BY n)
     FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'])
            WITH ORDINALITY AS t(p, n)
     -- MAINTAIN n'existe qu'à partir de PostgreSQL 17
     WHERE CASE WHEN p = 'MAINTAIN' AND current_setting('server_version_num')::int < 170000 THEN false
                ELSE has_table_privilege(r.rolname, 'public.migrations', p) END), 'aucun')
  FROM roles r
  UNION ALL
  SELECT '3 droits sur public.migrations_id_seq', r.rolname, COALESCE(
    (SELECT string_agg(p, ',' ORDER BY n)
     FROM unnest(ARRAY['USAGE', 'SELECT', 'UPDATE']) WITH ORDINALITY AS t(p, n)
     WHERE has_sequence_privilege(r.rolname, 'public.migrations_id_seq', p)), 'aucun')
  FROM roles r
  UNION ALL
  SELECT '4 RLS', 'tables du schéma public',
         count(*)::text || ' tables, ' || count(*) FILTER (WHERE relrowsecurity)::text || ' avec RLS, sans RLS : '
         || COALESCE(string_agg(relname, ',') FILTER (WHERE NOT relrowsecurity), 'aucune')
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p')
  UNION ALL
  SELECT '5 politiques RLS', policyname, count(*)::text || ' tables'
  FROM pg_policies WHERE schemaname = 'public' GROUP BY policyname
  UNION ALL
  SELECT '5 politiques RLS', 'sur public.migrations : ' || policyname, cmd || ' pour ' || array_to_string(roles, ',')
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'migrations'
  UNION ALL
  -- Requête construite à la volée : le script reste valable sans Supabase, après une restauration d'essai
  SELECT '6 buckets', (xpath('/row/name/text()', b))[1]::text, (xpath('/row/detail/text()', b))[1]::text
  FROM unnest(xpath('/table/row', query_to_xml(
         CASE WHEN to_regclass('storage.buckets') IS NULL
              THEN 'SELECT 1 AS name WHERE false'
              ELSE $q$
                SELECT name, 'public=' || public || ' | taille max=' || COALESCE(file_size_limit::text, 'aucune') || ' | '
                       || COALESCE(cardinality(allowed_mime_types)::text || ' types : ' || array_to_string(allowed_mime_types, ','),
                                   'aucune restriction de type') AS detail
                FROM storage.buckets WHERE name IN ('bouquets', 'categories', 'products')
              $q$ END,
         false, false, ''))) AS b
)
SELECT section, object, detail FROM checks ORDER BY section, object;
