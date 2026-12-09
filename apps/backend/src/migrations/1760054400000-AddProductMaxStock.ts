import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductMaxStock1760054400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "max_stock" integer');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "products" DROP COLUMN IF EXISTS "max_stock"');
  }
}
