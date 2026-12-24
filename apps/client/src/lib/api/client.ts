import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { API_TIMEOUT } from '@/lib/constants';

export interface ApiErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error: string;
  details?: unknown;
  /** Sur un refus de commande : ce que le site doit faire. */
  code?: string;
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public messages: string[],
    public error: string,
    public path?: string,
    public code?: string,
  ) {
    super(Array.isArray(messages) ? messages.join(', ') : messages[0]);
    this.name = 'ApiError';
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: API_TIMEOUT,
});


// Response interceptor - Normaliser les erreurs
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (!error.response) {
      return Promise.reject(new ApiError(0, ['Erreur de connexion au serveur'], 'Network Error'));
    }

    const { status, data } = error.response;
    const messages = Array.isArray(data.message)
      ? data.message
      : [data.message || 'Une erreur est survenue'];

    return Promise.reject(new ApiError(status, messages, data.error, data.path, data.code));
  }
);

// Helper type-safe pour GET
export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<T>(url, config);
  return response.data;
}

// Helper type-safe pour POST
export async function post<T, D = unknown>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.post<T>(url, data, config);
  return response.data;
}

// Helper type-safe pour PATCH
export async function patch<T, D = unknown>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await apiClient.patch<T>(url, data, config);
  return response.data;
}

// Helper type-safe pour DELETE
export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.delete<T>(url, config);
  return response.data;
}