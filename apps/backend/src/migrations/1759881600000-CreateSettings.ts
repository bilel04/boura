import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSettings1759881600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "settings" (
        "key" VARCHAR(64) PRIMARY KEY,
        "value" VARCHAR(255) NOT NULL,
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "settings"`);
  }
}
