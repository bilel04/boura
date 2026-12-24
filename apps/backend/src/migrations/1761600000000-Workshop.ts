import { MigrationInterface, QueryRunner } from 'typeorm';

/** L'atelier : la consigne d'une commande, la boutique d'un compte et la fin de son accès. */
export class Workshop1761600000000 implements MigrationInterface {
  name = 'Workshop1761600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" ADD "workshop_note" character varying(300)`);
    await queryRunner.query(`ALTER TABLE "users" ADD "shop" character varying(20) NOT NULL DEFAULT 'MIDOUN'`);
    await queryRunner.query(`ALTER TABLE "users" ADD "access_ends_on" date`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // L'ancienne version ignore les fins d'accès : un compte terminé est coupé pour de bon
    await queryRunner.query(`UPDATE "users" SET "is_active" = false WHERE "access_ends_on" < (now() AT TIME ZONE 'Africa/Tunis')::date`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "access_ends_on"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "shop"`);
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "workshop_note"`);
  }
}
