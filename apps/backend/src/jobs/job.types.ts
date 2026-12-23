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

export interface JobHandler<T extends JobType> {
  /** Lève pour être rejoué. Peut s'exécuter deux fois : transmettre `jobId` au destinataire. */
  run(payload: JobPayloads[T], jobId: string): Promise<void>;
  /** Ce que l'admin lit pour reconnaître un envoi en échec. */
  describe(payload: JobPayloads[T]): Promise<string>;
}
