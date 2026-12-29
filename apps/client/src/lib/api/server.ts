import "server-only";

import type { CategoryListItem } from "@/hooks/use-categories";
import type { DeliveryZone } from "@/hooks/use-delivery-zones";
import type { PublicSettings } from "@/hooks/use-settings";
import type { Schemas } from "@boura/api-types";
import type { ShopInfo } from "@/lib/site";
import { BOUQUETS_PAGE_SIZE } from "@/lib/constants";
import { bouquetsQuery } from "./bouquets-query";
import type { Bouquet, GetBouquetsParams, PaginatedResponse } from "./types";

// Appels à l'API depuis le serveur Next.js, jamais depuis le navigateur.
// Aucun cache (D7) : un prix changé dans l'admin se voit au rechargement.
const API_TIMEOUT_MS = 5000;

async function request(path: string, cache: RequestInit = { cache: "no-store" }): Promise<Response> {
  const base = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;
  const secret = process.env.INTERNAL_API_SECRET;
  return fetch(`${base}${path}`, {
    ...cache,
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    // Toutes les pages partent de la même adresse : sans le secret, le site
    // entier se heurterait à la limite de débit
    headers: secret ? { "X-Internal-Secret": secret } : {},
  });
}

async function serverGet<T>(path: string, cache?: RequestInit): Promise<T> {
  const response = await request(path, cache);
  if (!response.ok) throw new Error(`API ${response.status} sur ${path}`);
  return response.json() as Promise<T>;
}

/** `null` seulement si l'API répond 404 ; une panne lève une erreur. */
export async function fetchBouquetBySlug(slug: string): Promise<Bouquet | null> {
  const path = `/bouquets/slug/${encodeURIComponent(slug)}`;
  const response = await request(path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API ${response.status} sur ${path}`);
  return response.json() as Promise<Bouquet>;
}

export function fetchBouquetList(params: GetBouquetsParams, page = 1) {
  const query = bouquetsQuery({ ...params, page, limit: BOUQUETS_PAGE_SIZE });
  return serverGet<PaginatedResponse<Bouquet>>(`/bouquets?${query}`);
}

export async function fetchFeaturedBouquets(): Promise<Bouquet[]> {
  const body = await serverGet<Bouquet[] | { data: Bouquet[] }>("/bouquets/featured");
  return Array.isArray(body) ? body : body.data;
}

export const fetchCategories = () => serverGet<CategoryListItem[]>("/categories");

export const fetchSettings = () => serverGet<PublicSettings>("/settings");

// Pas de valeurs de repli ici : placées dans le cache, elles remplaceraient celles
// de l'admin pendant la durée de validité
export const fetchShopInfo = () => serverGet<ShopInfo>("/shop-info");

/** Pour la page de pré-lancement, préparée à l'avance : relue toutes les 5 minutes. */
export const fetchShopInfoCached = () =>
  serverGet<ShopInfo>("/shop-info", { next: { revalidate: 300 } });

export const fetchDeliveryZones = () => serverGet<DeliveryZone[]>("/delivery-zones");

export const fetchWeekSlots = () => serverGet<Schemas["WeekSlotDto"][]>("/slots/week");

export const fetchPaymentOptions = () => serverGet<Schemas["PaymentOptionsDto"]>("/payment-options");

/** Heure de lecture, remise au navigateur avec les données. */
export const readAt = () => Date.now();
