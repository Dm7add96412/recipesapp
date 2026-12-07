import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Db } from './db/client';
import { user, session, account, verification } from './db/schema';

export interface AuthOptions { allowSignUp: boolean; secret: string; baseURL: string; trustedOrigins?: string[] }

export function createAuth(db: Db, opts: AuthOptions) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
    secret: opts.secret,
    baseURL: opts.baseURL,
    basePath: '/api/auth',
    trustedOrigins: [opts.baseURL, ...(opts.trustedOrigins ?? [])],
    // Better Auth turns the origin check off under NODE_ENV=test; keep it on so tests match production.
    advanced: { disableOriginCheck: false },
    emailAndPassword: { enabled: true, disableSignUp: !opts.allowSignUp, minPasswordLength: 10 },
  });
}
export type Auth = ReturnType<typeof createAuth>;

export function authOptionsFromEnv(allowSignUp = false): AuthOptions {
  return {
    allowSignUp,
    secret: process.env.BETTER_AUTH_SECRET ?? 'dev-only-secret-change-me-0123456789abcdef',
    baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:8081',
    // Extra origins that may sign in, e.g. the PC's LAN address for testing on a phone.
    trustedOrigins: (process.env.TRUSTED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  };
}
