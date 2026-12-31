-- Rôles PostgreSQL de Boura, à exécuter par l'administrateur (« postgres » sur Supabase),
-- dans le SQL Editor ou avec psql. Rejouable sans risque. Aucun mot de passe ici :
-- les définir ensuite avec `\password boura_api`, `\password boura_migrator` et
-- `\password boura_backup`.
--
--   boura_api      : l'API. Lit et écrit les données, ne touche pas au schéma.
--   boura_migrator : les migrations. Possède les objets.
--   boura_backup   : la sauvegarde. Lit tout, n'écrit rien.

BEGIN;

DO $$
BEGIN
  IF to_regrole('boura_migrator') IS NULL THEN CREATE ROLE boura_migrator LOGIN; END IF;
  IF to_regrole('boura_api') IS NULL THEN CREATE ROLE boura_api LOGIN; END IF;
  IF to_regrole('boura_backup') IS NULL THEN CREATE ROLE boura_backup LOGIN; END IF;
END $$;

-- Supabase range les extensions dans « extensions » : sans lui dans leur chemin de
-- recherche, les migrations échouent sur uuid_generate_v4(). Sans effet ailleurs.
ALTER ROLE boura_migrator SET search_path = "$user", public, extensions;
ALTER ROLE boura_api SET search_path = "$user", public, extensions;
ALTER ROLE boura_backup SET search_path = "$user", public, extensions;

-- Une requête lente, un verrou oublié ou une transaction laissée ouverte rendent leur
-- connexion au lieu de la garder. Le JIT allonge les requêtes courtes de l'API.
-- Les migrations et la sauvegarde ne sont pas concernées.
ALTER ROLE boura_api SET statement_timeout = '10s';
ALTER ROLE boura_api SET lock_timeout = '5s';
ALTER ROLE boura_api SET idle_in_transaction_session_timeout = '15s';
ALTER ROLE boura_api SET jit = off;

-- L'administrateur garde la main sur ce que le migrateur possède (et l'ancienne
-- DATABASE_URL continue de fonctionner, pour revenir en arrière)
GRANT boura_migrator TO CURRENT_USER;

GRANT USAGE ON SCHEMA public TO boura_api, boura_backup;
GRANT USAGE, CREATE ON SCHEMA public TO boura_migrator;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

DO $$
DECLARE
  item record;
  exposed text;
BEGIN
  -- Supabase range les extensions (uuid_generate_v4) dans ce schéma
  IF to_regnamespace('extensions') IS NOT NULL THEN
    GRANT USAGE ON SCHEMA extensions TO boura_api, boura_migrator, boura_backup;
  END IF;

  -- Les futurs objets n'accordent rien aux rôles exposés par la Data API
  FOR exposed IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', exposed);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', exposed);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', exposed);
  END LOOP;

  -- Les migrations ont besoin de posséder ce qu'elles modifient
  FOR item IN
    SELECT CASE c.relkind WHEN 'S' THEN 'SEQUENCE' WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW'
                          ELSE 'TABLE' END AS kind, c.oid::regclass::text AS name
    FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'S')
      AND c.relowner = CURRENT_USER::regrole
      -- ni les objets d'une extension, ni les séquences qui suivent leur table
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.classid = 'pg_class'::regclass
                      AND (d.deptype = 'e' OR (c.relkind = 'S' AND d.deptype IN ('a', 'i'))))
    UNION ALL
    SELECT 'TYPE', t.oid::regtype::text FROM pg_type t
    WHERE t.typnamespace = 'public'::regnamespace AND t.typtype IN ('e', 'd') AND t.typowner = CURRENT_USER::regrole
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = t.oid AND d.classid = 'pg_type'::regclass AND d.deptype = 'e')
    UNION ALL
    SELECT 'ROUTINE', p.oid::regprocedure::text FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.proowner = CURRENT_USER::regrole
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.classid = 'pg_proc'::regclass AND d.deptype = 'e')
  LOOP
    EXECUTE format('ALTER %s %s OWNER TO boura_migrator', item.kind, item.name);
  END LOOP;
END $$;

-- Ce que le migrateur créera : lisible par l'API, par personne d'autre
ALTER DEFAULT PRIVILEGES FOR ROLE boura_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO boura_api;
ALTER DEFAULT PRIVILEGES FOR ROLE boura_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO boura_api;
ALTER DEFAULT PRIVILEGES FOR ROLE boura_migrator IN SCHEMA public GRANT SELECT ON TABLES TO boura_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE boura_migrator IN SCHEMA public GRANT SELECT ON SEQUENCES TO boura_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE boura_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
-- pg_dump lit aussi la valeur des séquences déjà là
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO boura_backup;

-- Si la migration de sécurisation est déjà passée : droits et politiques des comptes
DO $$
DECLARE exposed text;
BEGIN
  IF to_regprocedure('public.boura_secure_table(regclass)') IS NOT NULL THEN
    -- Une restauration recrée la fonction sans ses droits : PUBLIC pourrait l'exécuter
    REVOKE ALL ON FUNCTION public.boura_secure_table(regclass) FROM PUBLIC;
    FOR exposed IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION public.boura_secure_table(regclass) FROM %I', exposed);
    END LOOP;
    PERFORM public.boura_secure_table(c.oid) FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.classid = 'pg_class'::regclass AND d.deptype = 'e');
  END IF;
END $$;

COMMIT;
