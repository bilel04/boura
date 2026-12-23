export enum JobType {
  ORDER_CONFIRMATION = 'ORDER_CONFIRMATION',
  CONTACT_MESSAGE = 'CONTACT_MESSAGE',
  CONTACT_ACKNOWLEDGEMENT = 'CONTACT_ACKNOWLEDGEMENT',
  DATA_EXPORT_LINK = 'DATA_EXPORT_LINK',
}

export enum JobStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  DONE = 'DONE',
  FAILED = 'FAILED',
}

/** Des identifiants seulement ; la demande d'export n'a que l'adresse à donner. */
export interface JobPayloads {
  [JobType.ORDER_CONFIRMATION]: { orderId: string };
  [JobType.CONTACT_MESSAGE]: { emailId: string };
  [JobType.CONTACT_ACKNOWLEDGEMENT]: { emailId: string };
  [JobType.DATA_EXPORT_LINK]: { email: string };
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
