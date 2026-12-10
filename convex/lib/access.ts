import { ConvexError } from 'convex/values';
import type { UserIdentity } from 'convex/server';
import type { QueryCtx } from '../_generated/server';
import { siteConfig } from '../../siteConfig';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function requireIdentity(ctx: QueryCtx): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError('Not signed in');
  return identity;
}

/** Clerk may send email_verified as a boolean or as the string "true", depending on the token setup. */
function hasVerifiedEmail(identity: UserIdentity | null): boolean {
  const verified = identity?.emailVerified as unknown;
  return verified === true || verified === 'true';
}

/** Admins are the verified emails listed in the ADMIN_EMAILS environment variable (comma-separated). */
export function isAdminIdentity(identity: UserIdentity | null): boolean {
  const email = identity?.email?.trim().toLowerCase();
  if (!email || !hasVerifiedEmail(identity)) return false;
  const admins = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email);
}

export async function requireAdmin(ctx: QueryCtx): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!isAdminIdentity(identity)) throw new ConvexError('Admins only');
  return identity!;
}

/** A student badge needs a verified email on one of the configured school domains. */
export function isVerifiedStudent(identity: UserIdentity): boolean {
  if (!hasVerifiedEmail(identity) || !identity.email) return false;
  const domain = identity.email.trim().toLowerCase().split('@').pop() ?? '';
  return siteConfig.students.emailDomains.map(d => d.toLowerCase()).includes(domain);
}

export async function assertRateLimit(
  ctx: QueryCtx,
  table: 'reviews' | 'landlords',
  userId: string,
  max: number
): Promise<void> {
  const since = Date.now() - DAY_MS;
  const recent =
    table === 'reviews'
      ? await ctx.db.query('reviews').withIndex('by_user', q => q.eq('user_id', userId)).filter(q => q.gt(q.field('_creationTime'), since)).collect()
      : await ctx.db.query('landlords').withIndex('by_creator', q => q.eq('created_by', userId)).filter(q => q.gt(q.field('_creationTime'), since)).collect();
  if (recent.length >= max) throw new ConvexError('Daily limit reached. Please try again tomorrow.');
}
