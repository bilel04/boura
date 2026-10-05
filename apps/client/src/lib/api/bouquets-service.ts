import { BOUQUETS_PAGE_SIZE } from "@/lib/constants";
import { apiClient } from "./client";
import type { Bouquet, GetBouquetsParams, PaginatedResponse } from "./types";
// API endpoints
const ENDPOINTS = {
  BOUQUETS: "/bouquets",
  BOUQUET_BY_ID: (id: string) => `/bouquets/${id}`,
  BOUQUET_BY_SLUG: (slug: string) => `/bouquets/slug/${slug}`,
  FEATURED_BOUQUETS: "/bouquets/featured",
};

// Service pour les bouquets
export const bouquetsService = {
  /**
   * Récupérer tous les bouquets avec pagination
   */
  async getBouquets(
    params: GetBouquetsParams,
  ): Promise<PaginatedResponse<Bouquet>> {
    const {
      page = 1,
      limit = BOUQUETS_PAGE_SIZE,
      search,
      categories,
      minPrice,
      maxPrice,
      priceRanges,
      sortBy,
    } = params;

    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    if (search) queryParams.append("search", search);
    if (categories && categories.length > 0) {
      categories.forEach((cat: string) =>
        queryParams.append("categories[]", cat),
      );
    }
    if (minPrice !== undefined)
      queryParams.append("minPrice", minPrice.toString());
    if (maxPrice !== undefined)
      queryParams.append("maxPrice", maxPrice.toString());
    priceRanges?.forEach((range) =>
      queryParams.append("priceRanges[]", range),
    );
    if (sortBy) queryParams.append("sortBy", sortBy);

    const response = await apiClient.get<PaginatedResponse<Bouquet>>(
      `${ENDPOINTS.BOUQUETS}?${queryParams.toString()}`,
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
