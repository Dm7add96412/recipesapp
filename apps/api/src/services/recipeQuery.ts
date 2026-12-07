import { and, or, sql, type SQL } from 'drizzle-orm';
import type { RecipeFilter, RecipeSummary, Lang, Equipment, Category, Nutrient } from '@recipes/shared';
import type { Db } from '../db/client';
import { recipes } from '../db/schema';

const NUTRIENT_FILTERS = [
  ['kcal', 'kcalMin', 'kcalMax'],
  ['carbs', 'carbsMin', 'carbsMax'],
  ['protein', 'proteinMin', 'proteinMax'],
] as const;

const uuidArray = (ids: string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;
const usesFood = (foodId: string) =>
  sql`exists (select 1 from recipe_ingredients ri where ri.recipe_id = ${recipes.id} and ri.food_id = ${foodId}::uuid)`;
const usesGroup = (groupId: string) =>
  sql`exists (select 1 from recipe_ingredients ri join food_groups fg on fg.food_id = ri.food_id
              where ri.recipe_id = ${recipes.id} and fg.group_id = ${groupId}::uuid)`;

export async function listRecipes(db: Db, f: RecipeFilter, lang: Lang = 'en'): Promise<RecipeSummary[]> {
  const conds: SQL[] = [];
  for (const [col, minKey, maxKey] of NUTRIENT_FILTERS) {
    const min = f[minKey]; const max = f[maxKey];
    if (min === undefined && max === undefined) continue;
    conds.push(sql`not (${col} = any(${recipes.nutritionIncomplete}))`);
    if (min !== undefined) conds.push(sql`${recipes[col]} >= ${min}`);
    if (max !== undefined) conds.push(sql`${recipes[col]} <= ${max}`);
  }
  const eq: SQL[] = [];
  if (f.equipment?.length) eq.push(sql`${recipes.equipment} && ${`{${f.equipment.join(',')}}`}::text[]`);
  if (f.noCooking) eq.push(sql`cardinality(${recipes.equipment}) = 0`);
  if (eq.length) conds.push(or(...eq)!);
  if (f.maxChillMinutes !== undefined) conds.push(sql`${recipes.chillMinutes} <= ${f.maxChillMinutes}`);
  if (f.maxTotalMinutes !== undefined) conds.push(sql`${recipes.totalMinutes} <= ${f.maxTotalMinutes}`);
  for (const id of f.includeFoods ?? []) conds.push(usesFood(id));
  for (const id of f.includeGroups ?? []) conds.push(usesGroup(id));
  if (f.excludeFoods?.length)
    conds.push(sql`not exists (select 1 from recipe_ingredients ri where ri.recipe_id = ${recipes.id} and ri.food_id = any(${uuidArray(f.excludeFoods)}))`);
  if (f.excludeGroups?.length)
    conds.push(sql`not exists (select 1 from recipe_ingredients ri join food_groups fg on fg.food_id = ri.food_id
                   where ri.recipe_id = ${recipes.id} and fg.group_id = any(${uuidArray(f.excludeGroups)}))`);
  if (f.q) {
    const like = `%${f.q.toLowerCase().replace(/[\%_]/g, (m) => `\${m}`)}%`;
    conds.push(sql`(f_unaccent(lower(coalesce(${recipes.title}->>'en',''))) like f_unaccent(${like})
                 or f_unaccent(lower(coalesce(${recipes.title}->>'fi',''))) like f_unaccent(${like}))`);
  }
  if (f.category) conds.push(sql`${recipes.category} = ${f.category}`);

  const other: Lang = lang === 'en' ? 'fi' : 'en';
  const rows = await db.select().from(recipes)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(sql`lower(coalesce(${recipes.title}->>${lang}, ${recipes.title}->>${other}))`)
    .limit(500);
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, totalMinutes: r.totalMinutes, chillMinutes: r.chillMinutes,
    equipment: r.equipment as Equipment[], category: r.category as Category,
    perServing: { kcal: r.kcal ?? 0, protein: r.protein ?? 0, carbs: r.carbs ?? 0 },
    incomplete: r.nutritionIncomplete as Nutrient[], missingLangs: r.missingLangs as Lang[],
  }));
}
