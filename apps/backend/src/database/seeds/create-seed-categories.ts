import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../../typeorm.config';
import { Category } from '../../categories/entities/category.entity';

const CATEGORIES_DATA = [
  {
    name: 'Mariage',
    slug: 'mariage',
    description: 'Bouquets élégants pour célébrer votre union',
    displayOrder: 1,
  },
  {
    name: 'Anniversaire',
    slug: 'anniversaire',
    description: 'Compositions florales pour fêter un anniversaire',
    displayOrder: 2,
  },
  {
    name: 'Saint-Valentin',
    slug: 'saint-valentin',
    description: 'Bouquets romantiques pour la fête des amoureux',
    displayOrder: 3,
  },
  {
    name: 'Fête des Mères',
    slug: 'fete-des-meres',
    description: 'Bouquets tendres pour célébrer les mamans',
    displayOrder: 4,
  },
  {
    name: 'Deuil',
    slug: 'deuil',
    description: 'Compositions florales pour rendre hommage',
    displayOrder: 5,
  },
  {
    name: 'Entreprise',
    slug: 'entreprise',
    description: 'Bouquets professionnels pour vos événements corporate',
    displayOrder: 6,
  },
];

async function seedCategories() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const categoryRepository = dataSource.getRepository(Category);

  console.log('🌸 Seed des catégories...');

  for (const categoryData of CATEGORIES_DATA) {
    // Vérifier si existe déjà
    const existing = await categoryRepository.findOne({
      where: { slug: categoryData.slug },
    });

    if (existing) {
      console.log(`  ⏭️  "${categoryData.name}" existe déjà`);
      continue;
    }

    // Créer
    const category = categoryRepository.create(categoryData);
    await categoryRepository.save(category);

    console.log(
      `  ✅ "${categoryData.name}" créée (slug: ${categoryData.slug})`,
    );
  }

  console.log('');
  console.log('✅ Seed des catégories terminé !');
  console.log(`📊 ${CATEGORIES_DATA.length} catégories au total`);

  await dataSource.destroy();
}

seedCategories().catch((error) => {
  console.error('❌ Erreur lors du seed:', error);
  process.exit(1);
});
