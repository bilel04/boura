import { MigrationInterface, QueryRunner } from 'typeorm';

/** Paiement d'avance (C4) : ajouts seulement. */
export class AddPrepayment1761300000000 implements MigrationInterface {
  name = 'AddPrepayment1761300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "public"."orders_status_enum" ADD VALUE IF NOT EXISTS 'AWAITING_PAYMENT' AFTER 'PENDING'`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "payment_choice" character varying(20)`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "payment_due_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`CREATE TABLE "money_transfers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_id" uuid NOT NULL, "service" character varying(20) NOT NULL, "reference" character varying(40), "sender_name" character varying(100), "country" character varying(60), "status" character varying(12) NOT NULL DEFAULT 'DECLARED', "payment_id" uuid, "handled_by" uuid, "handled_at" TIMESTAMP WITH TIME ZONE, "rejection_reason" character varying(300), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_241097e0f4fa6ce29ee87a9fe05" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE INDEX "IDX_money_transfers_order_id" ON "money_transfers" ("order_id")`);
    await queryRunner.query(`ALTER TABLE "money_transfers" ADD CONSTRAINT "FK_605ec419d26b16d6c76c9cbd3c3" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // La valeur d'énumération reste : PostgreSQL ne sait pas la retirer
    await queryRunner.query(`DROP TABLE "money_transfers"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "payment_due_at"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "payment_choice"`);
  }
}
