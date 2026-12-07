import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import type { Db } from './db/client';
import { user, session, account, verification } from './db/schema';

export interface AuthOptions { allowSignUp: boolean; secret: string; baseURL: string }

export function createAuth(db: Db, opts: AuthOptions) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: 'pg', schema: { user, session, account, verification } }),
    secret: opts.secret,
    baseURL: opts.baseURL,
    basePath: '/api/auth',
    trustedOrigins: [opts.baseURL],
    emailAndPassword: { enabled: true, disableSignUp: !opts.allowSignUp, minPasswordLength: 10 },
  });
}
export type Auth = ReturnType<typeof createAuth>;

export function authOptionsFromEnv(allowSignUp = false): AuthOptions {
  return {
    allowSignUp,
    secret: process.env.BETTER_AUTH_SECRET ?? 'dev-only-secret-change-me-0123456789abcdef',
    baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:8081',
  };
}
