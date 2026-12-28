import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../../typeorm.config';
import { Product } from '../entities/product.entity';

const PRODUCTS_DATA = [
  {
    name: 'Rose Rouge',
    description: 'Rose rouge classique, symbole de l\'amour passionné. Fleur fraîche de qualité premium.',
    price: 3.5,
    stockQuantity: 150,
    stockAlertThreshold: 30,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Rose Blanche',
    description: 'Rose blanche élégante, parfaite pour les mariages et cérémonies. Fraîcheur garantie.',
    price: 3.0,
    stockQuantity: 120,
    stockAlertThreshold: 25,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Rose Rose',
    description: 'Rose rose tendre, idéale pour exprimer la gratitude et l\'admiration.',
    price: 3.2,
    stockQuantity: 100,
    stockAlertThreshold: 20,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Lys Blanc',
    description: 'Lys blanc majestueux au parfum envoûtant. Symbolise la pureté et la dignité.',
    price: 5.5,
    stockQuantity: 80,
    stockAlertThreshold: 15,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Tulipe Multicolore',
    description: 'Tulipes fraîches en assortiment de couleurs vives. Parfaites pour égayer un intérieur.',
    price: 2.5,
    stockQuantity: 200,
    stockAlertThreshold: 40,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Gypsophile',
    description: 'Gypsophile blanc délicat, parfait pour accompagner vos compositions florales.',
    price: 4.0,
    stockQuantity: 50,
    stockAlertThreshold: 10,
    unit: 'BOUQUET',
    isAvailable: true,
  },
  {
    name: 'Eucalyptus',
    description: 'Feuillage d\'eucalyptus frais, apporte une touche naturelle et un parfum agréable.',
    price: 6.0,
    stockQuantity: 60,
    stockAlertThreshold: 12,
    unit: 'BOUQUET',
    isAvailable: true,
  },
  {
    name: 'Œillet',
    description: 'Œillets variés, fleurs durables avec une large palette de couleurs.',
    price: 2.0,
    stockQuantity: 180,
    stockAlertThreshold: 35,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Gerbera',
    description: 'Gerbera coloré et lumineux, apporte joie et bonne humeur.',
    price: 3.8,
    stockQuantity: 90,
    stockAlertThreshold: 18,
    unit: 'TIGE',
    isAvailable: true,
  },
  {
    name: 'Orchidée Phalaenopsis',
    description: 'Orchidée élégante et raffinée, fleur d\'exception pour occasions spéciales.',
    price: 12.0,
    stockQuantity: 30,
    stockAlertThreshold: 5,
    unit: 'PIECE',
    isAvailable: true,
  },
];

async function seedProducts() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const productRepository = dataSource.getRepository(Product);

  console.log('🌺 Seed des produits...');

  for (const productData of PRODUCTS_DATA) {
    // Vérifier si existe déjà (par nom)
    const existing = await productRepository.findOne({
      where: { name: productData.name },
    });

    if (existing) {
      console.log(`  ⏭️  "${productData.name}" existe déjà`);
      continue;
    }

    // Créer
    const product = productRepository.create(productData);
    await productRepository.save(product);

    console.log(
      `  ✅ "${productData.name}" créé (prix: ${productData.price} TND, stock: ${productData.stockQuantity})`,
    );
  }

  console.log('');
  console.log('✅ Seed des produits terminé !');
  console.log(`📊 ${PRODUCTS_DATA.length} produits au total`);
  console.log('💰 Valeur stock total: ~', PRODUCTS_DATA.reduce((sum, p) => sum + (p.price * p.stockQuantity), 0).toFixed(2), 'TND');

  await dataSource.destroy();
}

seedProducts().catch((error) => {
  console.error('❌ Erreur lors du seed:', error);
  process.exit(1);
});