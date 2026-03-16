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

  // Hash password
  const password = 'admin123'; // CHANGE EN PROD!
  const passwordHash = await bcrypt.hash(password, 10);

  // Créer admin
  const admin = userRepository.create({
    email: 'admin@boura.tn',
    password_hash: passwordHash,
    name: 'Admin Boura',
    role: Role.ADMIN,
    is_active: true,
  });

  await userRepository.save(admin);

  console.log('✅ Admin user created:');
  console.log('  Email:', admin.email);
  console.log('  Password:', password);
  console.log('  Role:', admin.role);

  await dataSource.destroy();
}

createAdminUser().catch((error) => {
  console.error('❌ Error:', error);
  process.exit(1);
});
