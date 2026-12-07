import { eq, inArray, sql, asc } from 'drizzle-orm';
import {
  calculateNutrition, toGrams, missingLangs, type RecipeInput, type RecipeDetail, type LocalizedText, type Lang,
  type Unit, type Equipment, type Category, type Nutrient, NUTRIENTS,
} from '@recipes/shared';
import type { Db } from '../db/client';
import { foods, recipes, recipeIngredients, recipeSteps } from '../db/schema';
import { HttpError } from '../http';
import { summarize, toFoodSummary, per100gOf, type FoodRow } from './foods';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type DbLike = Db | Tx;

const conversionOf = (f: FoodRow) => ({ gramsPerDl: f.gramsPerDlOverride ?? f.gramsPerDl, portions: f.portionsOverride ?? f.portions });

interface LineIn { foodId: string; amount: number; unit: Unit; portionKey?: string | null }

function derive(lines: LineIn[], servings: number, foodById: Map<string, FoodRow>) {
  const grams = lines.map((l) => {
    const food = foodById.get(l.foodId)!;
    return toGrams({ amount: l.amount, unit: l.unit, portionKey: l.portionKey ?? undefined }, conversionOf(food));
  });
  const nutrition = calculateNutrition(
    lines.map((l, i) => ({ grams: grams[i]!, per100g: per100gOf(foodById.get(l.foodId)!) })),
    servings,
  );
  const columns = Object.fromEntries(NUTRIENTS.map((n) => [n, nutrition.perServing[n]])) as Record<Nutrient, number>;
  return {
    grams,
    columns: { ...columns, nutritionIncomplete: nutrition.incomplete, nutritionMissing: nutrition.missing },
  };
}

function langsMissing(input: RecipeInput): Lang[] {
  const texts: (LocalizedText | undefined)[] = [
    input.title, input.intro, input.notes, ...input.steps.map((s) => s.text), ...input.ingredients.map((i) => i.note),
  ];
  const missing = new Set<Lang>();
  for (const t of texts) if (t && (t.en || t.fi)) missingLangs(t).forEach((l) => missing.add(l));
  return (['en', 'fi'] as const).filter((l) => missing.has(l));
}

export function slugify(text: string): string {
  const base = text
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return base.slice(0, 80) || 'recipe';
}

async function uniqueSlug(db: DbLike, base: string): Promise<string> {
  const rows = await db.select({ slug: recipes.slug }).from(recipes)
    .where(sql`${recipes.slug} = ${base} or ${recipes.slug} ~ ${`^${base}-[0-9]+$`}`);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

async function loadFoods(db: DbLike, ids: string[]): Promise<Map<string, FoodRow>> {
  const unique = [...new Set(ids)];
  const rows = unique.length ? await db.select().from(foods).where(inArray(foods.id, unique)) : [];
  return new Map(rows.map((r) => [r.id, r]));
}

export async function saveRecipe(db: Db, input: RecipeInput, id?: string): Promise<RecipeDetail> {
  const recipeId = await db.transaction(async (tx) => {
    const foodById = await loadFoods(tx, input.ingredients.map((i) => i.foodId));
    const unknown = input.ingredients.map((i) => i.foodId).filter((fid) => !foodById.has(fid));
    if (unknown.length) throw new HttpError(400, { error: 'unknown_food', foodIds: [...new Set(unknown)] });
    const { grams, columns } = derive(input.ingredients, input.servings, foodById);
    const values = {
      title: input.title, intro: input.intro ?? null, notes: input.notes ?? null,
      servings: input.servings, totalMinutes: input.totalMinutes, activeMinutes: input.activeMinutes ?? null,
      chillMinutes: input.chillMinutes, equipment: input.equipment, category: input.category, tags: input.tags,
      missingLangs: langsMissing(input), ...columns, updatedAt: new Date(),
    };
    let rid: string;
    if (id) {
      const r = await tx.update(recipes).set(values).where(eq(recipes.id, id)).returning({ id: recipes.id });
      if (!r.length) throw new HttpError(404, { error: 'not_found' });
      rid = id;
      await tx.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, rid));
      await tx.delete(recipeSteps).where(eq(recipeSteps.recipeId, rid));
    } else {
      const slug = await uniqueSlug(tx, slugify(input.title.en ?? input.title.fi ?? ''));
      const [r] = await tx.insert(recipes).values({ ...values, slug }).returning({ id: recipes.id });
      rid = r!.id;
    }
    await tx.insert(recipeIngredients).values(input.ingredients.map((ing, position) => ({
      recipeId: rid, position, foodId: ing.foodId, amount: ing.amount, unit: ing.unit,
      portionKey: ing.portionKey ?? null, grams: grams[position]!, note: ing.note ?? null,
    })));
    await tx.insert(recipeSteps).values(input.steps.map((s, position) => ({
      recipeId: rid, position, text: s.text, timerMinutes: s.timerMinutes ?? null,
    })));
    return rid;
  });
  return (await getRecipeById(db, recipeId))!;
}

export async function recalculateRecipes(db: Db, opts: { recipeIds?: string[]; foodIds?: string[] }): Promise<number> {
  const ids = new Set(opts.recipeIds ?? []);
  if (opts.foodIds?.length) {
    const rows = await db.selectDistinct({ id: recipeIngredients.recipeId }).from(recipeIngredients)
      .where(inArray(recipeIngredients.foodId, opts.foodIds));
    rows.forEach((r) => ids.add(r.id));
  }
  if (!ids.size) return 0;
  await db.transaction(async (tx) => {
    const recs = await tx.select({ id: recipes.id, servings: recipes.servings }).from(recipes).where(inArray(recipes.id, [...ids]));
    for (const rec of recs) {
      const lines = await tx.select().from(recipeIngredients).where(eq(recipeIngredients.recipeId, rec.id)).orderBy(asc(recipeIngredients.position));
      const foodById = await loadFoods(tx, lines.map((l) => l.foodId));
      const { grams, columns } = derive(lines.map((l) => ({ ...l, unit: l.unit as Unit })), rec.servings, foodById);
      for (const [i, line] of lines.entries()) {
        if (line.grams !== grams[i]) await tx.update(recipeIngredients).set({ grams: grams[i]! }).where(eq(recipeIngredients.id, line.id));
      }
      await tx.update(recipes).set({ ...columns, updatedAt: new Date() }).where(eq(recipes.id, rec.id));
    }
  });
  return ids.size;
}

type RecipeRow = typeof recipes.$inferSelect;

async function toDetail(db: Db, rec: RecipeRow): Promise<RecipeDetail> {
  const lines = await db.select().from(recipeIngredients).where(eq(recipeIngredients.recipeId, rec.id)).orderBy(asc(recipeIngredients.position));
  const steps = await db.select().from(recipeSteps).where(eq(recipeSteps.recipeId, rec.id)).orderBy(asc(recipeSteps.position));
  const foodRows = [...(await loadFoods(db, lines.map((l) => l.foodId))).values()];
  const summaries = new Map((await summarize(db, foodRows)).map((s) => [s.id, s]));
  const perServing = Object.fromEntries(NUTRIENTS.map((n) => [n, rec[n] ?? 0])) as Record<Nutrient, number>;
  return {
    id: rec.id, slug: rec.slug, title: rec.title,
    ...(rec.intro ? { intro: rec.intro } : {}), ...(rec.notes ? { notes: rec.notes } : {}),
    servings: rec.servings, totalMinutes: rec.totalMinutes, activeMinutes: rec.activeMinutes, chillMinutes: rec.chillMinutes,
    equipment: rec.equipment as Equipment[], category: rec.category as Category, tags: rec.tags,
    nutrition: { perServing, incomplete: rec.nutritionIncomplete as Nutrient[], missing: rec.nutritionMissing },
    missingLangs: rec.missingLangs as Lang[],
    ingredients: lines.map((l) => ({
      position: l.position, food: summaries.get(l.foodId) ?? toFoodSummary(foodRows.find((f) => f.id === l.foodId)!, []),
      amount: l.amount, unit: l.unit as Unit, portionKey: l.portionKey, grams: l.grams, note: l.note,
    })),
    steps: steps.map((s) => ({ position: s.position, text: s.text, timerMinutes: s.timerMinutes })),
    updatedAt: rec.updatedAt.toISOString(),
  };
}

export async function getRecipeBySlug(db: Db, slug: string): Promise<RecipeDetail | null> {
  const [rec] = await db.select().from(recipes).where(eq(recipes.slug, slug));
  return rec ? toDetail(db, rec) : null;
}

export async function getRecipeById(db: Db, id: string): Promise<RecipeDetail | null> {
  const [rec] = await db.select().from(recipes).where(eq(recipes.id, id));
  return rec ? toDetail(db, rec) : null;
}

export async function deleteRecipe(db: Db, id: string): Promise<void> {
  const r = await db.delete(recipes).where(eq(recipes.id, id)).returning({ id: recipes.id });
  if (!r.length) throw new HttpError(404, { error: 'not_found' });
}
