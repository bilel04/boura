import { MigrationInterface, QueryRunner } from 'typeorm';

/** Date des messages de contact, pour les purger, et recherche d'une adresse sans parcourir les commandes. */
export class PersonalData1762000000000 implements MigrationInterface {
  name = 'PersonalData1762000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Les messages déjà là n'ont pas de date : leurs douze mois commencent aujourd'hui
    await queryRunner.query('ALTER TABLE "emails" ADD "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()');
    await queryRunner.query('CREATE INDEX "IDX_orders_email_lower" ON "orders" (LOWER("customer_email"))');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "public"."IDX_orders_email_lower"');
    await queryRunner.query('ALTER TABLE "emails" DROP COLUMN "created_at"');
  }
}
