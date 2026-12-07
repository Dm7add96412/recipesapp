import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { z } from 'zod';
import { recipeSummarySchema, toFilterQuery, type RecipeFilter, type Lang } from '@recipes/shared';
import { apiGet } from '../lib/api';

export function useRecipes(filter: RecipeFilter, lang: Lang) {
  const qs = toFilterQuery(filter);
  qs.set('lang', lang);
  const query = qs.toString();
  return useQuery({
    queryKey: ['recipes', query],
    queryFn: () => apiGet(`/api/recipes?${query}`, z.object({ recipes: z.array(recipeSummarySchema) })).then((r) => r.recipes),
    placeholderData: keepPreviousData,
  });
}
