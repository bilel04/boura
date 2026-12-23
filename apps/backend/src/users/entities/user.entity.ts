import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Exclude } from 'class-transformer';

export enum Role {
  ADMIN = 'ADMIN',
  FLEURISTE = 'FLEURISTE',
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
