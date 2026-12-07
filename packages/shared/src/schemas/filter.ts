import { z } from 'zod';
import { EQUIPMENT, CATEGORIES, type Equipment, type Category } from './domain';

export interface RecipeFilter {
  q?: string;
  kcalMin?: number; kcalMax?: number;
  carbsMin?: number; carbsMax?: number;
  proteinMin?: number; proteinMax?: number;
  equipment?: Equipment[];
  noCooking?: boolean;
  maxChillMinutes?: number;
  maxTotalMinutes?: number;
  includeFoods?: string[]; includeGroups?: string[];
  excludeFoods?: string[]; excludeGroups?: string[];
  category?: Category;
}

const NUM_KEYS = ['kcalMin', 'kcalMax', 'carbsMin', 'carbsMax', 'proteinMin', 'proteinMax', 'maxChillMinutes', 'maxTotalMinutes'] as const;
const ID_KEYS = ['includeFoods', 'includeGroups', 'excludeFoods', 'excludeGroups'] as const;
const uuid = z.uuid();

export const recipeFilterSchema = z.custom<RecipeFilter>(() => true).transform((v) => fromFilterQuery(v as Record<string, string>));

export function toFilterQuery(f: RecipeFilter): URLSearchParams {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (Array.isArray(v)) { if (v.length) p.set(k, v.join(',')); continue; }
    p.set(k, v === true ? '1' : String(v));
  }
  return p;
}

export function fromFilterQuery(input: URLSearchParams | Record<string, string | undefined>): RecipeFilter {
  const get = (k: string): string | undefined =>
    input instanceof URLSearchParams ? (input.get(k) ?? undefined) : (input[k] ?? undefined);
  const out: RecipeFilter = {};
  const q = get('q')?.trim();
  if (q) out.q = q;
  for (const k of NUM_KEYS) {
    const raw = get(k);
    if (raw === undefined || raw.trim() === '') continue;
    const n = Number(raw.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0) out[k] = n;
  }
  const eq = get('equipment')?.split(',').filter((e): e is Equipment => (EQUIPMENT as readonly string[]).includes(e));
  if (eq?.length) out.equipment = eq;
  const nc = get('noCooking');
  if (nc === '1' || nc === 'true') out.noCooking = true;
  for (const k of ID_KEYS) {
    const ids = get(k)?.split(',').filter((id) => uuid.safeParse(id).success);
    if (ids?.length) out[k] = ids;
  }
  const cat = get('category');
  if (cat && (CATEGORIES as readonly string[]).includes(cat)) out.category = cat as Category;
  return out;
}
