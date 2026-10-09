import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBouquetSameDayDelivery1759795200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bouquets" ADD COLUMN IF NOT EXISTS "same_day_delivery" BOOLEAN NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bouquets" DROP COLUMN IF EXISTS "same_day_delivery"`,
    );
  }
}
