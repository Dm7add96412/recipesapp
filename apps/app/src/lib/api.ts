import type { ZodType } from 'zod';

export class ApiError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`API error ${status}`);
    this.name = 'ApiError';
  }
}

async function handle<T>(res: { ok: boolean; status: number; json(): Promise<unknown> }, schema: ZodType<T>): Promise<T> {
  if (res.status === 204) return schema.parse(null);
  let body: unknown = null;
  try { body = await res.json(); } catch { body = null; }
  if (!res.ok) throw new ApiError(res.status, body);
  return schema.parse(body);
}

export async function apiGet<T>(path: string, schema: ZodType<T>, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, credentials: 'include' });
  return handle(res, schema);
}

export async function apiSend<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body: unknown, schema: ZodType<T>): Promise<T> {
  const init: RequestInit = { method, credentials: 'include' };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { 'content-type': 'application/json' };
  }
  return handle(await fetch(path, init), schema);
}

export async function apiUpload<T>(path: string, form: FormData, schema: ZodType<T>): Promise<T> {
  return handle(await fetch(path, { method: 'POST', body: form, credentials: 'include' }), schema);
}
