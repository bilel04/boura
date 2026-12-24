import { MigrationInterface, QueryRunner } from 'typeorm';

/** Le motif d'annulation dit au client, à part de l'historique qui reste interne. */
export class CancelReason1761800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" ADD "cancel_reason" character varying(500)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "cancel_reason"`);
  }
}
