import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { assertRateLimit, requireAdmin, requireIdentity } from './lib/access';
import { reviewInput } from './lib/reviewFields';
import { insertReview } from './reviews';
import { publicLandlord } from './lib/publicShape';
import { siteConfig } from '../siteConfig';

export const list = query({
  args: {},
  handler: async ctx => {
    const all = await ctx.db.query('landlords').filter(q => q.eq(q.field('is_deleted'), false)).collect();
    return all.sort((a, b) => a.name.localeCompare(b.name)).map(publicLandlord);
  },
});

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const landlordId = ctx.db.normalizeId('landlords', id);
    const landlord = landlordId && (await ctx.db.get(landlordId));
    return landlord && !landlord.is_deleted ? publicLandlord(landlord) : null;
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    addresses: v.array(v.string()),
    review: v.optional(v.object(reviewInput)),
  },
  handler: async (ctx, { name, addresses, review }) => {
    const identity = await requireIdentity(ctx);
    if (name.trim() === '') throw new ConvexError('Please enter the landlord’s name.');
    await assertRateLimit(ctx, 'landlords', identity.subject, siteConfig.limits.landlordsPerDay);
    const id = await ctx.db.insert('landlords', {
      name: name.trim(),
      city: siteConfig.location.city,
      addresses: addresses.map(a => a.trim()).filter(Boolean),
      status: 'pending',
      is_deleted: false,
      created_by: identity.subject,
    });
    if (review) await insertReview(ctx, identity, id, review);
    return id;
  },
});

export const updateAddresses = mutation({
  args: { id: v.string(), addresses: v.array(v.string()) },
  handler: async (ctx, { id, addresses }) => {
    await requireAdmin(ctx);
    const landlordId = ctx.db.normalizeId('landlords', id);
    if (!landlordId || !(await ctx.db.get(landlordId))) throw new ConvexError('Landlord not found');
    await ctx.db.patch(landlordId, { addresses });
  },
});
