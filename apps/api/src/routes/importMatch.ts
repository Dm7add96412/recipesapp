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
        // Any real match is filled in, partial ones too: the owner reviews every import. Only a loose
        // guess by similarity (e.g. "kurkuma" giving a juice) is left for the owner to pick.
        confident: !!best && best.matchKind !== 'fuzzy',
        alternatives: rest.map(strip),
      });
    }
    return c.json({ matches });
  });
  return r;
}
