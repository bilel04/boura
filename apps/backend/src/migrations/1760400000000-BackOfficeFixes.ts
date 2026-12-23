import { MigrationInterface, QueryRunner } from 'typeorm';

// Copies figées des règles d'alors et de maintenant : une migration ne doit pas
// changer de résultat quand le code applicatif évolue.
function previousSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replaceAll(/\s+/g, '-')
    .replaceAll(/[^\w-]+/g, '')
    .replaceAll(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

function plainSlug(name: string): string {
  return name
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll(/[^a-z0-9\s_-]/g, '')
    .replaceAll(/[\s_-]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}

export class BackOfficeFixes1760400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Type recréé : une valeur ajoutée par ADD VALUE n'est pas utilisable
    // avant la fin de la transaction
    await this.replaceStatusType(queryRunner, ['available', 'on_order', 'out_of_stock', 'retired']);

    // Avant cette version, retirer un bouquet le passait « en rupture » : rien ne
    // distingue les deux cas. Tous sont retirés, pour qu'aucun réassort ne remette
    // en vente un bouquet écarté ; l'admin réactive les vraies ruptures.
    await queryRunner.query(
      `UPDATE "bouquets" SET "status" = 'retired', "is_featured" = false
       WHERE "status" = 'out_of_stock'`,
    );

    // Unités héritées de l'ancienne modification de produit
    await queryRunner.query(
      `UPDATE "products" SET "unit" = CASE "unit"
         WHEN 'piece' THEN 'PIECE' WHEN 'stem' THEN 'TIGE' WHEN 'bunch' THEN 'BOUQUET' END
       WHERE "unit" IN ('piece', 'stem', 'bunch')`,
    );
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "unit" SET DEFAULT 'PIECE'`);

    // Rattacher les sorties passées à leur commande, pour qu'une annulation les rende
    await queryRunner.query(
      `UPDATE "stock_movements" m SET "reference_type" = 'ORDER', "reference_id" = o."id"
       FROM "orders" o
       WHERE m."movement_type" = 'OUT' AND m."reference_id" IS NULL
         AND m."reason" = 'Commande ' || o."order_number" || ' confirmée'`,
    );

    await this.recomputeBouquetSlugs(queryRunner);
  }

  // Seules les adresses générées automatiquement (ou absentes) sont recalculées
  private async recomputeBouquetSlugs(queryRunner: QueryRunner): Promise<void> {
    const bouquets = (await queryRunner.query(
      'SELECT "id", "name", "slug" FROM "bouquets" ORDER BY "created_at", "id"',
    )) as { id: string; name: string; slug: string | null }[];
    const taken = new Set(bouquets.map((bouquet) => bouquet.slug).filter(Boolean));

    for (const bouquet of bouquets) {
      if (bouquet.slug && bouquet.slug !== previousSlug(bouquet.name)) continue;
      const base = plainSlug(bouquet.name) || 'bouquet';
      if (bouquet.slug === base) continue;
      if (bouquet.slug) taken.delete(bouquet.slug);
      let slug = base;
      for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${base}-${suffix}`;
      taken.add(slug);
      await queryRunner.query('UPDATE "bouquets" SET "slug" = $1 WHERE "id" = $2', [
        slug,
        bouquet.id,
      ]);
    }
  }

  // Les unités, références et adresses converties restent : l'ancien code les lit
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "unit" SET DEFAULT 'piece'`);
    await queryRunner.query(
      `UPDATE "bouquets" SET "status" = 'out_of_stock' WHERE "status" = 'retired'`,
    );
    await this.replaceStatusType(queryRunner, ['available', 'on_order', 'out_of_stock']);
  }

  private async replaceStatusType(queryRunner: QueryRunner, values: string[]): Promise<void> {
    const list = values.map((value) => `'${value}'`).join(', ');
    await queryRunner.query('ALTER TABLE "bouquets" ALTER COLUMN "status" DROP DEFAULT');
    await queryRunner.query(
      'ALTER TYPE "bouquets_status_enum" RENAME TO "bouquets_status_enum_old"',
    );
    await queryRunner.query(`CREATE TYPE "bouquets_status_enum" AS ENUM (${list})`);
    await queryRunner.query(
      'ALTER TABLE "bouquets" ALTER COLUMN "status" TYPE "bouquets_status_enum" USING "status"::text::"bouquets_status_enum"',
    );
    await queryRunner.query(`ALTER TABLE "bouquets" ALTER COLUMN "status" SET DEFAULT 'available'`);
    await queryRunner.query('DROP TYPE "bouquets_status_enum_old"');
  }
}
