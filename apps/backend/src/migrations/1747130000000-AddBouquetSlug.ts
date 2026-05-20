import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBouquetSlug1747130000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bouquets" ADD COLUMN IF NOT EXISTS "slug" VARCHAR UNIQUE`,
    );

    // Backfill slugs for existing rows from their names
    await queryRunner.query(`
      UPDATE "bouquets"
      SET "slug" = LOWER(
        REGEXP_REPLACE(
          REGEXP_REPLACE(
            REGEXP_REPLACE(TRIM(name), '\\s+', '-', 'g'),
            '[^\\w-]+', '', 'g'
          ),
          '-{2,}', '-', 'g'
        )
      )
      WHERE "slug" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bouquets" DROP COLUMN IF EXISTS "slug"`);
  }
}
