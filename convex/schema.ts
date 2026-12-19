import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const landlordStatus = v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected'));
export const verificationStatus = v.union(v.literal('unverified'), v.literal('pending'), v.literal('verified'));

export default defineSchema({
  landlords: defineTable({
    name: v.string(),
    city: v.string(),
    addresses: v.array(v.string()),
    status: landlordStatus,
    is_deleted: v.boolean(),
    created_by: v.optional(v.string()),
    // Card numbers kept up to date by convex/lib/landlordStats.ts. Missing on landlords
    // saved before they existed, until `npx convex run landlords:backfillStats` runs.
    stats: v.optional(
      v.object({
        review_count: v.number(),
        avg_landlord_rating: v.union(v.number(), v.null()),
        avg_building_rating: v.union(v.number(), v.null()),
        would_rent_again_pct: v.union(v.number(), v.null()),
      })
    ),
  })
    .index('by_status', ['status', 'is_deleted'])
    .index('by_creator', ['created_by']),

  reviews: defineTable({
    landlord_id: v.id('landlords'),
    user_id: v.string(),
    landlord_rating: v.number(),
    building_rating: v.number(),
    bedrooms: v.optional(v.number()),
    comment: v.string(),
    tags: v.array(v.string()),
    rent_amount: v.optional(v.number()),
    property_address: v.optional(v.string()),
    would_rent_again: v.boolean(),
    verification_status: verificationStatus,
    created_by_student: v.boolean(),
    is_deleted: v.boolean(),
    updated_at: v.number(),
  })
    .index('by_landlord', ['landlord_id', 'is_deleted'])
    .index('by_user', ['user_id'])
    .index('by_verification', ['verification_status', 'is_deleted']),
});
