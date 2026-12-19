import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { UserIdentity } from 'convex/server';
import { assertRateLimit, isAdminIdentity, isVerifiedStudent, requireIdentity } from './lib/access';
import { checkReviewFields, reviewInput, reviewPatch } from './lib/reviewFields';
import { publicReview } from './lib/publicShape';
import { refreshLandlordStats } from './lib/landlordStats';
import { siteConfig } from '../siteConfig';

type ReviewInput = {
  landlord_rating: number;
  building_rating: number;
  bedrooms?: number;
  comment: string;
  tags: string[];
  rent_amount?: number;
  property_address?: string;
  would_rent_again: boolean;
};

/** Shared by reviews.create and landlords.create (first review). */
export async function insertReview(
  ctx: MutationCtx,
  identity: UserIdentity,
  landlord_id: Id<'landlords'>,
  input: ReviewInput
): Promise<Id<'reviews'>> {
  checkReviewFields(input);
  await assertRateLimit(ctx, 'reviews', identity.subject, siteConfig.limits.reviewsPerDay);
  const id = await ctx.db.insert('reviews', {
    ...input,
    landlord_id,
    user_id: identity.subject,
    created_by_student: isVerifiedStudent(identity),
    // New reviews wait in the admin "Pending Reviews" queue for verification.
    verification_status: 'pending',
    is_deleted: false,
    updated_at: Date.now(),
  });
  await refreshLandlordStats(ctx, landlord_id);
  return id;
}

export const create = mutation({
  args: { landlord_id: v.string(), ...reviewInput },
  handler: async (ctx, { landlord_id, ...input }) => {
    const identity = await requireIdentity(ctx);
    const id = ctx.db.normalizeId('landlords', landlord_id);
    const landlord = id && (await ctx.db.get(id));
    if (!id || !landlord || landlord.is_deleted) throw new ConvexError('Landlord not found');
    return insertReview(ctx, identity, id, input);
  },
});

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const reviewId = ctx.db.normalizeId('reviews', id);
    if (!reviewId) return null;
    const review = await ctx.db.get(reviewId);
    if (!review) return null;
    const identity = await ctx.auth.getUserIdentity();
    // Deleted reviews are only visible to their author and admins.
    if (review.is_deleted && !isAdminIdentity(identity) && identity?.subject !== review.user_id) return null;
    return publicReview(review, identity);
  },
});

export const listByLandlord = query({
  args: { landlordId: v.string(), includeDeleted: v.optional(v.boolean()) },
  handler: async (ctx, { landlordId, includeDeleted }) => {
    const id = ctx.db.normalizeId('landlords', landlordId);
    if (!id) return [];
    const identity = await ctx.auth.getUserIdentity();
    const showDeleted = includeDeleted === true && isAdminIdentity(identity);
    const reviews = showDeleted
      ? await ctx.db.query('reviews').withIndex('by_landlord', q => q.eq('landlord_id', id)).order('desc').collect()
      : await ctx.db.query('reviews').withIndex('by_landlord', q => q.eq('landlord_id', id).eq('is_deleted', false)).order('desc').collect();
    return reviews.map(r => publicReview(r, identity));
  },
});

export const myLatestForLandlord = query({
  args: { landlordId: v.string() },
  handler: async (ctx, { landlordId }) => {
    const identity = await ctx.auth.getUserIdentity();
    const id = ctx.db.normalizeId('landlords', landlordId);
    if (!identity || !id) return null;
    const mine = await ctx.db
      .query('reviews')
      .withIndex('by_user', q => q.eq('user_id', identity.subject))
      .order('desc')
      .filter(q => q.and(q.eq(q.field('landlord_id'), id), q.eq(q.field('is_deleted'), false)))
      .first();
    return mine ? publicReview(mine, identity) : null;
  },
});

async function loadOwnedOrAdmin(ctx: MutationCtx, id: string, allowAdmin: boolean) {
  const identity = await requireIdentity(ctx);
  const reviewId = ctx.db.normalizeId('reviews', id);
  const review = reviewId && (await ctx.db.get(reviewId));
  if (!reviewId || !review) throw new ConvexError('Review not found');
  const isOwner = review.user_id === identity.subject;
  if (!isOwner && !(allowAdmin && isAdminIdentity(identity))) throw new ConvexError('Not allowed');
  return reviewId;
}

export const update = mutation({
  args: { id: v.string(), ...reviewPatch },
  handler: async (ctx, { id, ...patch }) => {
    const reviewId = await loadOwnedOrAdmin(ctx, id, false);
    checkReviewFields(patch);
    // null means "clear this field"; Convex removes a field patched to undefined.
    const cleaned = Object.fromEntries(Object.entries(patch).map(([k, val]) => [k, val === null ? undefined : val]));
    const current = (await ctx.db.get(reviewId))!;
    // A "Verified" badge vouches for the text admins checked; edits go back to the queue.
    const reverify = current.verification_status === 'verified' && Object.keys(patch).length > 0;
    await ctx.db.patch(reviewId, { ...cleaned, ...(reverify ? { verification_status: 'pending' as const } : {}), updated_at: Date.now() });
    await refreshLandlordStats(ctx, current.landlord_id);
  },
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const reviewId = await loadOwnedOrAdmin(ctx, id, true);
    await ctx.db.patch(reviewId, { is_deleted: true, updated_at: Date.now() });
    await refreshLandlordStats(ctx, (await ctx.db.get(reviewId))!.landlord_id);
  },
});
