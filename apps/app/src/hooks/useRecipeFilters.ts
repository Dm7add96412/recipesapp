import { useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { fromFilterQuery, toFilterQuery, type RecipeFilter } from '@recipes/shared';

/** Recipe filter state lives in the URL search params, so a filtered view can be bookmarked. */
export function useRecipeFilters(): [RecipeFilter, (f: RecipeFilter) => void] {
  const params = useLocalSearchParams<Record<string, string>>();
  const key = JSON.stringify(params);
  const filter = useMemo(() => fromFilterQuery(params), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const setFilter = (f: RecipeFilter) => {
    const next: Record<string, string | undefined> = {};
    for (const k of Object.keys(params)) next[k] = undefined;
    toFilterQuery(f).forEach((v, k) => { next[k] = v; });
    router.setParams(next);
  };
  return [filter, setFilter];
}
