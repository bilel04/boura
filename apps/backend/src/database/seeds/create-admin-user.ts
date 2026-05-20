import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { dataSourceOptions } from '../../typeorm.config';
import { User, Role } from '../../users/entities/user.entity';

async function createAdminUser() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const userRepository = dataSource.getRepository(User);

  // Vérifier si admin existe
  const existingAdmin = await userRepository.findOne({
    where: { email: 'admin@boura.tn' },
  });

  if (existingAdmin) {
    console.log('✅ Admin user already exists');
    await dataSource.destroy();
    return;
  }

  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    console.error('❌ ADMIN_PASSWORD env variable is required to seed the admin user.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const admin = userRepository.create({
    email: 'admin@boura.tn',
    passwordHash,
    name: 'Admin Boura',
    role: Role.ADMIN,
    isActive: true,
  });

  await userRepository.save(admin);

  console.log('✅ Admin user created:');
  console.log('  Email:', admin.email);
  console.log('  Role:', admin.role);

  await dataSource.destroy();
}

createAdminUser().catch((error) => {
  console.error('❌ Error:', error);
  process.exit(1);
});
