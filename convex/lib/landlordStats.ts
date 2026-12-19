import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { computeLandlordStats, type LandlordStats } from '../../utils/landlordStats';

function visibleReviews(ctx: QueryCtx, landlordId: Id<'landlords'>) {
  return ctx.db
    .query('reviews')
    .withIndex('by_landlord', q => q.eq('landlord_id', landlordId).eq('is_deleted', false))
    .collect();
}

/**
 * Recalculates a landlord's card numbers from its reviews. Call it after any change
 * that adds, edits, hides or restores a review.
 */
export async function refreshLandlordStats(ctx: MutationCtx, landlordId: Id<'landlords'>): Promise<void> {
  const landlord = await ctx.db.get(landlordId);
  if (!landlord) return;
  await ctx.db.patch(landlordId, { stats: computeLandlordStats(await visibleReviews(ctx, landlordId)) });
}

/**
 * The stored numbers, or, for a landlord saved before they were stored, numbers worked
 * out now. Either way the reader still makes a single request.
 */
export async function statsFor(ctx: QueryCtx, landlord: Doc<'landlords'>): Promise<LandlordStats> {
  return landlord.stats ?? computeLandlordStats(await visibleReviews(ctx, landlord._id));
}
