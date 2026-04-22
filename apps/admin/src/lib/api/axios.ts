import axios from "axios";
import { getSession, signOut } from "next-auth/react";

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

api.interceptors.request.use(async (config) => {
  const session = await getSession();
  if (session?.accessToken) {
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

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

    const apiError = new ApiError(status, messages, data.error, data.path);

    switch (status) {
      case 401: {
        if (globalThis.window === undefined) break;

        if (error.config._retry) {
          // Retry also failed — session is truly gone
          await signOut({ redirect: false });
          globalThis.window.location.href = "/login";
        } else {
          // First 401: let NextAuth re-run its jwt callback (which may have
          // just refreshed the token) then retry the request once
          error.config._retry = true;
          const session = await getSession();

          if (!session || session.error === "RefreshAccessTokenError") {
            await signOut({ redirect: false });
            globalThis.window.location.href = "/login";
          } else {
            error.config.headers.Authorization = `Bearer ${session.accessToken}`;
            return api(error.config);
          }
        }
        break;
      }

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
