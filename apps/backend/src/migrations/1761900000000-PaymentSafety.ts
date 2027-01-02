import { MigrationInterface, QueryRunner } from 'typeorm';

/** Encaissements sans doublon, et journal des changements du compte bancaire. */
export class PaymentSafety1761900000000 implements MigrationInterface {
  name = 'PaymentSafety1761900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "order_payments" ADD "request_id" uuid');
    await queryRunner.query(
      'ALTER TABLE "order_payments" ADD CONSTRAINT "UQ_order_payments_request_id" UNIQUE ("request_id")',
    );
    await queryRunner.query(
      `CREATE TABLE "payment_details_changes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "changed_by" uuid NOT NULL,
        "previous" jsonb NOT NULL,
        "next" jsonb NOT NULL,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_payment_details_changes" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(`SELECT public.boura_secure_table('public.payment_details_changes')`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "payment_details_changes"');
    await queryRunner.query('ALTER TABLE "order_payments" DROP CONSTRAINT "UQ_order_payments_request_id"');
    await queryRunner.query('ALTER TABLE "order_payments" DROP COLUMN "request_id"');
  }
}
