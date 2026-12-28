import axios from "axios";

export interface ApiErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error: string;
  details?: unknown;
  requestId?: string;
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public messages: string[],
    public error: string,
    public path?: string,
    /** Retrouve l'erreur dans les journaux de l'API. */
    public requestId?: string,
  ) {
    super(Array.isArray(messages) ? messages.join(", ") : messages[0]);
    this.name = "ApiError";
  }
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
});

// Plusieurs refus arrivent ensemble : une seconde navigation interromprait la première
let leaving = false;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!error.response) {
      console.error("Erreur réseau:", error.message);
      throw new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");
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

    const apiError = new ApiError(status, messages, data.error, data.path, data.requestId);

    switch (status) {
      // Session close ou expirée : retour à la connexion, mémoire vidée. La
      // connexion et la lecture du compte traitent elles-mêmes leur refus.
      case 401:
        if (
          globalThis.window !== undefined &&
          !leaving &&
          !["/auth/login", "/auth/me"].includes(error.config.url) &&
          !globalThis.window.location.pathname.startsWith("/login")
        ) {
          leaving = true;
          globalThis.window.location.assign("/login");
        }
        break;

      case 403:
        console.warn("Accès refusé:", messages);
        break;

      case 404:
        console.warn("Ressource introuvable:", messages);
        break;

      case 422:
        console.warn("Erreur de validation:", messages);
        break;

      case 500:
        console.error("Erreur serveur:", messages);
        break;
    }
    throw apiError;
  },
);
