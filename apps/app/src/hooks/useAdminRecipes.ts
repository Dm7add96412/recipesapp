import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { recipeSummarySchema, type Lang } from '@recipes/shared';
import { apiGet } from '../lib/api';

export function useAdminRecipes(lang: Lang) {
  return useQuery({
    queryKey: ['admin', 'recipes', lang],
    queryFn: () => apiGet(`/api/recipes?lang=${lang}`, z.object({ recipes: z.array(recipeSummarySchema) })).then((r) => r.recipes),
  });
}
