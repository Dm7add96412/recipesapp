import { sql } from 'drizzle-orm';
import type { FoodSearchResult, MatchKind } from '@recipes/shared';
import type { Db } from '../db/client';
import { foods } from '../db/schema';
import { summarize, type FoodRow } from './foods';

const KINDS: MatchKind[] = ['exact', 'prefix', 'word', 'fuzzy'];
const escapeLike = (s: string) => s.replace(/[\%_]/g, (m) => `\${m}`);

/**
 * Ranking: match kind (exact > prefix > word > fuzzy), custom products first,
 * then shorter first word (basic "Mustikka, ..." before "Mustikkakeitto"),
 * then trigram similarity, then shorter name.
 */
export async function searchFoods(db: Db, q: string, opts: { limit?: number } = {}): Promise<FoodSearchResult[]> {
  const term = q.trim().toLowerCase();
  const like = escapeLike(term);
  const limit = opts.limit ?? 10;
  const rows = await db.execute<{ id: string; kind: number; score: number }>(sql`
    with names as (
      select f.id, f.source, n.name,
             f_unaccent(lower(n.name)) as norm,
             f_unaccent(${term}) as q
      from ${foods} f
      cross join lateral (values (f.name_fi), (f.name_en)) as n(name)
      where f.retired_at is null and n.name is not null
    ), scored as (
      select id, source, name,
        case
          when norm = q then 0
          when norm like (${like} || '%') escape '\' then 1
          when (' ' || regexp_replace(norm, '[,()/-]', ' ', 'g')) like ('% ' || ${like} || '%') escape '\' then 2
          when greatest(similarity(norm, q), word_similarity(q, norm)) > 0.3 then 3
          else 9
        end as kind,
        greatest(similarity(norm, q), word_similarity(q, norm)) as score,
        length(split_part(regexp_replace(norm, '[,(]', ' ', 'g'), ' ', 1)) as first_word_len,
        length(norm) as len
      from names
    ), best as (
      select distinct on (id) id, source, kind, score, first_word_len, len
      from scored where kind < 9
      order by id, kind, score desc
    )
    select id, kind, score from best
    order by kind, (source = 'custom') desc, first_word_len, score desc, len
    limit ${limit}
  `);
  const list = [...rows];
  if (!list.length) return [];
  const foodRows = await db.query.foods.findMany({ where: (f, { inArray }) => inArray(f.id, list.map((r) => r.id)) });
  const byId = new Map((await summarize(db, foodRows as FoodRow[])).map((s) => [s.id, s]));
  return list.map((r) => ({ ...byId.get(r.id)!, matchKind: KINDS[r.kind]!, score: Number(r.score) }));
}
