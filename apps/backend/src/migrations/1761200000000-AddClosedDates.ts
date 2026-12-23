import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClosedDates1761200000000 implements MigrationInterface {
  name = 'AddClosedDates1761200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "closed_dates" ("date" date NOT NULL, "note" character varying(200), CONSTRAINT "PK_4ca0818803f99e4aee37c583451" PRIMARY KEY ("date"))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "closed_dates"`);
  }
}
