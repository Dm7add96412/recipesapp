import { eq, sql } from 'drizzle-orm';
import type { GroupInput, GroupSummary } from '@recipes/shared';
import type { Db } from '../db/client';
import { ingredientGroups, foodGroups } from '../db/schema';
import { HttpError } from '../http';

type GroupRow = typeof ingredientGroups.$inferSelect;
const name = (r: GroupRow) => ({ ...(r.nameEn ? { en: r.nameEn } : {}), ...(r.nameFi ? { fi: r.nameFi } : {}) });

export async function listGroups(db: Db): Promise<GroupSummary[]> {
  const rows = await db
    .select({ g: ingredientGroups, foodCount: sql<number>`count(${foodGroups.foodId})::int` })
    .from(ingredientGroups)
    .leftJoin(foodGroups, eq(foodGroups.groupId, ingredientGroups.id))
    .groupBy(ingredientGroups.id)
    .orderBy(sql`lower(coalesce(${ingredientGroups.nameEn}, ${ingredientGroups.nameFi}))`);
  return rows.map(({ g, foodCount }) => ({ id: g.id, name: name(g), fineliClass: g.fineliClass, foodCount }));
}

export async function createGroup(db: Db, input: GroupInput): Promise<GroupSummary> {
  const [g] = await db.insert(ingredientGroups).values({ nameEn: input.name.en ?? null, nameFi: input.name.fi ?? null }).returning();
  return { id: g!.id, name: name(g!), fineliClass: null, foodCount: 0 };
}

export async function renameGroup(db: Db, id: string, input: GroupInput): Promise<void> {
  const r = await db.update(ingredientGroups).set({ nameEn: input.name.en ?? null, nameFi: input.name.fi ?? null })
    .where(eq(ingredientGroups.id, id)).returning({ id: ingredientGroups.id });
  if (!r.length) throw new HttpError(404, { error: 'not_found' });
}

export async function deleteGroup(db: Db, id: string): Promise<void> {
  const r = await db.delete(ingredientGroups).where(eq(ingredientGroups.id, id)).returning({ id: ingredientGroups.id });
  if (!r.length) throw new HttpError(404, { error: 'not_found' });
}
