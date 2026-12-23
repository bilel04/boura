import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderIndexesAndDecimalDeliveryPrice1760300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Un tarif de zone à 7,5 DT ne tenait pas dans un entier
    await queryRunner.query(
      'ALTER TABLE "orders" ALTER COLUMN "delivery_price" TYPE numeric(10,2)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_orders_created_at" ON "orders" ("created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_orders_status_created_at" ON "orders" ("status", "created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_orders_delivery_date" ON "orders" ("delivery_date")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_order_items_order_id" ON "order_items" ("order_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_order_items_bouquet_id" ON "order_items" ("bouquet_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_order_payments_order_id" ON "order_payments" ("order_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_order_payments_paid_at" ON "order_payments" ("paid_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_stock_movements_product_created" ON "stock_movements" ("product_id", "created_at")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_stock_movements_reference" ON "stock_movements" ("reference_type", "reference_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_bouquet_compositions_product_id" ON "bouquet_compositions" ("product_id")',
    );
    await this.alignBouquetColors(queryRunner);
  }

  // Mettre les contraintes en accord avec les entités. Une base créée autrefois
  // par `synchronize` porte d'autres noms et laisse supprimer une couleur utilisée.
  private async alignBouquetColors(queryRunner: QueryRunner): Promise<void> {
    for (const name of [
      'FK_d2dc584bc2ad66fdbeba65b3821',
      'FK_901513dfe435397e09a6848aad7',
      'FK_bouquet_colors_bouquet',
      'FK_bouquet_colors_color',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "bouquet_colors" DROP CONSTRAINT IF EXISTS "${name}"`,
      );
    }
    await queryRunner.query(
      'ALTER TABLE "bouquet_colors" ADD CONSTRAINT "FK_bouquet_colors_bouquet" FOREIGN KEY ("bouquet_id") REFERENCES "bouquets"("id") ON DELETE CASCADE',
    );
    await queryRunner.query(
      'ALTER TABLE "bouquet_colors" ADD CONSTRAINT "FK_bouquet_colors_color" FOREIGN KEY ("color_id") REFERENCES "colors"("id") ON DELETE RESTRICT',
    );
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_bouquet_colors_color_id"');
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_d2dc584bc2ad66fdbeba65b382" ON "bouquet_colors" ("bouquet_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_901513dfe435397e09a6848aad" ON "bouquet_colors" ("color_id")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_orders_created_at"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_orders_status_created_at"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_orders_delivery_date"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_order_items_order_id"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_order_items_bouquet_id"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_order_payments_order_id"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_order_payments_paid_at"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_stock_movements_product_created"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_stock_movements_reference"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_bouquet_compositions_product_id"');
    await queryRunner.query(
      'ALTER TABLE "orders" ALTER COLUMN "delivery_price" TYPE integer USING round("delivery_price")',
    );
  }
}
