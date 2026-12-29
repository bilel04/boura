/**
 * Données fictives pour le développement : catégories, produits et bouquets.
 * Rejouable : ce qui existe déjà (même slug ou même nom) n'est ni modifié ni dupliqué.
 *
 *   pnpm --filter @boura/backend exec ts-node src/database/seeds/seed-demo-data.ts
 */
import { DataSource, EntityManager } from 'typeorm';
import { BouquetComposition } from '../../bouquets/entities/bouquet-composition.entity';
import { Bouquet } from '../../bouquets/entities/bouquet.entity';
import { Category } from '../../categories/entities/category.entity';
import { slugify } from '../../common/utils/slugify';
import { Product } from '../../products/entities/product.entity';
import { dataSourceOptions } from '../../typeorm.config';

const CATEGORIES = [
  ['Mariage', 'Bouquets élégants pour célébrer votre union'],
  ['Anniversaire', 'Compositions florales pour fêter un anniversaire'],
  ['Saint-Valentin', 'Bouquets romantiques pour les amoureux'],
  ['Fête des Mères', 'Bouquets tendres pour les mamans'],
  ['Naissance', 'Douceurs florales pour accueillir bébé'],
  ['Deuil', 'Compositions sobres pour rendre hommage'],
] as const;

// nom, prix (TND), stock, unité
const PRODUCTS = [
  ['Rose rouge', 4.5, 500, 'TIGE'],
  ['Rose blanche', 4.5, 400, 'TIGE'],
  ['Rose rose', 4.5, 400, 'TIGE'],
  ['Lys blanc', 7, 150, 'TIGE'],
  ['Tulipe', 3.5, 300, 'TIGE'],
  ['Pivoine', 9, 120, 'TIGE'],
  ['Gerbera', 3, 250, 'TIGE'],
  ['Œillet', 2, 300, 'TIGE'],
  ['Tournesol', 5, 100, 'TIGE'],
  ['Orchidée', 14, 60, 'TIGE'],
  ['Gypsophile', 2.5, 200, 'TIGE'],
  ['Eucalyptus', 2, 250, 'TIGE'],
  ['Papier kraft', 3, 200, 'PAPIER'],
  ['Ruban satin', 1.5, 300, 'PIECE'],
] as const;

interface DemoBouquet {
  name: string;
  category: (typeof CATEGORIES)[number][0];
  description: string;
  price: number;
  compareAtPrice?: number;
  badge?: string;
  featured?: boolean;
  sameDay?: boolean;
  composition: [(typeof PRODUCTS)[number][0], number][];
}

const BOUQUETS: DemoBouquet[] = [
  { name: 'Promesse blanche', category: 'Mariage', description: 'Roses blanches, lys et gypsophile.', price: 120, featured: true,
    composition: [['Rose blanche', 15], ['Lys blanc', 3], ['Gypsophile', 5], ['Ruban satin', 1]] },
  { name: 'Jardin de noces', category: 'Mariage', description: 'Pivoines et roses sur un lit d’eucalyptus.', price: 165,
    composition: [['Pivoine', 7], ['Rose rose', 9], ['Eucalyptus', 6], ['Ruban satin', 1]] },
  { name: 'Joyeux soleil', category: 'Anniversaire', description: 'Tournesols et gerberas éclatants.', price: 55, featured: true, sameDay: true,
    composition: [['Tournesol', 5], ['Gerbera', 6], ['Eucalyptus', 3], ['Papier kraft', 1]] },
  { name: 'Confettis', category: 'Anniversaire', description: 'Un mélange gai d’œillets et de gerberas.', price: 42, sameDay: true,
    composition: [['Œillet', 10], ['Gerbera', 5], ['Papier kraft', 1]] },
  { name: 'Passion rouge', category: 'Saint-Valentin', description: 'Vingt roses rouges et gypsophile.', price: 99, compareAtPrice: 115, badge: 'Promo', featured: true,
    composition: [['Rose rouge', 20], ['Gypsophile', 3], ['Papier kraft', 1]] },
  { name: 'Premier amour', category: 'Saint-Valentin', description: 'Roses rouges et roses, ruban satin.', price: 58, sameDay: true,
    composition: [['Rose rouge', 6], ['Rose rose', 6], ['Ruban satin', 1]] },
  { name: 'Tendresse de maman', category: 'Fête des Mères', description: 'Tulipes et roses aux tons doux.', price: 68, featured: true,
    composition: [['Tulipe', 10], ['Rose rose', 7], ['Eucalyptus', 3], ['Papier kraft', 1]] },
  { name: 'Orchidée précieuse', category: 'Fête des Mères', description: 'Trois orchidées et leur feuillage.', price: 60,
    composition: [['Orchidée', 3], ['Eucalyptus', 4], ['Ruban satin', 1]] },
  { name: 'Petit nuage', category: 'Naissance', description: 'Blanc et rose, tout en légèreté.', price: 52, badge: 'Nouveau', sameDay: true,
    composition: [['Rose blanche', 5], ['Rose rose', 5], ['Gypsophile', 4]] },
  { name: 'Hommage serein', category: 'Deuil', description: 'Lys et roses blanches.', price: 110,
    composition: [['Lys blanc', 7], ['Rose blanche', 10], ['Eucalyptus', 5]] },
];

export async function seedDemoData(manager: EntityManager) {
  const added = { categories: 0, products: 0, bouquets: 0 };

  const categoryIds = new Map<string, string>();
  for (const [index, [name, description]] of CATEGORIES.entries()) {
    const slug = slugify(name);
    let category = await manager.findOne(Category, { where: [{ slug }, { name }] });
    if (!category) {
      category = await manager.save(manager.create(Category, { name, slug, description, displayOrder: index + 1 }));
      added.categories++;
    }
    categoryIds.set(name, category.id);
  }

  const productIds = new Map<string, string>();
  for (const [name, price, stockQuantity, unit] of PRODUCTS) {
    let product = await manager.findOne(Product, { where: { name } });
    if (!product) {
      product = await manager.save(
        manager.create(Product, { name, description: `${name} (donnée fictive)`, price, stockQuantity, unit }),
      );
      added.products++;
    }
    productIds.set(name, product.id);
  }

  for (const { name, category, composition, featured, sameDay, ...fields } of BOUQUETS) {
    const slug = slugify(name);
    if (await manager.existsBy(Bouquet, [{ slug }, { name }])) continue;
    const bouquet = await manager.save(
      manager.create(Bouquet, {
        ...fields,
        name,
        slug,
        categoryId: categoryIds.get(category)!,
        isFeatured: featured ?? false,
        sameDayDelivery: sameDay ?? false,
      }),
    );
    await manager.insert(
      BouquetComposition,
      composition.map(([product, quantity]) => ({ bouquetId: bouquet.id, productId: productIds.get(product)!, quantity })),
    );
    added.bouquets++;
  }

  return added;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Données fictives : refusé en production');
  }
  const dataSource = await new DataSource({ ...dataSourceOptions, logging: false }).initialize();
  try {
    // Tout ou rien
    const added = await dataSource.transaction(seedDemoData);
    console.log(`Ajoutés : ${added.categories} catégories, ${added.products} produits, ${added.bouquets} bouquets.`);
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(`Échec : ${error.message}`);
    process.exit(1);
  });
}
