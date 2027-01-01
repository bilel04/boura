-- À exécuter avant la migration PositiveAmounts, sur dev puis sur prod. Lecture seule.
-- Aucun résultat : la migration passera. Sinon, corriger les lignes listées d'abord.
SELECT 'products' AS table_name, id::text AS ligne FROM products WHERE price < 0 OR stock_quantity < 0 OR max_stock < 0 OR stock_alert_threshold < 0
UNION ALL
SELECT 'stock_movements' AS table_name, id::text AS ligne FROM stock_movements WHERE quantity < 0 OR previous_quantity < 0 OR new_quantity < 0
UNION ALL
SELECT 'bouquets' AS table_name, id::text AS ligne FROM bouquets WHERE price < 0 OR compare_at_price < 0
UNION ALL
SELECT 'bouquet_compositions' AS table_name, id::text AS ligne FROM bouquet_compositions WHERE quantity <= 0
UNION ALL
SELECT 'delivery_zones' AS table_name, id::text AS ligne FROM delivery_zones WHERE price < 0
UNION ALL
SELECT 'delivery_slots' AS table_name, id::text AS ligne FROM delivery_slots WHERE capacity < 0
UNION ALL
SELECT 'slot_days' AS table_name, slot_id::text || ' ' || date::text AS ligne FROM slot_days WHERE capacity < 0
UNION ALL
SELECT 'orders' AS table_name, id::text AS ligne FROM orders WHERE delivery_price < 0 OR total_amount < 0 OR discount_amount < 0 OR final_amount < 0 OR paid_amount < 0 OR deposit_amount < 0 OR refunded_amount < 0
UNION ALL
SELECT 'order_items' AS table_name, id::text AS ligne FROM order_items WHERE unit_price < 0 OR subtotal < 0 OR quantity <= 0
UNION ALL
SELECT 'order_payments' AS table_name, id::text AS ligne FROM order_payments WHERE amount < 0 OR discount_amount < 0
UNION ALL
SELECT 'order_refunds' AS table_name, id::text AS ligne FROM order_refunds WHERE amount < 0
UNION ALL
SELECT 'cash_handovers' AS table_name, id::text AS ligne FROM cash_handovers WHERE expected_amount < 0 OR counted_amount < 0
UNION ALL
SELECT 'deliveries' AS table_name, id::text AS ligne FROM deliveries WHERE collected < 0;
