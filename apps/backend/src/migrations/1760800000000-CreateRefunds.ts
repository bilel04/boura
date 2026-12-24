import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRefunds1760800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "order_refunds" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "order_id" uuid NOT NULL,
        "amount" numeric(10,2) NOT NULL,
        "reason" text NOT NULL,
        "handed_to" character varying(120),
        "request_id" uuid NOT NULL,
        "created_by" uuid,
        "refunded_at" TIMESTAMP NOT NULL DEFAULT now(),
        "voided_at" TIMESTAMP,
        "voided_by" uuid,
        "void_reason" text,
        CONSTRAINT "UQ_order_refunds_request_id" UNIQUE ("request_id"),
        CONSTRAINT "PK_order_refunds" PRIMARY KEY ("id"),
        CONSTRAINT "FK_order_refunds_order" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE
      )`,
    );
    await queryRunner.query('CREATE INDEX "IDX_order_refunds_order_id" ON "order_refunds" ("order_id")');
    await queryRunner.query('CREATE INDEX "IDX_order_refunds_refunded_at" ON "order_refunds" ("refunded_at")');
    await queryRunner.query('ALTER TABLE "orders" ADD "refunded_amount" numeric(10,2) NOT NULL DEFAULT \'0\'');
    await queryRunner.query('ALTER TABLE "orders" ADD "refund_pending" boolean NOT NULL DEFAULT false');
    await queryRunner.query('ALTER TABLE "order_payments" ADD "created_by" uuid');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "order_payments" DROP COLUMN "created_by"');
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN "refund_pending"');
    await queryRunner.query('ALTER TABLE "orders" DROP COLUMN "refunded_amount"');
    await queryRunner.query('DROP TABLE "order_refunds"');
  }
}
