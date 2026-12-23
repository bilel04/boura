import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSlots1761000000000 implements MigrationInterface {
  name = 'CreateSlots1761000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "delivery_slots" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "weekday" smallint NOT NULL, "start_time" TIME NOT NULL, "end_time" TIME NOT NULL, "capacity" integer NOT NULL, "allows_delivery" boolean NOT NULL DEFAULT true, "allows_pickup" boolean NOT NULL DEFAULT true, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_c1005da1a08b716d3dbe3b6f5a7" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "slot_days" ("slot_id" uuid NOT NULL, "date" date NOT NULL, "capacity" integer, "note" character varying(200), CONSTRAINT "PK_ae85043388895fc70c00c6b52d3" PRIMARY KEY ("slot_id", "date"))`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "slot_id" uuid`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "slot_start" TIME`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "slot_end" TIME`);
    await queryRunner.query(`CREATE INDEX "IDX_orders_slot_date" ON "orders" ("slot_id", "delivery_date")`);
    await queryRunner.query(`ALTER TABLE "slot_days" ADD CONSTRAINT "FK_97f167a2af41ddba0a7dbf21d94" FOREIGN KEY ("slot_id") REFERENCES "delivery_slots"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_74310ead1912528475708c8da36" FOREIGN KEY ("slot_id") REFERENCES "delivery_slots"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    // Point de départ (décision DC2), corrigé ensuite depuis l'écran « Créneaux »
    await queryRunner.query(`
      INSERT INTO "delivery_slots" ("weekday", "start_time", "end_time", "capacity")
      SELECT day, start_time::time, end_time::time, 5
      FROM generate_series(0, 6) AS day,
           (VALUES ('09:00', '12:00'), ('14:00', '18:00'), ('18:00', '21:00')) AS t(start_time, end_time)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_74310ead1912528475708c8da36"`);
    await queryRunner.query(`ALTER TABLE "slot_days" DROP CONSTRAINT "FK_97f167a2af41ddba0a7dbf21d94"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_orders_slot_date"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "slot_end"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "slot_start"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "slot_id"`);
    await queryRunner.query(`DROP TABLE "slot_days"`);
    await queryRunner.query(`DROP TABLE "delivery_slots"`);
  }
}
