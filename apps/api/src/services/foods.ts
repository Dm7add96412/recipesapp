import { eq, inArray, sql } from 'drizzle-orm';
import type { CustomFoodInput, FoodConversionPatch, FoodSummary, Per100g } from '@recipes/shared';
import type { Db } from '../db/client';
import { foods, foodGroups, recipeIngredients, recipes } from '../db/schema';
import { HttpError } from '../http';

export type FoodRow = typeof foods.$inferSelect;

export function per100gOf(row: FoodRow): Per100g {
  return { kcal: row.kcal, protein: row.protein, carbs: row.carbs, sugar: row.sugar, fat: row.fat, satFat: row.satFat, fibre: row.fibre, salt: row.salt };
}

export function toFoodSummary(row: FoodRow, groupIds: string[]): FoodSummary {
  return {
    id: row.id,
    source: row.source,
    name: { ...(row.nameEn ? { en: row.nameEn } : {}), ...(row.nameFi ? { fi: row.nameFi } : {}) },
    brand: row.brand,
    per100g: per100gOf(row),
    conversion: { gramsPerDl: row.gramsPerDlOverride ?? row.gramsPerDl, portions: row.portionsOverride ?? row.portions },
    groupIds,
    retired: row.retiredAt !== null,
  };
}

export async function groupIdsFor(db: Db, foodIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>(foodIds.map((id) => [id, []]));
  if (!foodIds.length) return map;
  const rows = await db.select().from(foodGroups).where(inArray(foodGroups.foodId, foodIds));
  for (const r of rows) map.get(r.foodId)?.push(r.groupId);
  return map;
}

export async function summarize(db: Db, rows: FoodRow[]): Promise<FoodSummary[]> {
  const groups = await groupIdsFor(db, rows.map((r) => r.id));
  return rows.map((r) => toFoodSummary(r, groups.get(r.id) ?? []));
}

export async function getFood(db: Db, id: string): Promise<FoodSummary | null> {
  const [row] = await db.select().from(foods).where(eq(foods.id, id));
  return row ? (await summarize(db, [row]))[0]! : null;
}

async function requireFood(db: Db, id: string): Promise<FoodRow> {
  const [row] = await db.select().from(foods).where(eq(foods.id, id));
  if (!row) throw new HttpError(404, { error: 'not_found' });
  return row;
}

function customColumns(input: CustomFoodInput) {
  return {
    nameEn: input.name.en ?? null, nameFi: input.name.fi ?? null, brand: input.brand ?? null,
    ...input.per100g, gramsPerDl: input.gramsPerDl ?? null, portions: input.portions,
  };
}

export async function createCustomFood(db: Db, input: CustomFoodInput): Promise<FoodSummary> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(foods).values({ source: 'custom', ...customColumns(input) }).returning();
    if (input.groupIds.length) await tx.insert(foodGroups).values(input.groupIds.map((groupId) => ({ foodId: row!.id, groupId })));
    return toFoodSummary(row!, input.groupIds);
  });
}

export async function updateCustomFood(db: Db, id: string, input: CustomFoodInput): Promise<FoodSummary> {
  const existing = await requireFood(db, id);
  if (existing.source !== 'custom') throw new HttpError(400, { error: 'not_custom' });
  return db.transaction(async (tx) => {
    const [row] = await tx.update(foods).set({ ...customColumns(input), updatedAt: new Date() }).where(eq(foods.id, id)).returning();
    await tx.delete(foodGroups).where(eq(foodGroups.foodId, id));
    if (input.groupIds.length) await tx.insert(foodGroups).values(input.groupIds.map((groupId) => ({ foodId: id, groupId })));
    return toFoodSummary(row!, input.groupIds);
  });
}

export async function deleteCustomFood(db: Db, id: string): Promise<void> {
  const existing = await requireFood(db, id);
  if (existing.source !== 'custom') throw new HttpError(400, { error: 'not_custom' });
  const users = await db
    .selectDistinct({ slug: recipes.slug, title: recipes.title })
    .from(recipeIngredients)
    .innerJoin(recipes, eq(recipes.id, recipeIngredients.recipeId))
    .where(eq(recipeIngredients.foodId, id));
  if (users.length) throw new HttpError(409, { error: 'food_in_use', recipes: users });
  await db.delete(foods).where(eq(foods.id, id));
}

export async function patchConversion(db: Db, id: string, patch: FoodConversionPatch): Promise<FoodSummary> {
  const existing = await requireFood(db, id);
  const set = existing.source === 'fineli'
    ? { gramsPerDlOverride: patch.gramsPerDl, portionsOverride: patch.portions }
    : { gramsPerDl: patch.gramsPerDl, portions: patch.portions };
  await db.update(foods).set({ ...set, updatedAt: new Date() }).where(eq(foods.id, id));
  return (await getFood(db, id))!;
}

export async function setFoodGroups(db: Db, id: string, groupIds: string[]): Promise<FoodSummary> {
  const existing = await requireFood(db, id);
  await db.transaction(async (tx) => {
    await tx.delete(foodGroups).where(eq(foodGroups.foodId, id));
    const unique = [...new Set(groupIds)];
    if (unique.length) await tx.insert(foodGroups).values(unique.map((groupId) => ({ foodId: id, groupId })));
    if (existing.source === 'fineli') await tx.update(foods).set({ groupsLocked: true }).where(eq(foods.id, id));
  });
  return (await getFood(db, id))!;
}

/** Custom products, alphabetical by English name (Finnish when English is missing). */
export async function listCustomFoods(db: Db): Promise<FoodSummary[]> {
  const rows = await db.select().from(foods).where(eq(foods.source, 'custom'))
    .orderBy(sql`lower(coalesce(${foods.nameEn}, ${foods.nameFi}))`);
  return summarize(db, rows);
}
