import { and, desc, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import type { FineliSyncRecord, SyncCounts } from '@recipes/shared';
import type { Db } from '../db/client';
import { foods, foodGroups, ingredientGroups, fineliSyncs } from '../db/schema';
import { recalculateRecipes } from '../services/recipes';
import { parseFineliZip, type FineliDataset, type FineliFood } from './parse';

type FoodRow = typeof foods.$inferSelect;

function baseColumns(f: FineliFood) {
  return {
    nameFi: f.nameFi, nameEn: f.nameEn, ...f.per100g, gramsPerDl: f.gramsPerDl, portions: f.portions,
  };
}

function differs(row: FoodRow, f: FineliFood): boolean {
  const next = baseColumns(f);
  return (Object.keys(next) as (keyof typeof next)[]).some((k) =>
    k === 'portions' ? JSON.stringify(row.portions) !== JSON.stringify(next.portions) : row[k] !== next[k],
  ) || row.retiredAt !== null;
}

/** Imports a parsed dataset in one transaction. Custom products and admin overrides are never touched. */
export async function importFineliDataset(db: Db, ds: FineliDataset): Promise<SyncCounts> {
  return db.transaction(async (tx) => {
    const counts: SyncCounts = { added: 0, updated: 0, unchanged: 0, retired: 0, recipesRecalculated: 0 };

    const groupIdByClass = new Map<string, string>();
    for (const cl of ds.classes) {
      const [g] = await tx.insert(ingredientGroups)
        .values({ fineliClass: cl.code, nameFi: cl.nameFi, nameEn: cl.nameEn })
        .onConflictDoUpdate({ target: ingredientGroups.fineliClass, set: { nameFi: cl.nameFi, nameEn: cl.nameEn } })
        .returning({ id: ingredientGroups.id });
      groupIdByClass.set(cl.code, g!.id);
    }

    const existing = new Map(
      (await tx.select().from(foods).where(eq(foods.source, 'fineli'))).map((r) => [r.fineliId!, r]),
    );
    const changedIds: string[] = [];
    const idByFineli = new Map<number, string>();
    const toInsert = ds.foods.filter((f) => !existing.has(f.fineliId));
    for (let i = 0; i < toInsert.length; i += 500) {
      const rows = await tx.insert(foods)
        .values(toInsert.slice(i, i + 500).map((f) => ({ source: 'fineli' as const, fineliId: f.fineliId, ...baseColumns(f) })))
        .returning({ id: foods.id, fineliId: foods.fineliId });
      rows.forEach((r) => idByFineli.set(r.fineliId!, r.id));
    }
    counts.added = toInsert.length;

    for (const f of ds.foods) {
      const row = existing.get(f.fineliId);
      if (!row) continue;
      idByFineli.set(f.fineliId, row.id);
      if (differs(row, f)) {
        await tx.update(foods).set({ ...baseColumns(f), retiredAt: null, updatedAt: new Date() }).where(eq(foods.id, row.id));
        changedIds.push(row.id);
        counts.updated++;
      } else counts.unchanged++;
    }

    const incoming = ds.foods.map((f) => f.fineliId);
    const retired = await tx.update(foods).set({ retiredAt: new Date() })
      .where(and(eq(foods.source, 'fineli'), isNull(foods.retiredAt), incoming.length ? notInArray(foods.fineliId, incoming) : undefined))
      .returning({ id: foods.id });
    counts.retired = retired.length;
    changedIds.push(...retired.map((r) => r.id));

    const unlocked = ds.foods.filter((f) => {
      const row = existing.get(f.fineliId);
      return !row || !row.groupsLocked;
    });
    const unlockedIds = unlocked.map((f) => idByFineli.get(f.fineliId)!);
    for (let i = 0; i < unlockedIds.length; i += 1000) {
      await tx.delete(foodGroups).where(inArray(foodGroups.foodId, unlockedIds.slice(i, i + 1000)));
    }
    const memberships = unlocked
      .filter((f) => f.classCode && groupIdByClass.has(f.classCode))
      .map((f) => ({ foodId: idByFineli.get(f.fineliId)!, groupId: groupIdByClass.get(f.classCode!)! }));
    for (let i = 0; i < memberships.length; i += 1000) await tx.insert(foodGroups).values(memberships.slice(i, i + 1000));

    if (changedIds.length) counts.recipesRecalculated = await recalculateRecipes(tx as unknown as Db, { foodIds: changedIds });
    return counts;
  });
}

type SyncRow = typeof fineliSyncs.$inferSelect;
export function toSyncRecord(r: SyncRow): FineliSyncRecord {
  return {
    id: r.id, startedAt: r.startedAt.toISOString(), finishedAt: r.finishedAt?.toISOString() ?? null,
    status: r.status, fineliVersion: r.fineliVersion, sourceFilename: r.sourceFilename, counts: r.counts ?? null, error: r.error,
  };
}

export class SyncInProgressError extends Error {}
const STALE_AFTER_MS = 10 * 60 * 1000;

export async function runFineliSync(db: Db, zip: Uint8Array, filename: string): Promise<FineliSyncRecord> {
  const running = await db.select().from(fineliSyncs)
    .where(and(eq(fineliSyncs.status, 'running'), sql`${fineliSyncs.startedAt} > now() - ${`${STALE_AFTER_MS / 1000} seconds`}::interval`));
  if (running.length) throw new SyncInProgressError('A Fineli sync is already running.');
  const [row] = await db.insert(fineliSyncs).values({ status: 'running', sourceFilename: filename }).returning();
  try {
    const ds = parseFineliZip(zip);
    const counts = await importFineliDataset(db, ds);
    const [done] = await db.update(fineliSyncs)
      .set({ status: 'succeeded', finishedAt: new Date(), fineliVersion: ds.version, counts })
      .where(eq(fineliSyncs.id, row!.id)).returning();
    return toSyncRecord(done!);
  } catch (e) {
    const [failed] = await db.update(fineliSyncs)
      .set({ status: 'failed', finishedAt: new Date(), error: e instanceof Error ? e.message : String(e) })
      .where(eq(fineliSyncs.id, row!.id)).returning();
    return toSyncRecord(failed!);
  }
}

export async function syncHistory(db: Db): Promise<{ lastSuccess: FineliSyncRecord | null; history: FineliSyncRecord[] }> {
  const history = await db.select().from(fineliSyncs).orderBy(desc(fineliSyncs.startedAt)).limit(10);
  const [last] = await db.select().from(fineliSyncs).where(eq(fineliSyncs.status, 'succeeded')).orderBy(desc(fineliSyncs.startedAt)).limit(1);
  return { lastSuccess: last ? toSyncRecord(last) : null, history: history.map(toSyncRecord) };
}
