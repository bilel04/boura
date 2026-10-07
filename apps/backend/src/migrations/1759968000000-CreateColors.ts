import { MigrationInterface, QueryRunner } from 'typeorm';

// Couleurs de départ : les sept pastilles de la maquette. Le gérant en change le
// nom et le code hexadécimal depuis l'admin ; ces teintes ne sont qu'un point de départ.
const DEFAULT_COLORS: [name: string, slug: string, hex: string][] = [
  ['Rouge', 'rouge', '#C62828'],
  ['Rose', 'rose', '#F48FB1'],
  ['Blanc', 'blanc', '#FFFFFF'],
  ['Orange', 'orange', '#FB8C00'],
  ['Pastel', 'pastel', '#F5E1DA'],
  ['Violet', 'violet', '#7E57C2'],
  // Un seul code ne peut pas montrer plusieurs couleurs : teinte neutre
  ['Multicolore', 'multicolore', '#B0A8B9'],
];

export class CreateColors1759968000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "colors" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "hex" character varying(7) NOT NULL,
        "display_order" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_colors_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_colors_name" UNIQUE ("name"),
        CONSTRAINT "UQ_colors_slug" UNIQUE ("slug")
      )
    `);

    // Une couleur ne peut pas disparaître tant qu'un bouquet la porte (RESTRICT) ;
    // supprimer un bouquet retire ses liens (CASCADE).
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bouquet_colors" (
        "bouquet_id" uuid NOT NULL,
        "color_id" uuid NOT NULL,
        CONSTRAINT "PK_bouquet_colors" PRIMARY KEY ("bouquet_id", "color_id"),
        CONSTRAINT "FK_bouquet_colors_bouquet" FOREIGN KEY ("bouquet_id") REFERENCES "bouquets"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_bouquet_colors_color" FOREIGN KEY ("color_id") REFERENCES "colors"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_bouquet_colors_color_id" ON "bouquet_colors" ("color_id")`,
    );

    for (const [index, [name, slug, hex]] of DEFAULT_COLORS.entries()) {
      await queryRunner.query(
        `INSERT INTO "colors" ("name", "slug", "hex", "display_order") VALUES ($1, $2, $3, $4)
         ON CONFLICT ("slug") DO NOTHING`,
        [name, slug, hex, index],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "bouquet_colors"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "colors"`);
  }
}
