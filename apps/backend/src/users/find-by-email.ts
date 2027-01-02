import { Raw, type Repository } from 'typeorm';
import type { User } from './entities/user.entity';

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Condition « même adresse, majuscules mises à part ». */
export const sameEmail = (email: string) =>
  Raw((column) => `LOWER(${column}) = :email`, { email: normalizeEmail(email) });

/**
 * Sans tenir compte des majuscules : d'anciens comptes en ont. Si deux comptes ne
 * diffèrent que par elles, l'écriture exacte l'emporte, sinon aucun.
 */
export async function findByEmail(users: Repository<User>, email: string): Promise<User | null> {
  const found = await users.find({
    where: { email: sameEmail(email) },
  });
  return found.find((user) => user.email === email) ?? (found.length === 1 ? found[0] : null);
}
