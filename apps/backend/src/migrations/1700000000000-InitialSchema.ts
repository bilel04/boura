import { MigrationInterface, QueryRunner } from 'typeorm';

// Schéma tel qu'il était avant les migrations datées : il n'existait dans aucun
// fichier. Les bases déjà créées le possèdent, la migration ne les touche pas.
const STATEMENTS = [
  `CREATE TYPE "users_role_enum" AS ENUM('ADMIN', 'FLEURISTE')`,
  `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "password_hash" character varying NOT NULL, "name" character varying NOT NULL, "role" "users_role_enum" NOT NULL DEFAULT 'FLEURISTE', "is_active" boolean NOT NULL DEFAULT true, "last_login_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
  `CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "description" text NOT NULL, "price" numeric(10,2) NOT NULL, "stock_quantity" integer NOT NULL DEFAULT '0', "stock_alert_threshold" integer NOT NULL DEFAULT '10', "unit" character varying NOT NULL DEFAULT 'piece', "images" jsonb, "is_available" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`,
  `CREATE TYPE "order_items_product_type_enum" AS ENUM('BOUQUET', 'CUSTOM')`,
  `CREATE TABLE "order_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_id" uuid NOT NULL, "product_type" "order_items_product_type_enum" NOT NULL DEFAULT 'BOUQUET', "bouquet_id" character varying, "bouquet_name" character varying NOT NULL, "bouquet_image" character varying, "custom_composition" jsonb, "quantity" integer NOT NULL DEFAULT '1', "unit_price" numeric(10,2) NOT NULL, "subtotal" numeric(10,2) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`,
  `CREATE TYPE "orders_delivery_type_enum" AS ENUM('MAGASIN', 'LIVRAISON')`,
  `CREATE TYPE "orders_status_enum" AS ENUM('DRAFT', 'PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED')`,
  `CREATE TYPE "orders_payment_status_enum" AS ENUM('PENDING', 'PARTIAL', 'PAID', 'FAILED', 'REFUNDED', 'CANCELLED')`,
  `CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_number" character varying NOT NULL, "verification_token" character varying NOT NULL, "customer_name" character varying NOT NULL, "customer_email" character varying NOT NULL, "customer_phone" character varying NOT NULL, "delivery_type" "orders_delivery_type_enum" NOT NULL DEFAULT 'LIVRAISON', "delivery_address" text, "delivery_date" date NOT NULL, "delivery_time" TIME, "delivery_notes" text, "delivery_zone" character varying NOT NULL, "delivery_price" integer NOT NULL, "total_amount" numeric(10,2) NOT NULL, "status" "orders_status_enum" NOT NULL DEFAULT 'PENDING', "payment_status" "orders_payment_status_enum" NOT NULL DEFAULT 'PENDING', "discount_amount" numeric(10,2) NOT NULL DEFAULT '0', "discount_notes" text, "final_amount" numeric(10,2) NOT NULL DEFAULT '0', "paid_amount" numeric(10,2) NOT NULL DEFAULT '0', "deposit_amount" numeric(10,2) NOT NULL DEFAULT '0', "order_source" character varying(20) NOT NULL DEFAULT 'APP', "notes" text, "created_by" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_75eba1c6b1a66b09f2a97e6927b" UNIQUE ("order_number"), CONSTRAINT "UQ_22ba0941b1757591436393e6b11" UNIQUE ("verification_token"), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`,
  `CREATE TABLE "order_payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "order_id" uuid NOT NULL, "amount" numeric(10,2) NOT NULL, "discount_amount" numeric(10,2) NOT NULL DEFAULT '0', "payment_method" character varying(30) NOT NULL DEFAULT 'CASH', "payment_type" character varying(20) NOT NULL DEFAULT 'PAYMENT', "payment_status" character varying(20) NOT NULL, "notes" text, "paid_at" TIMESTAMP NOT NULL DEFAULT now(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_bc14b014a69d39c7bbc4a154b69" PRIMARY KEY ("id"))`,
  `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" character varying(50) NOT NULL, "payload" jsonb NOT NULL, "read_by" uuid array NOT NULL DEFAULT '{}', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "expires_at" TIMESTAMP, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
  `CREATE TABLE "emails" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "email" character varying NOT NULL, "phone_number" character varying NOT NULL, "subject" character varying NOT NULL, "message" character varying NOT NULL, CONSTRAINT "PK_a54dcebef8d05dca7e839749571" PRIMARY KEY ("id"))`,
  `CREATE TABLE "delivery_zones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "price" numeric(10,2) NOT NULL, "description" character varying(255), "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_03aaaa541dc091f178fcc2124d7" UNIQUE ("name"), CONSTRAINT "PK_88bc4c12be62436a61930cf34a9" PRIMARY KEY ("id"))`,
  `CREATE TABLE "categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "slug" character varying NOT NULL, "description" text, "image_url" character varying, "display_order" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_420d9f679d41281f282f5bc7d09" UNIQUE ("slug"), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`,
  `CREATE TYPE "bouquets_status_enum" AS ENUM('available', 'on_order', 'out_of_stock')`,
  `CREATE TABLE "bouquets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "category_id" uuid NOT NULL, "name" character varying NOT NULL, "description" text NOT NULL, "price" numeric(10,2), "is_featured" boolean NOT NULL DEFAULT false, "status" "bouquets_status_enum" NOT NULL DEFAULT 'available', "images" jsonb DEFAULT '{}', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_54094e6cf7caa251ed8a59ce0a7" PRIMARY KEY ("id"))`,
  `CREATE TABLE "bouquet_compositions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "bouquet_id" uuid NOT NULL, "product_id" uuid NOT NULL, "quantity" integer NOT NULL, CONSTRAINT "UQ_c0941f68550032ce8bb8110741c" UNIQUE ("bouquet_id", "product_id"), CONSTRAINT "PK_1b1cb2e56ee88947914573396a7" PRIMARY KEY ("id"))`,
  `CREATE TABLE "stock_movements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "product_id" uuid NOT NULL, "movement_type" character varying(20) NOT NULL, "quantity" integer NOT NULL, "previous_quantity" integer NOT NULL, "new_quantity" integer NOT NULL, "reason" character varying(255), "reference_type" character varying(50), "reference_id" uuid, "created_by" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_57a26b190618550d8e65fb860e7" PRIMARY KEY ("id"))`,
  `ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "order_payments" ADD CONSTRAINT "FK_5d2ebca202f9d9370a001a571ba" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "bouquets" ADD CONSTRAINT "FK_3e65568b107c9a1cefc5c0eb011" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "bouquet_compositions" ADD CONSTRAINT "FK_75744c9d6f47320382c2796d726" FOREIGN KEY ("bouquet_id") REFERENCES "bouquets"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "bouquet_compositions" ADD CONSTRAINT "FK_7817f0c0ebff0cba737e4504446" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "stock_movements" ADD CONSTRAINT "FK_2c1bb05b80ddcc562cd28d826c6" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "stock_movements" ADD CONSTRAINT "FK_0d3747894dc26f5f5c34f640d23" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
];

export class InitialSchema1700000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('orders')) return;

    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    for (const statement of STATEMENTS) {
      await queryRunner.query(statement);
    }
  }

  public async down(): Promise<void> {
    // Volontairement vide : annuler reviendrait à effacer toute la base
  }
}
