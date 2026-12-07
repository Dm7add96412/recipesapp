import { eq } from 'drizzle-orm';
import type { Db } from './db/client';
import { user } from './db/schema';
import { createAuth, authOptionsFromEnv } from './auth';

export async function ensureAdmin(db: Db, email: string, password: string): Promise<'created' | 'exists'> {
  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, email.toLowerCase()));
  if (existing.length) return 'exists';
  const auth = createAuth(db, authOptionsFromEnv(true));
  await auth.api.signUpEmail({ body: { email, password, name: 'Admin' } });
  return 'created';
}
