import { MigrationInterface, QueryRunner } from 'typeorm';

/** Les tables de cette date ; les suivantes appellent `boura_secure_table` dans leur migration. */
const TABLES = [
  'bouquet_colors', 'bouquet_compositions', 'bouquets', 'cash_handovers', 'categories', 'closed_dates',
  'colors', 'deliveries', 'delivery_slots', 'delivery_zones', 'emails', 'jobs', 'migrations',
  'money_transfers', 'notifications', 'order_items', 'order_payments', 'order_refunds', 'orders',
  'products', 'sessions', 'settings', 'slot_days', 'stock_movements', 'users',
];

/**
 * Ferme l'accès direct aux données : RLS sur chaque table, plus aucun droit pour les
 * rôles de la Data API Supabase, et une politique pour le compte de l'API (et une,
 * en lecture, pour la sauvegarde). Celle de l'API laisse passer toutes les lignes : l'isolation entre clients et les
 * droits des administrateurs et fleuristes restent l'affaire de NestJS.
 */
export class SecureTables1761750000000 implements MigrationInterface {
  name = 'SecureTables1761750000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ supabase, api, migrator }] = (await queryRunner.query(`
      SELECT to_regrole('anon') IS NOT NULL AS supabase,
             to_regrole('boura_api') IS NOT NULL AS api,
             to_regrole('boura_migrator') IS NOT NULL AS migrator
    `)) as { supabase: boolean; api: boolean; migrator: boolean }[];
    // Sans politique, l'API verrait des tables vides, sans aucune erreur
    if (supabase && !api) {
      throw new Error('Rôle boura_api absent : exécuter d’abord scripts/security/roles.sql');
    }

    await queryRunner.query(`
      CREATE FUNCTION public.boura_secure_table(target regclass) RETURNS void
      LANGUAGE plpgsql SET search_path = pg_catalog AS $$
      DECLARE exposed text;
      BEGIN
        EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', target);
        EXECUTE format('REVOKE ALL ON TABLE %s FROM PUBLIC', target);
        FOR exposed IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
          EXECUTE format('REVOKE ALL ON TABLE %s FROM %I', target, exposed);
        END LOOP;
        -- La sauvegarde lit tout et n'écrit rien
        IF to_regrole('boura_backup') IS NOT NULL THEN
          EXECUTE format('GRANT SELECT ON TABLE %s TO boura_backup', target);
          EXECUTE format('DROP POLICY IF EXISTS boura_backup_read ON %s', target);
          EXECUTE format('CREATE POLICY boura_backup_read ON %s FOR SELECT TO boura_backup USING (true)', target);
        END IF;
        IF to_regrole('boura_api') IS NULL THEN
          RETURN;
        END IF;
        -- L'API lit le journal des migrations pour ne pas démarrer en retard, sans l'écrire
        IF target IS NOT DISTINCT FROM to_regclass('public.migrations') THEN
          EXECUTE format('GRANT SELECT ON TABLE %s TO boura_api', target);
          EXECUTE format('DROP POLICY IF EXISTS boura_api_all ON %s', target);
          EXECUTE format('CREATE POLICY boura_api_all ON %s FOR SELECT TO boura_api USING (true)', target);
        ELSE
          EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %s TO boura_api', target);
          EXECUTE format('DROP POLICY IF EXISTS boura_api_all ON %s', target);
          EXECUTE format('CREATE POLICY boura_api_all ON %s TO boura_api USING (true) WITH CHECK (true)', target);
        END IF;
      END $$
    `);
    await queryRunner.query(`REVOKE ALL ON FUNCTION public.boura_secure_table(regclass) FROM PUBLIC`);
    await queryRunner.query(`
      DO $$
      DECLARE exposed text;
      BEGIN
        FOR exposed IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
          EXECUTE format('REVOKE ALL ON FUNCTION public.boura_secure_table(regclass) FROM %I', exposed);
          EXECUTE format('REVOKE ALL ON SEQUENCE public.migrations_id_seq FROM %I', exposed);
        END LOOP;
      END $$
    `);
    for (const table of TABLES) {
      await queryRunner.query(`SELECT public.boura_secure_table('public."${table}"')`);
    }
    if (migrator) {
      await queryRunner.query(`ALTER FUNCTION public.boura_secure_table(regclass) OWNER TO boura_migrator`);
    }
  }

  /** Les droits retirés aux rôles publics ne sont pas rendus : rien ne s'en servait. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(`DROP POLICY IF EXISTS boura_api_all ON public."${table}"`);
      await queryRunner.query(`DROP POLICY IF EXISTS boura_backup_read ON public."${table}"`);
      await queryRunner.query(`ALTER TABLE public."${table}" DISABLE ROW LEVEL SECURITY`);
    }
    await queryRunner.query(`DROP FUNCTION public.boura_secure_table(regclass)`);
  }
}
