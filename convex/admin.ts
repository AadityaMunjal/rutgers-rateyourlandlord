import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import type { MutationCtx } from './_generated/server';
import { requireAdmin } from './lib/access';
import { publicLandlord, publicReview } from './lib/publicShape';
import { landlordStatus, verificationStatus } from './schema';
import { refreshLandlordStats } from './lib/landlordStats';

async function reviewIdOrThrow(ctx: MutationCtx, id: string) {
  const reviewId = ctx.db.normalizeId('reviews', id);
  if (!reviewId || !(await ctx.db.get(reviewId))) throw new ConvexError('Review not found');
  return reviewId;
}

async function landlordIdOrThrow(ctx: MutationCtx, id: string) {
  const landlordId = ctx.db.normalizeId('landlords', id);
  if (!landlordId || !(await ctx.db.get(landlordId))) throw new ConvexError('Landlord not found');
  return landlordId;
}

export const restoreReview = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const reviewId = await reviewIdOrThrow(ctx, id);
    await ctx.db.patch(reviewId, { is_deleted: false, updated_at: Date.now() });
    await refreshLandlordStats(ctx, (await ctx.db.get(reviewId))!.landlord_id);
  },
});

export const deleteLandlord = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(await landlordIdOrThrow(ctx, id), { is_deleted: true });
  },
});

export const setLandlordStatus = mutation({
  args: { id: v.string(), status: landlordStatus },
  handler: async (ctx, { id, status }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(await landlordIdOrThrow(ctx, id), { status });
  },
});

export const setReviewVerification = mutation({
  args: { id: v.string(), status: verificationStatus },
  handler: async (ctx, { id, status }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(await reviewIdOrThrow(ctx, id), { verification_status: status, updated_at: Date.now() });
  },
});

export const pendingLandlords = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const landlords = await ctx.db.query('landlords').withIndex('by_status', q => q.eq('status', 'pending').eq('is_deleted', false)).order('desc').collect();
    return landlords.map(publicLandlord);
  },
});

export const pendingReviews = query({
  args: {},
  handler: async ctx => {
    const admin = await requireAdmin(ctx);
    const reviews = await ctx.db.query('reviews').withIndex('by_verification', q => q.eq('verification_status', 'pending').eq('is_deleted', false)).order('desc').collect();
    return reviews.map(r => publicReview(r, admin));
  },
});

export const stats = query({
  args: {},
  handler: async ctx => {
    await requireAdmin(ctx);
    const approved = await ctx.db.query('landlords').withIndex('by_status', q => q.eq('status', 'approved').eq('is_deleted', false)).collect();
    const reviews = await ctx.db.query('reviews').filter(q => q.eq(q.field('is_deleted'), false)).collect();
    const addresses = new Set(reviews.map(r => r.property_address?.trim().toLowerCase()).filter(Boolean));
    const users = new Set(reviews.map(r => r.user_id));
    return { landlordCount: approved.length, reviewCount: reviews.length, addressCount: addresses.size, userCount: users.size };
  },
});
