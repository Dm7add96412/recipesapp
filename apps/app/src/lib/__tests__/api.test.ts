import { z } from 'zod';
import { apiGet, apiSend, ApiError } from '../api';

const mockFetch = (status: number, body: unknown) =>
  jest.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

afterEach(() => { (global as any).fetch = undefined; });

it('apiGet validates the response with the schema', async () => {
  (global as any).fetch = mockFetch(200, { ok: true });
  await expect(apiGet('/api/health', z.object({ ok: z.boolean() }))).resolves.toEqual({ ok: true });
  expect((global as any).fetch).toHaveBeenCalledWith('/api/health', expect.objectContaining({ credentials: 'include' }));
});
it('apiGet throws ApiError on 4xx with the body', async () => {
  (global as any).fetch = mockFetch(404, { error: 'not_found' });
  await expect(apiGet('/api/recipes/nope', z.object({}))).rejects.toMatchObject({ status: 404, body: { error: 'not_found' } });
});
it('apiGet throws when the response does not match the schema', async () => {
  (global as any).fetch = mockFetch(200, { ok: 'yes' });
  await expect(apiGet('/api/health', z.object({ ok: z.boolean() }))).rejects.toThrow();
});
it('apiSend sends JSON and handles 204', async () => {
  (global as any).fetch = jest.fn().mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error('no body'); } });
  await expect(apiSend('DELETE', '/api/admin/recipes/x', undefined, z.null())).resolves.toBeNull();
  (global as any).fetch = mockFetch(201, { id: 'a' });
  await apiSend('POST', '/api/admin/groups', { name: { en: 'X' } }, z.object({ id: z.string() }));
  expect((global as any).fetch).toHaveBeenCalledWith('/api/admin/groups', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ name: { en: 'X' } }), headers: { 'content-type': 'application/json' },
  }));
});
it('ApiError is an Error', () => { expect(new ApiError(500, null)).toBeInstanceOf(Error); });
