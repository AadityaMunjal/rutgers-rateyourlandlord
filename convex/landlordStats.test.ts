// @vitest-environment edge-runtime
import { describe, it, expect } from 'vitest';
import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { setup, seedLandlord, ALICE, BOB, ADMIN, REVIEW_INPUT, type T } from './testHelpers.test-utils';

const cardOf = async (t: T, id: string) => (await t.query(api.landlords.list, {})).find(l => l._id === id)?.stats;
const stored = (t: T, id: Id<'landlords'>) => t.run(async ctx => (await ctx.db.get(id))?.stats);

/** Rewrites a landlord as it was saved before card numbers were stored. */
const forgetStats = (t: T, id: Id<'landlords'>) =>
  t.run(async ctx => {
    const { _id, _creationTime, stats: _stats, ...rest } = (await ctx.db.get(id))!;
    await ctx.db.replace(id, rest);
  });

describe('landlord card numbers', () => {
  it('are empty for a landlord with no reviews', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    expect(await cardOf(t, id)).toEqual({ review_count: 0, avg_landlord_rating: null, avg_building_rating: null, would_rent_again_pct: null });
  });

  it('update when reviews are added', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 4, building_rating: 3, would_rent_again: true });
    await t.withIdentity(BOB).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 2, building_rating: 1, would_rent_again: false });

    const expected = { review_count: 2, avg_landlord_rating: 3, avg_building_rating: 2, would_rent_again_pct: 50 };
    expect(await stored(t, id)).toEqual(expected);
    expect(await cardOf(t, id)).toEqual(expected);
  });

  it('include the first review sent with a new landlord', async () => {
    const t = setup();
    const id = await t.withIdentity(ALICE).mutation(api.landlords.create, { name: 'New LLC', addresses: [], review: REVIEW_INPUT });
    expect(await stored(t, id)).toMatchObject({ review_count: 1, avg_landlord_rating: REVIEW_INPUT.landlord_rating });
  });

  it('update when the author edits a rating', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    const reviewId = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 4 });
    await t.withIdentity(ALICE).mutation(api.reviews.update, { id: reviewId, landlord_rating: 1, would_rent_again: false });
    expect(await stored(t, id)).toMatchObject({ review_count: 1, avg_landlord_rating: 1, would_rent_again_pct: 0 });
  });

  it('drop a deleted review and bring it back when an admin restores it', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 4 });
    const bad = await t.withIdentity(BOB).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 1 });

    await t.withIdentity(ADMIN).mutation(api.reviews.remove, { id: bad });
    expect(await stored(t, id)).toMatchObject({ review_count: 1, avg_landlord_rating: 4 });

    await t.withIdentity(ADMIN).mutation(api.admin.restoreReview, { id: bad });
    expect(await stored(t, id)).toMatchObject({ review_count: 2, avg_landlord_rating: 2.5 });
  });

  it('are worked out on the fly for landlords saved before they were stored', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: id, ...REVIEW_INPUT, landlord_rating: 4 });
    await forgetStats(t, id);

    expect(await t.run(async ctx => 'stats' in (await ctx.db.get(id))!)).toBe(false);
    expect(await cardOf(t, id)).toMatchObject({ review_count: 1, avg_landlord_rating: 4 });
    expect((await t.query(api.landlords.get, { id }))?.stats).toMatchObject({ review_count: 1 });
  });

  it('backfill stores them for every landlord', async () => {
    const t = setup();
    const a = await seedLandlord(t, { name: 'A' });
    const b = await seedLandlord(t, { name: 'B' });
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: a, ...REVIEW_INPUT, landlord_rating: 5 });
    await forgetStats(t, a);
    await forgetStats(t, b);

    expect(await t.mutation(internal.landlords.backfillStats, {})).toEqual({ updated: 2 });
    expect(await stored(t, a)).toMatchObject({ review_count: 1, avg_landlord_rating: 5 });
    expect(await stored(t, b)).toMatchObject({ review_count: 0 });
  });
});
