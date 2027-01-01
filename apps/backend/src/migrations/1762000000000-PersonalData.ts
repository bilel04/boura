import { MigrationInterface, QueryRunner } from 'typeorm';

/** Date des messages de contact, pour les purger, et recherche d'une adresse sans parcourir les commandes. */
export class PersonalData1762000000000 implements MigrationInterface {
  name = 'PersonalData1762000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Les messages déjà là n'ont pas de date : leurs douze mois commencent aujourd'hui
    await queryRunner.query('ALTER TABLE "emails" ADD "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()');
    await queryRunner.query('CREATE INDEX "IDX_orders_email_lower" ON "orders" (LOWER("customer_email"))');
    // Les alertes déjà écrites reprenaient le nom et l'adresse du visiteur, sans jamais être purgées
    await queryRunner.query(
      `UPDATE "notifications" SET "payload" = jsonb_set("payload", '{reference}', to_jsonb(
         CASE "payload"->>'jobType' WHEN 'CONTACT_MESSAGE' THEN 'Message de contact' ELSE 'Accusé de réception' END))
       WHERE "type" = 'EMAIL_FAILED' AND "payload"->>'jobType' IN ('CONTACT_MESSAGE', 'CONTACT_ACKNOWLEDGEMENT')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "public"."IDX_orders_email_lower"');
    await queryRunner.query('ALTER TABLE "emails" DROP COLUMN "created_at"');
  }
}
