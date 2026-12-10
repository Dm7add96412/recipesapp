import { Hono } from 'hono';
import { z } from 'zod';
import type { MatchResult } from '@recipes/shared';
import type { AppDeps } from '../app';
import { parseBody } from '../http';
import { searchFoods } from '../services/search';

export function adminImportRoutes(deps: AppDeps) {
  const r = new Hono();
  r.post('/match', async (c) => {
    const { names } = await parseBody(c, z.object({ names: z.array(z.string()).min(1).max(100) }));
    const matches: MatchResult[] = [];
    for (const name of names) {
      const q = name.trim();
      if (q.length < 2) { matches.push({ name, best: null, confident: false, alternatives: [] }); continue; }
      const results = await searchFoods(deps.db, q, { limit: 5 });
      const [best, ...rest] = results;
      const strip = ({ matchKind: _k, score: _s, ...food }: (typeof results)[number]) => food;
      matches.push({
        name,
        best: best ? strip(best) : null,
        // Filled in when the name is the food's name, its start, a whole word in it or the end of a compound word.
        confident: !!best && (best.matchKind === 'exact' || best.matchKind === 'prefix' || best.matchKind === 'word'),
        alternatives: rest.map(strip),
      });
    }
    return c.json({ matches });
  });
  return r;
}
