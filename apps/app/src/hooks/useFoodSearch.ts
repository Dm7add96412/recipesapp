import { useEffect, useState } from 'react';
import { z } from 'zod';
import { foodSearchResultSchema, type FoodSearchResult } from '@recipes/shared';
import { apiGet } from '../lib/api';

const resultsSchema = z.array(foodSearchResultSchema);
export const SEARCH_DEBOUNCE_MS = 250;

export function useFoodSearch(q: string): { results: FoodSearchResult[]; loading: boolean } {
  const [results, setResults] = useState<FoodSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) { setResults([]); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      apiGet(`/api/foods/search?q=${encodeURIComponent(term)}`, resultsSchema)
        .then((r) => { if (!cancelled) setResults(r); })
        .catch(() => { if (!cancelled) setResults([]); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, SEARCH_DEBOUNCE_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [term]);
  return { results, loading };
}
