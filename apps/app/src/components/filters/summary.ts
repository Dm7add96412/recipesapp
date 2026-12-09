import type { TFunction } from 'i18next';
import type { RecipeFilter } from '@recipes/shared';
import { formatMinutes } from '../../lib/format';

/** Removes undefined/empty values so filters compare and serialize cleanly. */
export function compact(f: RecipeFilter): RecipeFilter {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== false && v !== '' && !(Array.isArray(v) && !v.length))) as RecipeFilter;
}

/** How many filters are set, not counting the search text. */
export function countActive(f: RecipeFilter): number {
  return Object.keys(compact({ ...f, q: undefined })).length;
}

export type FilterKey = 'kcal' | 'carbs' | 'protein' | 'equipment' | 'chill' | 'total' | 'include' | 'exclude';
export const FILTER_KEYS: FilterKey[] = ['kcal', 'carbs', 'protein', 'equipment', 'chill', 'total', 'include', 'exclude'];

const RANGE = { kcal: ['kcalMin', 'kcalMax'], carbs: ['carbsMin', 'carbsMax'], protein: ['proteinMin', 'proteinMax'] } as const;

/** Number shown in a filter button's badge: chosen items for list filters, otherwise 1 when set. */
export function activeCount(f: RecipeFilter, key: FilterKey): number {
  switch (key) {
    case 'equipment': return (f.equipment?.length ?? 0) + (f.noCooking ? 1 : 0);
    case 'include': return (f.includeFoods?.length ?? 0) + (f.includeGroups?.length ?? 0);
    case 'exclude': return (f.excludeFoods?.length ?? 0) + (f.excludeGroups?.length ?? 0);
    case 'chill': return f.maxChillMinutes === undefined ? 0 : 1;
    case 'total': return f.maxTotalMinutes === undefined ? 0 : 1;
    default: { const [min, max] = RANGE[key]; return f[min] !== undefined || f[max] !== undefined ? 1 : 0; }
  }
}

/** A filter button's text: its name, plus the chosen value for range and time filters ("Calories ≤ 500"). */
export function buttonText(f: RecipeFilter, key: FilterKey, t: TFunction): string {
  const name = t(`filters.button.${key}`);
  if (key === 'chill' && f.maxChillMinutes !== undefined) return `${name} ≤ ${formatMinutes(f.maxChillMinutes, t)}`;
  if (key === 'total' && f.maxTotalMinutes !== undefined) return `${name} ≤ ${formatMinutes(f.maxTotalMinutes, t)}`;
  if (key === 'kcal' || key === 'carbs' || key === 'protein') {
    const [minKey, maxKey] = RANGE[key];
    const min = f[minKey], max = f[maxKey];
    if (min !== undefined && max !== undefined) return `${name} ${min}–${max}`;
    if (max !== undefined) return `${name} ≤ ${max}`;
    if (min !== undefined) return `${name} ≥ ${min}`;
  }
  return name;
}

/** List filters show a count badge; range and time filters show their value in the text instead. */
export const usesBadge = (key: FilterKey) => key === 'equipment' || key === 'include' || key === 'exclude';
