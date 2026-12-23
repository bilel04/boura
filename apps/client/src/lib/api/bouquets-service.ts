import { BOUQUETS_PAGE_SIZE } from "@/lib/constants";
import { bouquetsQuery, filterParams } from "./bouquets-query";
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

// Service pour les bouquets
export const bouquetsService = {
  /**
   * Récupérer tous les bouquets avec pagination
   */
  async getBouquets(
    params: GetBouquetsParams,
  ): Promise<PaginatedResponse<Bouquet>> {
    const { page = 1, limit = BOUQUETS_PAGE_SIZE } = params;

    const queryParams = bouquetsQuery({ ...params, page, limit });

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
