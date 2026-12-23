import axios from "axios";
import { signOut } from "next-auth/react";
import { getAccessToken } from "./session-refresh";

export interface ApiErrorResponse {
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  message: string | string[];
  error: string;
  details?: unknown;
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
  const token = await getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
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
          await signOut({ redirect: false });
          globalThis.window.location.href = "/login";
        } else {
          error.config._retry = true;
          const token = await getAccessToken();
          if (token) {
            error.config.headers.Authorization = `Bearer ${token}`;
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
