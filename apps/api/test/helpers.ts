import { sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { createDb, type Db } from '../src/db/client';
import { createApp, type AppHooks } from '../src/app';
import { foods } from '../src/db/schema';

export interface TestContext { app: Hono; db: Db; close(): Promise<void> }

export async function createTestContext(opts: { hooks?: AppHooks } = {}): Promise<TestContext> {
  const { db, close } = createDb(process.env.TEST_DATABASE_URL!);
  await resetDb(db);
  const app = createApp({ db, auth: null, hooks: opts.hooks });
  return { app, db, close };
}

export async function resetDb(db: Db): Promise<void> {
  await db.execute(sql`truncate recipe_steps, recipe_ingredients, recipes, food_groups, ingredient_groups, foods, fineli_syncs restart identity cascade`);
}

export type FoodRow = typeof foods.$inferSelect;
export async function makeFood(db: Db, partial: Partial<typeof foods.$inferInsert> = {}): Promise<FoodRow> {
  const [row] = await db.insert(foods).values({
    source: 'custom', nameFi: 'Testiruoka', nameEn: 'Test food',
    kcal: 100, protein: 10, carbs: 10, sugar: 1, fat: 5, satFat: 1, fibre: 1, salt: 0.1,
    ...partial,
  }).returning();
  return row!;
}
