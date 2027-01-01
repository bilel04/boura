import { MigrationInterface, QueryRunner } from 'typeorm';

/** Aucun stock, montant ou capacité sous zéro, aucune quantité nulle. */
const RULES: [table: string, condition: string][] = [
  ['products', '"price" >= 0 AND "stock_quantity" >= 0 AND "max_stock" >= 0 AND "stock_alert_threshold" >= 0'],
  ['stock_movements', '"quantity" >= 0 AND "previous_quantity" >= 0 AND "new_quantity" >= 0'],
  ['bouquets', '"price" >= 0 AND "compare_at_price" >= 0'],
  ['bouquet_compositions', '"quantity" > 0'],
  ['delivery_zones', '"price" >= 0'],
  ['delivery_slots', '"capacity" >= 0'],
  ['slot_days', '"capacity" >= 0'],
  ['orders', '"delivery_price" >= 0 AND "total_amount" >= 0 AND "discount_amount" >= 0 AND "final_amount" >= 0 AND "paid_amount" >= 0 AND "deposit_amount" >= 0 AND "refunded_amount" >= 0'],
  ['order_items', '"unit_price" >= 0 AND "subtotal" >= 0 AND "quantity" > 0'],
  ['order_payments', '"amount" >= 0 AND "discount_amount" >= 0'],
  ['order_refunds', '"amount" >= 0'],
  ['cash_handovers', '"expected_amount" >= 0 AND "counted_amount" >= 0'],
  ['deliveries', '"collected" >= 0'],
];

/**
 * Échoue si une ligne déjà enregistrée enfreint une règle : la trouver avec
 * scripts/verifier-montants.sql, la corriger, puis relancer.
 */
export class PositiveAmounts1763000000000 implements MigrationInterface {
  name = 'PositiveAmounts1763000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, condition] of RULES) {
      await queryRunner.query(`ALTER TABLE "${table}" ADD CONSTRAINT "CHK_${table}_positive" CHECK (${condition})`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table] of RULES) {
      await queryRunner.query(`ALTER TABLE "${table}" DROP CONSTRAINT "CHK_${table}_positive"`);
    }
  }
}
