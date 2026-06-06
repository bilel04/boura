import { post } from './client';

export interface ContactPayload {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export function sendContactMessage(payload: ContactPayload): Promise<{ success: boolean; message: string }> {
  return post('/email', payload);
}
