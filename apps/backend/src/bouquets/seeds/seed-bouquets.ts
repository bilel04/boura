import { DataSource, In } from 'typeorm';
import { dataSourceOptions } from '../../typeorm.config';
import { Bouquet } from '../entities/bouquet.entity';
import { BouquetComposition } from '../entities/bouquet-composition.entity';
import { Category } from '../../categories/entities/category.entity';
import { Product } from '../../products/entities/product.entity';
import { Color } from '../../colors/entities/color.entity';

async function seedBouquets() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const bouquetRepository = dataSource.getRepository(Bouquet);
  const compositionRepository = dataSource.getRepository(BouquetComposition);
  const categoryRepository = dataSource.getRepository(Category);
  const productRepository = dataSource.getRepository(Product);
  const colorRepository = dataSource.getRepository(Color);

  console.log('🌸 Seed du bouquet Élégance...');

  // Récupérer catégorie Mariage
  const mariageCategory = await categoryRepository.findOne({
    where: { slug: 'mariage' },
  });

  if (!mariageCategory) {
    console.error(
      '❌ Catégorie "Mariage" introuvable. Exécute seed-categories.ts d\'abord.',
    );
    await dataSource.destroy();
    return;
  }

  // Vérifier si le bouquet existe déjà
  const existing = await bouquetRepository.findOne({
    where: { name: 'Élégance' },
  });

  if (existing) {
    console.log('  ⏭️  Bouquet "Élégance" existe déjà');
    await dataSource.destroy();
    return;
  }

  // Récupérer produits
  const roseRouge = await productRepository.findOne({
    where: { name: 'Rose Rouge' },
  });
  const roseBlanche = await productRepository.findOne({
    where: { name: 'Rose Blanche' },
  });
  const gypsophile = await productRepository.findOne({
    where: { name: 'Gypsophile' },
  });
  const eucalyptus = await productRepository.findOne({
    where: { name: 'Eucalyptus' },
  });

  if (!roseRouge || !roseBlanche || !gypsophile || !eucalyptus) {
    console.error(
      "❌ Produits introuvables. Exécute seed-products.ts d'abord.",
    );
    await dataSource.destroy();
    return;
  }

  // Couleurs (créées par la migration CreateColors) : roses rouges et blanches
  const colors = await colorRepository.find({ where: { slug: In(['rouge', 'blanc']) } });

  // Créer bouquet
  const bouquet = bouquetRepository.create({
    categoryId: mariageCategory.id,
    name: 'Élégance',
    description:
      "Bouquet raffiné composé de roses rouges et blanches sublimées par du gypsophile délicat et de l'eucalyptus parfumé. Parfait pour un mariage ou une occasion spéciale.",
    price: 20, // Prix calculé automatiquement
    compareAtPrice: 25,
    badge: 'Vase offert',
    sameDayDelivery: true,
    isFeatured: true,
    isAvailable: true,
    colors,
  });

  const savedBouquet = await bouquetRepository.save(bouquet);

  // Créer compositions
  const compositions = [
    {
      bouquetId: savedBouquet.id,
      productId: roseRouge.id,
      quantity: 12,
    },
    {
      bouquetId: savedBouquet.id,
      productId: roseBlanche.id,
      quantity: 8,
    },
    {
      bouquetId: savedBouquet.id,
      productId: gypsophile.id,
      quantity: 2,
    },
    {
      bouquetId: savedBouquet.id,
      productId: eucalyptus.id,
      quantity: 1,
    },
  ];

  for (const compData of compositions) {
    const composition = compositionRepository.create(compData);
    await compositionRepository.save(composition);
  }

  console.log('  ✅ Bouquet "Élégance" créé avec succès');
  console.log('');
  console.log('📊 Composition:');
  console.log(
    `  - ${compositions[0].quantity}x Rose Rouge (${roseRouge.price} TND/u)`,
  );
  console.log(
    `  - ${compositions[1].quantity}x Rose Blanche (${roseBlanche.price} TND/u)`,
  );
  console.log(
    `  - ${compositions[2].quantity}x Gypsophile (${gypsophile.price} TND/u)`,
  );
  console.log(
    `  - ${compositions[3].quantity}x Eucalyptus (${eucalyptus.price} TND/u)`,
  );
  console.log('');

  // Calculer prix
  const totalPrice =
    compositions[0].quantity * Number(roseRouge.price) +
    compositions[1].quantity * Number(roseBlanche.price) +
    compositions[2].quantity * Number(gypsophile.price) +
    compositions[3].quantity * Number(eucalyptus.price);

  console.log(`💰 Prix total calculé: ${totalPrice.toFixed(2)} TND`);
  console.log('');
  console.log('✅ Seed du bouquet terminé !');

  await dataSource.destroy();
}

seedBouquets().catch((error) => {
  console.error('❌ Erreur lors du seed:', error);
  process.exit(1);
});
