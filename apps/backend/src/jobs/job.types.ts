export enum JobType {
  ORDER_CONFIRMATION = 'ORDER_CONFIRMATION',
  CONTACT_MESSAGE = 'CONTACT_MESSAGE',
  CONTACT_ACKNOWLEDGEMENT = 'CONTACT_ACKNOWLEDGEMENT',
  DATA_EXPORT_LINK = 'DATA_EXPORT_LINK',
  PAYMENT_REQUEST = 'PAYMENT_REQUEST',
  PAYMENT_EXPIRY = 'PAYMENT_EXPIRY',
}

export enum JobStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  DONE = 'DONE',
  FAILED = 'FAILED',
}

export type PaymentRequestKind = 'INSTRUCTIONS' | 'REMINDER' | 'REJECTED';

/** Des identifiants seulement ; la demande d'export n'a que l'adresse à donner. */
export interface JobPayloads {
  [JobType.ORDER_CONFIRMATION]: { orderId: string };
  [JobType.CONTACT_MESSAGE]: { emailId: string };
  [JobType.CONTACT_ACKNOWLEDGEMENT]: { emailId: string };
  [JobType.DATA_EXPORT_LINK]: { email: string };
  /** `dueAt` écarte un travail dont l'échéance a changé depuis. */
  [JobType.PAYMENT_REQUEST]: { orderId: string; kind: PaymentRequestKind; dueAt: string };
  [JobType.PAYMENT_EXPIRY]: { orderId: string; dueAt: string };
}

export interface JobRun {
  id: string;
  queuedAt: Date;
}

export interface JobHandler<T extends JobType> {
  /**
   * Lève pour être rejoué. Peut s'exécuter deux fois : transmettre `job.id` au
   * destinataire, et ne rien composer à partir de l'heure courante, qui changerait
   * le contenu d'un essai à l'autre.
   */
  run(payload: JobPayloads[T], job: JobRun): Promise<void>;
  /** Ce que l'admin lit pour reconnaître un envoi en échec. */
  describe(payload: JobPayloads[T]): Promise<string>;
  /** Libellé de l'alerte, conservée sans limite, quand la référence porte une donnée à effacer. */
  alertLabel?: string;
}
