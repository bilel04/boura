import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBouquetSlug1747130000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bouquets" ADD COLUMN IF NOT EXISTS "slug" VARCHAR UNIQUE`,
    );

    // Backfill slugs for existing rows from their names. Two bouquets can share
    // a name, and a slug may already be taken: those rows get an id suffix.
    await queryRunner.query(`
      WITH computed AS (
        SELECT
          id,
          COALESCE(
            NULLIF(
              BTRIM(
                REGEXP_REPLACE(
                  REGEXP_REPLACE(
                    REGEXP_REPLACE(
                      TRANSLATE(LOWER(TRIM(name)), 'àâäáãéèêëíìîïóòôöõúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
                      '\\s+', '-', 'g'
                    ),
                    '[^a-z0-9-]+', '', 'g'
                  ),
                  '-{2,}', '-', 'g'
                ),
                '-'
              ),
              ''
            ),
            'bouquet'
          ) AS base
        FROM "bouquets"
        WHERE "slug" IS NULL
      ),
      ranked AS (
        SELECT
          c.id,
          c.base,
          ROW_NUMBER() OVER (PARTITION BY c.base ORDER BY c.id) AS rn,
          EXISTS (SELECT 1 FROM "bouquets" b WHERE b."slug" = c.base) AS taken
        FROM computed c
      )
      UPDATE "bouquets" b
      SET "slug" = CASE
        WHEN r.rn = 1 AND NOT r.taken THEN r.base
        ELSE r.base || '-' || LEFT(b.id::text, 8)
      END
      FROM ranked r
      WHERE b.id = r.id
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bouquets" DROP COLUMN IF EXISTS "slug"`);
  }
}
