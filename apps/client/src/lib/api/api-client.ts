import axios from 'axios';

// Types d'erreurs API
export interface ApiErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error: string;
  details?: any;
}
 
export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public messages: string[],
    public error: string,
    public path?: string,
  ) {
    super(Array.isArray(messages) ? messages.join(', ') : messages[0]);
    this.name = 'ApiError';
  }
}

// Configuration API
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

// Create axios instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor (pour ajouter token si auth plus tard)
apiClient.interceptors.request.use(
  (config) => {
    // TODO: Ajouter token JWT quand auth sera implémentée
    // const token = localStorage.getItem('access_token');
    // if (token) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor (pour gérer erreurs globalement)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Erreur réseau (pas de réponse)
    if (!error.response) {
      console.error("Erreur réseau:", error.message);
      return Promise.reject(new ApiError(0, ["Erreur de connexion au serveur"], "Network Error"));
    }

    const { status, data } = error.response;

    const messages = Array.isArray(data.message)
      ? data.message
      : [data.message || "Une erreur est survenue"];

    if (process.env.NODE_ENV === "development") {
      console.error("API Error:", {
        status,
        path: data.path,
        messages,
        error: data.error,
      });
    }

    const apiError = new ApiError(status, messages, data.error, data.path);

    switch (status) {
      case 401:
        // Non authentifié
        if (typeof window !== "undefined") {
          localStorage.removeItem("auth_token");
          window.location.href = "/login";
        }
        break;

      case 403:
        // Accès refusé
        console.warn("Accès refusé:", messages);
        break;

      case 404:
        // Ressource introuvable
        console.warn("Ressource introuvable:", messages);
        break;

      case 422:
        // Validation error
        console.warn("Erreur de validation:", messages);
        break;

      case 500:
        // Erreur serveur
        console.error("Erreur serveur:", messages);
        break;
    }

    /* // Gérer les erreurs spécifiques
    if (error.response?.status === 401) {
      // TODO: Rediriger vers login quand auth sera implémentée
      console.warn("Unauthorized - 401");
    }

    if (error.response?.status === 500) {
      console.error("Server Error - 500");
    } */

    return Promise.reject(apiError);
  },
);

export default apiClient;
