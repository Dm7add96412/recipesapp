import { sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { createDb, type Db } from '../src/db/client';
import { createApp, type AppHooks } from '../src/app';
import { createAuth, authOptionsFromEnv } from '../src/auth';
import { ensureAdmin } from '../src/seed';
import { eq } from 'drizzle-orm';
import { foods, recipes } from '../src/db/schema';
import { saveRecipe } from '../src/services/recipes';
import { recipeInputSchema } from '@recipes/shared';
import type { LocalizedText } from '@recipes/shared';

export interface TestContext { app: Hono; db: Db; close(): Promise<void> }

export async function createTestContext(opts: { hooks?: AppHooks } = {}): Promise<TestContext> {
  const { db, close } = createDb(process.env.TEST_DATABASE_URL!);
  await resetDb(db);
  const app = createApp({ db, auth: createAuth(db, authOptionsFromEnv(false)), hooks: opts.hooks });
  return { app, db, close };
}

export async function resetDb(db: Db): Promise<void> {
  await db.execute(sql`truncate recipe_steps, recipe_ingredients, recipes, food_groups, ingredient_groups, foods, fineli_syncs restart identity cascade`);
  await db.execute(sql`truncate session, account, verification, "user" cascade`);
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

export const ADMIN = { email: 'admin@example.com', password: 'correct-horse-battery' };
export async function seedAdmin(db: Db): Promise<typeof ADMIN> {
  await ensureAdmin(db, ADMIN.email, ADMIN.password);
  return ADMIN;
}
export async function loginAsAdmin(app: Hono): Promise<string> {
  const res = await app.request('/api/auth/sign-in/email', {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8081' },
    body: JSON.stringify(ADMIN),
  });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${await res.text()}`);
  return res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

export function client(app: Hono, cookie?: string) {
  const headers = (json: boolean): Record<string, string> => ({
    ...(json ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), origin: 'http://localhost:8081',
  });
  const send = (method: string) => (path: string, body?: unknown) =>
    app.request(path, { method, headers: headers(body !== undefined), body: body === undefined ? undefined : JSON.stringify(body) });
  return {
    get: send('GET'), post: send('POST'), put: send('PUT'), patch: send('PATCH'), del: send('DELETE'),
    async getJson(path: string) { const r = await send('GET')(path); if (!r.ok) throw new Error(`${path} -> ${r.status}`); return r.json() as Promise<any>; },
  };
}

/** Saves a minimal recipe using a food, through the real service. */
export async function insertRecipeUsing(db: Db, foodId: string, r: { slug: string; title: LocalizedText }) {
  const saved = await saveRecipe(db, recipeInputSchema.parse({
    title: r.title, servings: 1, totalMinutes: 5, equipment: [], category: 'snack',
    ingredients: [{ foodId, amount: 100, unit: 'g' }], steps: [{ text: { en: 'Eat.' } }],
  }));
  await db.update(recipes).set({ slug: r.slug }).where(eq(recipes.id, saved.id));
  return saved;
}
