import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBouquetListIndexes1759622400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bouquets_category_id" ON "bouquets" ("category_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bouquets_status" ON "bouquets" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bouquets_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bouquets_category_id"`);
  }
}
