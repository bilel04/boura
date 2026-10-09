import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBouquetPromotion1759708800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bouquets" ADD COLUMN IF NOT EXISTS "compare_at_price" DECIMAL(10,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "bouquets" ADD COLUMN IF NOT EXISTS "badge" VARCHAR(30)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bouquets" DROP COLUMN IF EXISTS "badge"`);
    await queryRunner.query(
      `ALTER TABLE "bouquets" DROP COLUMN IF EXISTS "compare_at_price"`,
    );
  }
}
