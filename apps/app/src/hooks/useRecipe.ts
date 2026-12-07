import { useQuery } from '@tanstack/react-query';
import { recipeDetailSchema } from '@recipes/shared';
import { apiGet } from '../lib/api';

export const recipeKey = (slug: string) => ['recipe', slug] as const;
export function useRecipe(slug: string) {
  return useQuery({ queryKey: recipeKey(slug), queryFn: () => apiGet(`/api/recipes/${encodeURIComponent(slug)}`, recipeDetailSchema) });
}
