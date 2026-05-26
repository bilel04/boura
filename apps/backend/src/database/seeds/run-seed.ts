import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../../typeorm.config';
import { createAdminUser } from './create-admin-user';

async function runSeeds() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  console.log('🌱 Démarrage des seeds...\n');

  await createAdminUser(dataSource);

  console.log('\n✅ Tous les seeds sont terminés.');
  await dataSource.destroy();
}

runSeeds().catch((error) => {
  console.error('❌ Erreur lors du seed:', error);
  process.exit(1);
});
