import { MigrationInterface, QueryRunner } from 'typeorm';

/** La révocation passe par la table `sessions` : la version des jetons ne sert plus. */
export class DropUserTokenVersion1760700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "users" DROP COLUMN IF EXISTS "token_version"');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "token_version" integer NOT NULL DEFAULT 0',
    );
  }
}
