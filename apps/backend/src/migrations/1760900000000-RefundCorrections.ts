import { MigrationInterface, QueryRunner } from 'typeorm';

export class RefundCorrections1760900000000 implements MigrationInterface {
  name = 'RefundCorrections1760900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "order_refunds" ADD "was_pending" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "refund_closed_reason" text`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "refund_closed_by" uuid`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "refund_closed_at" TIMESTAMP`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refund_closed_at"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refund_closed_by"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "refund_closed_reason"`);
    await queryRunner.query(`ALTER TABLE "order_refunds" DROP COLUMN "was_pending"`);
  }
}
