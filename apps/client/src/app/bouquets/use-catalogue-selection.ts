import { DEBOUNCE_DELAY } from '@/lib/constants';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  catalogueAddress,
  normalize,
  pageNumber,
  parseSelection,
  selectionQuery,
  type Selection,
} from './catalogue-page-params';

/**
 * La sélection affichée et son adresse, tenues d'accord dans les deux sens.
 * `onOccasionPage` : l'occasion est alors l'adresse elle-même, pas un filtre.
 */
export function useCatalogueSelection(basePath: string, onOccasionPage: boolean) {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const read = (params: URLSearchParams) => {
    const selection = parseSelection((name) => params.get(name));
    return onOccasionPage ? { ...selection, categories: [] } : selection;
  };

  const [filters, setFilters] = useState<Selection>(() => read(searchParams));
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  const applied = { ...filters, search: debouncedSearch };
  const query = selectionQuery(applied);

  // Une adresse qui change sans dire la même chose vient d'ailleurs (recherche
  // de l'en-tête, « Retour ») : elle s'impose à la sélection
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    const next = read(searchParams);
    if (selectionQuery(next) !== query) {
      setFilters(next);
      setDebouncedSearch(next.search);
    }
  }

  // L'adresse suit la sélection, sans entrée d'historique : « Retour » quitte le
  // catalogue, pas un filtre
  const address = catalogueAddress(basePath, applied);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const written = parseSelection((name) => params.get(name));
    if (selectionQuery(onOccasionPage ? { ...written, categories: [] } : written) === query) return;
    window.history.replaceState(null, '', address);
  }, [query, address, onOccasionPage]);

  // La recherche n'agit qu'après une courte pause
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), DEBOUNCE_DELAY);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const select = (change: (previous: Selection) => Selection) =>
    setFilters((previous) => normalize(change(previous)));

  return {
    filters,
    setFilters,
    select,
    debouncedSearch,
    setDebouncedSearch,
    query,
    // Les adresses numérotées ne décrivent que la liste sans filtre
    urlPage: query ? 1 : pageNumber(searchParams.get('page')),
  };
}
