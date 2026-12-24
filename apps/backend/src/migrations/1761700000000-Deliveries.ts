import { MigrationInterface, QueryRunner } from 'typeorm';

/** Les livreurs : leur rôle, leurs arrêts, et l'argent qu'ils détiennent jusqu'à sa remise. */
export class Deliveries1761700000000 implements MigrationInterface {
  name = 'Deliveries1761700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "users_role_enum" ADD VALUE IF NOT EXISTS 'COURIER'`);
    await queryRunner.query(`CREATE TABLE "cash_handovers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courier_id" uuid NOT NULL, "shop" character varying(20) NOT NULL, "expected_amount" numeric(10, 2) NOT NULL, "counted_amount" numeric(10, 2) NOT NULL, "note" character varying(300), "received_by" uuid NOT NULL, "request_id" uuid NOT NULL, "received_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_cash_handovers_request_id" UNIQUE ("request_id"), CONSTRAINT "PK_9d2fe782af548f595632653431b" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_cash_handovers_received_at" ON "cash_handovers" ("received_at")`);
    await queryRunner.query(`CREATE TABLE "deliveries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_id" uuid NOT NULL, "courier_id" uuid NOT NULL, "date" date NOT NULL, "slot_start" TIME, "slot_end" TIME, "position" integer NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'ASSIGNED', "delivered_to" character varying(100), "failure_reason" character varying(30), "failure_note" character varying(300), "collected" numeric(10, 2) NOT NULL DEFAULT '0', "departed_at" TIMESTAMP WITH TIME ZONE, "closed_at" TIMESTAMP WITH TIME ZONE, "depart_action_id" uuid, "close_action_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a6ef225c5c5f0974e503bfb731f" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_deliveries_open_order" ON "deliveries" ("order_id") WHERE status <> 'FAILED'`);
    await queryRunner.query(`CREATE INDEX "IDX_deliveries_order_id" ON "deliveries" ("order_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_deliveries_courier_date" ON "deliveries" ("courier_id", "date")`);
    await queryRunner.query(`ALTER TABLE "order_payments" ADD "courier_id" uuid`);
    await queryRunner.query(`ALTER TABLE "order_payments" ADD "handover_id" uuid`);
    await queryRunner.query(`CREATE INDEX "IDX_order_payments_with_courier" ON "order_payments" ("courier_id") WHERE "courier_id" IS NOT NULL AND "handover_id" IS NULL`);
    await queryRunner.query(`ALTER TABLE "order_payments" ADD CONSTRAINT "FK_ee1de32487e7c631d97d468b642" FOREIGN KEY ("courier_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "order_payments" ADD CONSTRAINT "FK_c9cebffde36a8969503da00fb37" FOREIGN KEY ("handover_id") REFERENCES "cash_handovers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "deliveries" ADD CONSTRAINT "FK_789dba7900f6d25550280ad3b93" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "deliveries" ADD CONSTRAINT "FK_f493740b001c8c700ded5bc2128" FOREIGN KEY ("courier_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // L'ancienne version compte ces espèces comme entrées en caisse : faire les remises avant
    await queryRunner.query(`ALTER TABLE "deliveries" DROP CONSTRAINT "FK_f493740b001c8c700ded5bc2128"`);
    await queryRunner.query(`ALTER TABLE "deliveries" DROP CONSTRAINT "FK_789dba7900f6d25550280ad3b93"`);
    await queryRunner.query(`ALTER TABLE "order_payments" DROP CONSTRAINT "FK_c9cebffde36a8969503da00fb37"`);
    await queryRunner.query(`ALTER TABLE "order_payments" DROP CONSTRAINT "FK_ee1de32487e7c631d97d468b642"`);
    await queryRunner.query(`DROP INDEX "IDX_order_payments_with_courier"`);
    await queryRunner.query(`ALTER TABLE "order_payments" DROP COLUMN "handover_id"`);
    await queryRunner.query(`ALTER TABLE "order_payments" DROP COLUMN "courier_id"`);
    await queryRunner.query(`DROP INDEX "IDX_deliveries_courier_date"`);
    await queryRunner.query(`DROP INDEX "IDX_deliveries_order_id"`);
    await queryRunner.query(`DROP INDEX "UQ_deliveries_open_order"`);
    await queryRunner.query(`DROP TABLE "deliveries"`);
    await queryRunner.query(`DROP INDEX "IDX_cash_handovers_received_at"`);
    await queryRunner.query(`DROP TABLE "cash_handovers"`);
    // L'ancienne version ne connaît pas les livreurs : leurs comptes sont coupés
    await queryRunner.query(`UPDATE "users" SET "role" = 'FLEURISTE', "is_active" = false WHERE "role" = 'COURIER'`);
    await queryRunner.query(`ALTER TYPE "users_role_enum" RENAME TO "users_role_enum_old"`);
    await queryRunner.query(`CREATE TYPE "users_role_enum" AS ENUM('ADMIN', 'FLEURISTE')`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" TYPE "users_role_enum" USING "role"::text::"users_role_enum"`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'FLEURISTE'`);
    await queryRunner.query(`DROP TYPE "users_role_enum_old"`);
  }
}
