import type { Context } from 'hono';
import { z } from 'zod';
import { formatIssues } from '@recipes/shared';

export class HttpError extends Error {
  constructor(public status: 400 | 401 | 404 | 409, public body: Record<string, unknown>) { super(String(body.error)); }
}

export async function parseBody<S extends z.ZodType>(c: Context, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try { json = await c.req.json(); } catch { throw new HttpError(400, { error: 'invalid_json' }); }
  const r = schema.safeParse(json);
  if (!r.success) throw new HttpError(400, { error: 'invalid', issues: formatIssues(r.error) });
  return r.data;
}

const uuid = z.uuid();
export function idParam(c: Context, name = 'id'): string {
  const id = c.req.param(name);
  if (!id || !uuid.safeParse(id).success) throw new HttpError(404, { error: 'not_found' });
  return id;
}
