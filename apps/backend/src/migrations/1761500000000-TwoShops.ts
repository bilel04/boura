import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Midoun et Houmt Souk. L'existant appartient à Midoun ; Houmt Souk reçoit une copie de la semaine type,
 * inactive : l'ancienne version, encore en service pendant le déploiement, ne l'affiche pas.
 */
export class TwoShops1761500000000 implements MigrationInterface {
  name = 'TwoShops1761500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['delivery_slots', 'delivery_zones', 'orders', 'order_payments', 'order_refunds', 'closed_dates']) {
      await queryRunner.query(`ALTER TABLE "${table}" ADD "shop" character varying(20) NOT NULL DEFAULT 'MIDOUN'`);
    }
    await queryRunner.query(`ALTER TABLE "closed_dates" DROP CONSTRAINT "PK_4ca0818803f99e4aee37c583451"`);
    await queryRunner.query(`ALTER TABLE "closed_dates" ADD CONSTRAINT "PK_closed_dates" PRIMARY KEY ("date", "shop")`);
    // Une journée fermée jusqu'ici l'était pour toute l'activité
    await queryRunner.query(`INSERT INTO "closed_dates" ("date", "note", "shop") SELECT "date", "note", 'HOUMT_SOUK' FROM "closed_dates"`);

    await queryRunner.query(`DROP INDEX "public"."UQ_delivery_slots_active_hours"`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_delivery_slots_active_hours" ON "delivery_slots" ("shop", "weekday", "start_time", "end_time") WHERE "is_active"`);
    await queryRunner.query(`
      INSERT INTO "delivery_slots" ("shop", "weekday", "start_time", "end_time", "capacity", "allows_delivery", "allows_pickup", "is_active")
      SELECT 'HOUMT_SOUK', "weekday", "start_time", "end_time", "capacity", "allows_delivery", "allows_pickup", false
      FROM "delivery_slots" WHERE "is_active"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Échoue si des commandes portent un créneau de Houmt Souk : elles ne se perdent pas en silence
    await queryRunner.query(`DELETE FROM "delivery_slots" WHERE "shop" = 'HOUMT_SOUK'`);
    await queryRunner.query(`DROP INDEX "public"."UQ_delivery_slots_active_hours"`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_delivery_slots_active_hours" ON "delivery_slots" ("weekday", "start_time", "end_time") WHERE "is_active"`);
    // L'ancien schéma ferme toute l'activité : une fermeture propre à Houmt Souk ne doit pas fermer Midoun
    await queryRunner.query(`DELETE FROM "closed_dates" WHERE "shop" = 'HOUMT_SOUK'`);
    await queryRunner.query(`ALTER TABLE "closed_dates" DROP CONSTRAINT "PK_closed_dates"`);
    await queryRunner.query(`ALTER TABLE "closed_dates" ADD CONSTRAINT "PK_4ca0818803f99e4aee37c583451" PRIMARY KEY ("date")`);
    for (const table of ['delivery_slots', 'delivery_zones', 'orders', 'order_payments', 'order_refunds', 'closed_dates']) {
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "shop"`);
    }
  }
}
