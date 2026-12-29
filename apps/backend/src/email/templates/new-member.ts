import { SHOP_NAMES } from '../../common/shop';
import { Role, type User } from '../../users/entities/user.entity';
import { esc } from './esc';

/** Publié dans Resend, qui porte aussi l'objet : le modifier là-bas ne demande pas de livraison. */
export const NEW_MEMBER_TEMPLATE = 'boura-nouveau-membre';

export type NewMember = Pick<User, 'id' | 'name' | 'email' | 'role' | 'shop' | 'accessEndsOn'>;

/** « Fleuriste · boutique de Midoun · jusqu’au 31 janvier 2027 » */
export function accessLabel({ role, shop, accessEndsOn }: Pick<NewMember, 'role' | 'shop' | 'accessEndsOn'>): string {
  const labels: Record<Role, string> = {
    [Role.ADMIN]: 'Administrateur',
    [Role.FLEURISTE]: `Fleuriste · boutique de ${SHOP_NAMES[shop]}`,
    [Role.COURIER]: 'Livreur',
  };
  if (!accessEndsOn) return labels[role];
  // Un jour sans heure : lu et écrit en UTC, il ne glisse pas
  const lastDay = new Date(`${accessEndsOn}T12:00:00Z`)
    .toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  return `${labels[role]} · jusqu’au ${lastDay}`;
}

/** Resend insère les valeurs telles quelles dans le HTML : ce qui est saisi est échappé ici. */
export const newMemberVariables = (user: NewMember, password: string, loginUrl: string) => ({
  NOM_MEMBRE: esc(user.name),
  EMAIL_CONNEXION: esc(user.email),
  MOT_DE_PASSE: esc(password),
  ACCES: accessLabel(user),
  URL_CONNEXION: loginUrl,
});
