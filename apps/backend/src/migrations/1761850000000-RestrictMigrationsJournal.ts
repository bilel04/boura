import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Le journal des migrations ne laisse que la lecture au compte de l'API.
 *
 * Sur une base neuve, le migrateur crée la table `migrations` : elle reçoit les
 * droits par défaut posés par `roles.sql` (lecture et écriture pour `boura_api`),
 * et `boura_secure_table` ajoutait la lecture sans rien retirer. La RLS bloquait
 * les écritures, pas les privilèges. La fonction retire désormais tout avant de
 * rendre la lecture, à chaque appel : `roles.sql` et la restauration la rejouent.
 */
export class RestrictMigrationsJournal1761850000000 implements MigrationInterface {
  name = 'RestrictMigrationsJournal1761850000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // CREATE OR REPLACE garde le propriétaire et les droits d'exécution de la fonction
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.boura_secure_table(target regclass) RETURNS void
      LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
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
          EXECUTE format('REVOKE ALL ON TABLE %s FROM boura_api', target);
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
    await queryRunner.query(`SELECT public.boura_secure_table('public.migrations')`);

    // REVOKE par un compte qui n'a pas la main sur la table n'est qu'un avertissement :
    // on vérifie le résultat. CASE : sans le rôle, has_table_privilege lèverait une erreur
    const [{ writable }] = (await queryRunner.query(`
      SELECT CASE WHEN to_regrole('boura_api') IS NULL THEN false
                  ELSE has_table_privilege('boura_api', 'public.migrations', 'INSERT, UPDATE, DELETE, TRUNCATE')
             END AS writable
    `)) as { writable: boolean }[];
    if (writable) {
      throw new Error('boura_api peut encore écrire public.migrations : vérifier le propriétaire de la table et ses droits');
    }
  }

  /**
   * Volontairement vide : revenir en arrière ne doit pas rendre à l'API l'écriture du
   * journal. La version précédente du code fonctionne avec la lecture seule.
   */
  public async down(): Promise<void> {}
}
