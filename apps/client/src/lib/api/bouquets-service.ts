import { BOUQUETS_PAGE_SIZE } from "@/lib/constants";
import { apiClient } from "./client";
import type {
  Bouquet,
  BouquetFacets,
  GetBouquetFacetsParams,
  GetBouquetsParams,
  PaginatedResponse,
} from "./types";
// API endpoints
const ENDPOINTS = {
  BOUQUETS: "/bouquets",
  BOUQUET_FACETS: "/bouquets/facets",
  BOUQUET_BY_ID: (id: string) => `/bouquets/${id}`,
  BOUQUET_BY_SLUG: (slug: string) => `/bouquets/slug/${slug}`,
  FEATURED_BOUQUETS: "/bouquets/featured",
};

// Filtres de la query string, les mêmes pour la liste et pour les facettes
function filterParams(params: GetBouquetFacetsParams): URLSearchParams {
  const { search, categories, minPrice, maxPrice, priceRanges, deliverableToday, colors } = params;
  const queryParams = new URLSearchParams();

  if (search) queryParams.append("search", search);
  categories?.forEach((cat) => queryParams.append("categories[]", cat));
  if (minPrice !== undefined)
    queryParams.append("minPrice", minPrice.toString());
  if (maxPrice !== undefined)
    queryParams.append("maxPrice", maxPrice.toString());
  priceRanges?.forEach((range) => queryParams.append("priceRanges[]", range));
  if (deliverableToday) queryParams.append("deliverableToday", "true");
  colors?.forEach((slug) => queryParams.append("colors[]", slug));

  return queryParams;
}

// Service pour les bouquets
export const bouquetsService = {
  /**
   * Récupérer tous les bouquets avec pagination
   */
  async getBouquets(
    params: GetBouquetsParams,
  ): Promise<PaginatedResponse<Bouquet>> {
    const { page = 1, limit = BOUQUETS_PAGE_SIZE, sortBy } = params;

    const queryParams = filterParams(params);
    queryParams.set("page", page.toString());
    queryParams.set("limit", limit.toString());
    if (sortBy) queryParams.append("sortBy", sortBy);

    const response = await apiClient.get<PaginatedResponse<Bouquet>>(
      `${ENDPOINTS.BOUQUETS}?${queryParams.toString()}`,
    );
    return response.data;
  },

  /**
   * Compteurs par catégorie et par tranche de prix, pour les mêmes filtres
   */
  async getFacets(params: GetBouquetFacetsParams): Promise<BouquetFacets> {
    const response = await apiClient.get<BouquetFacets>(
      `${ENDPOINTS.BOUQUET_FACETS}?${filterParams(params).toString()}`,
    );
    return response.data;
  },

  /**
   * Récupérer les bouquets featured
   */
  async getFeaturedBouquets(): Promise<Bouquet[]> {
    const response = await apiClient.get(ENDPOINTS.FEATURED_BOUQUETS);

    // Adapter selon ce que tu vois dans la console
    return response.data.data ?? response.data ?? [];
  },

  /**
   * Récupérer un bouquet par ID
   */
  async getBouquetById(id: string): Promise<Bouquet> {
    const response = await apiClient.get<Bouquet>(ENDPOINTS.BOUQUET_BY_ID(id));
    return response.data;
  },

  /**
   * Récupérer un bouquet par slug
   */
  async getBouquetBySlug(slug: string): Promise<Bouquet> {
    const response = await apiClient.get<Bouquet>(
      ENDPOINTS.BOUQUET_BY_SLUG(slug),
    );
    return response.data;
  },
};

export default bouquetsService;
