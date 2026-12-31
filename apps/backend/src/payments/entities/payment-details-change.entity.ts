import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Les valeurs d'un changement, avant ou après ; une valeur vide est un champ effacé. */
export type PaymentAccount = Partial<Record<'beneficiary' | 'rib' | 'iban', string>>;

/** Qui a changé où va l'argent, et quand. */
@Entity('payment_details_changes')
export class PaymentDetailsChange {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_payment_details_changes' })
  id!: string;

  @Column({ type: 'uuid', name: 'changed_by' })
  changedBy!: string;

  @Column({ type: 'jsonb' })
  previous!: PaymentAccount;

  @Column({ type: 'jsonb' })
  next!: PaymentAccount;

  @CreateDateColumn({ type: 'timestamptz', name: 'changed_at' })
  changedAt!: Date;
}
