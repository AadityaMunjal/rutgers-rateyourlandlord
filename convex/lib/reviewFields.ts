import { ConvexError, v } from 'convex/values';

/** Fields a reviewer writes. user_id, created_by_student and status are set by the server. */
export const reviewInput = {
  landlord_rating: v.number(),
  building_rating: v.number(),
  bedrooms: v.optional(v.number()),
  comment: v.string(),
  tags: v.array(v.string()),
  rent_amount: v.optional(v.number()),
  property_address: v.optional(v.string()),
  would_rent_again: v.boolean(),
};

/** Fields an owner may change. null clears an optional field. */
export const reviewPatch = {
  landlord_rating: v.optional(v.number()),
  building_rating: v.optional(v.number()),
  bedrooms: v.optional(v.union(v.number(), v.null())),
  comment: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
  rent_amount: v.optional(v.union(v.number(), v.null())),
  property_address: v.optional(v.union(v.string(), v.null())),
  would_rent_again: v.optional(v.boolean()),
};

type Checkable = {
  landlord_rating?: number;
  building_rating?: number;
  bedrooms?: number | null;
  rent_amount?: number | null;
  comment?: string;
};

export function checkReviewFields(r: Checkable): void {
  for (const key of ['landlord_rating', 'building_rating'] as const) {
    const value = r[key];
    if (value !== undefined && !(Number.isInteger(value) && value >= 1 && value <= 5)) {
      throw new ConvexError(`${key} must be a whole-number rating from 1 to 5`);
    }
  }
  if (r.bedrooms != null && !(Number.isInteger(r.bedrooms) && r.bedrooms >= 0)) {
    throw new ConvexError('bedrooms must be a whole number of 0 or more');
  }
  if (r.rent_amount != null && !(r.rent_amount >= 0)) throw new ConvexError('rent_amount must be 0 or more');
  if (r.comment !== undefined && r.comment.trim() === '') throw new ConvexError('Please add a comment to your review.');
}
