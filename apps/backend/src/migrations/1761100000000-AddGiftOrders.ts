import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGiftOrders1761100000000 implements MigrationInterface {
  name = 'AddGiftOrders1761100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" ADD "is_gift" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "recipient_name" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "recipient_phone" character varying(20)`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "card_message" character varying(300)`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "card_anonymous" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "client_request_id" uuid`);
    await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "UQ_orders_client_request_id" UNIQUE ("client_request_id")`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "client_request_hash" character varying(64)`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "stock_taken_at" TIMESTAMP`);
    await queryRunner.query(`ALTER TABLE "orders" ADD "closed_at" TIMESTAMP`);

    // Avant cette version, la confirmation sortait déjà les fleurs : pas une seconde fois
    await queryRunner.query(
      `UPDATE "orders" SET "stock_taken_at" = "updated_at" WHERE "status" IN ('CONFIRMED', 'PREPARING', 'READY', 'DELIVERED')`,
    );
    await queryRunner.query(
      `UPDATE "orders" SET "closed_at" = "updated_at" WHERE "status" IN ('DELIVERED', 'CANCELLED')`,
    );

    // Adresses et numéros sous la même forme partout
    await queryRunner.query(`UPDATE "orders" SET "customer_email" = lower(trim("customer_email"))`);
    await queryRunner.query(`
      UPDATE "orders" SET "customer_phone" = '+216' || regexp_replace("customer_phone", '\\s', '', 'g')
      WHERE regexp_replace("customer_phone", '\\s', '', 'g') ~ '^\\d{8}$'`);

    // `total_amount` = articles et livraison, aussi pour les commandes du site
    await queryRunner.query(`
      UPDATE "orders" o SET "total_amount" = o."total_amount" + o."delivery_price"
      WHERE o."order_source" = 'APP' AND o."created_by" IS NULL AND o."delivery_price" > 0
        AND o."total_amount" = (SELECT COALESCE(SUM(i."subtotal"), 0) FROM "order_items" i WHERE i."order_id" = o."id")`);
    const wrong: { order_number: string }[] = await queryRunner.query(`
      SELECT o."order_number" FROM "orders" o
      WHERE o."order_source" = 'APP' AND o."created_by" IS NULL
        AND abs(o."final_amount" - GREATEST(o."total_amount" - o."discount_amount"
          - (SELECT COALESCE(SUM(p."discount_amount"), 0) FROM "order_payments" p WHERE p."order_id" = o."id"), 0)) > 0.005
      LIMIT 1`);
    if (wrong.length) {
      throw new Error(`Total incohérent pour la commande ${wrong[0].order_number} : migration interrompue`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "orders" SET "total_amount" = "total_amount" - "delivery_price"
      WHERE "order_source" = 'APP' AND "created_by" IS NULL`);
    for (const column of [
      'closed_at', 'stock_taken_at', 'client_request_hash', 'client_request_id', 'card_anonymous',
      'card_message', 'recipient_phone', 'recipient_name', 'is_gift',
    ]) {
      await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "${column}"`);
    }
  }
}
