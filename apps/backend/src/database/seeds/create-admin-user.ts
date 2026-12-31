import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Resend } from 'resend';
import { User, Role } from '../../users/entities/user.entity';
import { normalizeEmail, sameEmail } from '../../users/find-by-email';

function generatePassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
  return Array.from(randomBytes(length))
    .map((b) => chars[b % chars.length])
    .join('');
}

export async function createAdminUser(dataSource: DataSource) {
  const userRepository = dataSource.getRepository(User);

  if (!process.env.ADMIN_EMAIL) {
    console.error('❌ ADMIN_EMAIL env variable is required.');
    process.exit(1);
  }
  const email = normalizeEmail(process.env.ADMIN_EMAIL);

  if (await userRepository.existsBy({ email: sameEmail(email) })) {
    console.log(`  ⏭️  Admin "${email}" existe déjà`);
    return;
  }

  const plainPassword = generatePassword();
  const passwordHash = await bcrypt.hash(plainPassword, 10);

  const admin = userRepository.create({
    email,
    passwordHash,
    name: 'Admin Boura',
    role: Role.ADMIN,
    isActive: true,
    mustChangePassword: true,
  });

  await userRepository.save(admin);
  console.log(`  ✅ Admin créé: ${admin.email} (role: ${admin.role})`);

  try {
    await sendWelcomeEmail(email, plainPassword);
  } catch (error) {
    // Le mot de passe ne part que par e-mail : sans lui le compte est inutilisable,
    // on le retire pour que `seed` puisse être relancé
    await userRepository.delete(admin.id);
    console.error('  ❌ E-mail non envoyé : compte retiré, corriger Resend puis relancer le seed.');
    throw error;
  }
}

async function sendWelcomeEmail(email: string, password: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? 'noreply@boura.tn';
  const fromName = process.env.RESEND_FROM_NAME ?? 'Boura Fleuriste';

  if (!apiKey) {
    throw new Error('RESEND_API_KEY manquant');
  }

  const resend = new Resend(apiKey);

  const { error } = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: email,
    subject: 'Votre accès administrateur Boura',
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="margin: 0;">Bienvenue sur Boura</h1>
          <p style="margin: 8px 0 0; opacity: 0.9;">Votre compte administrateur est prêt</p>
        </div>
        <div style="background: white; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 8px 8px;">
          <p>Bonjour,</p>
          <p>Votre compte administrateur a été créé. Voici vos identifiants de connexion :</p>
          <div style="background: #f0f7f4; border: 2px solid #277475; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>Email :</strong> ${email}</p>
            <p style="margin: 5px 0;"><strong>Mot de passe temporaire :</strong> <code style="background: #e8f4f4; padding: 2px 8px; border-radius: 4px; font-size: 16px;">${password}</code></p>
          </div>
          <p style="color: #e53e3e; font-weight: bold;">⚠️ Vous devrez changer ce mot de passe lors de votre première connexion.</p>
          <p style="margin-top: 30px; color: #777; font-size: 13px;">Cet email a été généré automatiquement. Ne le partagez pas.</p>
        </div>
      </body>
      </html>
    `,
    text: `Bienvenue sur Boura\n\nEmail: ${email}\nMot de passe temporaire: ${password}\n\nVous devrez changer ce mot de passe lors de votre première connexion.`,
  });
  if (error) throw new Error(`E-mail non envoyé : ${error.message}`);

  console.log(`  📧 Email de bienvenue envoyé à ${email}`);
}
