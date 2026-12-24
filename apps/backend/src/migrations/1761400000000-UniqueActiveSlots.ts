import { MigrationInterface, QueryRunner } from 'typeorm';

/** Un seul créneau actif par jour et par horaire : un double doublait la capacité. */
export class UniqueActiveSlots1761400000000 implements MigrationInterface {
  name = 'UniqueActiveSlots1761400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const duplicates: { weekday: number; start_time: string; end_time: string; ids: string }[] = await queryRunner.query(`
      SELECT "weekday", "start_time", "end_time", string_agg("id"::text, ', ') AS "ids"
      FROM "delivery_slots" WHERE "is_active"
      GROUP BY "weekday", "start_time", "end_time" HAVING count(*) > 1
      ORDER BY "weekday", "start_time"
    `);
    if (duplicates.length) {
      const list = duplicates.map(d => `  jour ${d.weekday}, ${d.start_time}-${d.end_time} : ${d.ids}`).join('\n');
      throw new Error(`Créneaux en double à désactiver avant la migration (0 = dimanche) :\n${list}`);
    }
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_delivery_slots_active_hours" ON "delivery_slots" ("weekday", "start_time", "end_time") WHERE "is_active"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_delivery_slots_active_hours"`);
  }
}
