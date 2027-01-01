/** Pour les journaux : de quoi reconnaître une adresse, pas la relever. */
export const maskEmail = (email: string) => email.replace(/^(.)[^@]*(?=@)/, '$1***');
