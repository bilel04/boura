import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { Shop } from '../../common/shop';
import { shopDay } from '../../common/shop-day';

export enum Role {
  ADMIN = 'ADMIN',
  FLEURISTE = 'FLEURISTE',
  /** Livreur, de l'équipe ou extérieur : sa tournée du jour, et rien d'autre. */
  COURIER = 'COURIER',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Exclude()
  @Column({ name: 'password_hash' })
  passwordHash!: string;

  @Column()
  name!: string;

  @Column({
    type: 'enum',
    enum: Role,
    default: Role.FLEURISTE,
  })
  role!: Role;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  /** L'atelier que voit une fleuriste ; sans effet pour un admin. */
  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  /** Dernier jour d'accès, à l'heure de Tunis ; vide : sans limite. */
  @Column({ type: 'date', nullable: true, name: 'access_ends_on' })
  accessEndsOn?: string | null;

  @Column({ default: false, name: 'must_change_password' })
  mustChangePassword!: boolean;

  /**
   * Lue par la seule version précédente de l'API : toujours incrémentée, pour qu'un
   * retour arrière ne ranime pas ses jetons. À supprimer à la livraison suivante.
   */
  @Exclude()
  @Column({ type: 'int', default: 0, name: 'token_version' })
  tokenVersion!: number;

  @Column({ type: 'timestamp', nullable: true, name: 'last_login_at' })
  lastLoginAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;
}

/** Le compte peut-il encore servir ? Relu à chaque requête. */
export function accessOpen(user: Pick<User, 'isActive' | 'accessEndsOn'>): boolean {
  return user.isActive && (!user.accessEndsOn || user.accessEndsOn >= shopDay());
}
