// @vitest-environment edge-runtime
import { describe, it, expect } from 'vitest';
import { api } from './_generated/api';
import { setup, seedLandlord, ALICE, BOB, ADMIN, REVIEW_INPUT, type T } from './testHelpers.test-utils';

async function seedReview(t: T, landlord_id: any, who = ALICE, overrides = {}) {
  return t.withIdentity(who).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT, ...overrides });
}

describe('admin', () => {
  it('rejects every admin function for non-admins and logged-out users', async () => {
    const t = setup();
    const landlordId = await seedLandlord(t);
    const reviewId = await seedReview(t, landlordId);
    const calls: [any, any][] = [
      [api.admin.restoreReview, { id: reviewId }],
      [api.admin.deleteLandlord, { id: landlordId }],
      [api.admin.setLandlordStatus, { id: landlordId, status: 'approved' }],
      [api.admin.setReviewVerification, { id: reviewId, status: 'verified' }],
    ];
    for (const [fn, args] of calls) {
      await expect(t.withIdentity(BOB).mutation(fn, args)).rejects.toThrow(/Admins only/);
      await expect(t.mutation(fn, args)).rejects.toThrow(/Admins only/);
    }
    for (const fn of [api.admin.pendingLandlords, api.admin.pendingReviews, api.admin.stats]) {
      await expect(t.withIdentity(BOB).query(fn, {})).rejects.toThrow(/Admins only/);
    }
  });

  it('restores a deleted review', async () => {
    const t = setup();
    const landlordId = await seedLandlord(t);
    const id = await seedReview(t, landlordId);
    await t.withIdentity(ALICE).mutation(api.reviews.remove, { id });
    expect(await t.query(api.reviews.get, { id })).toBeNull();
    await t.withIdentity(ADMIN).mutation(api.admin.restoreReview, { id });
    expect((await t.query(api.reviews.get, { id }))?.is_deleted).toBe(false);
  });

  it('matches ADMIN_EMAILS case- and space-insensitively', async () => {
    const t = setup();
    process.env.ADMIN_EMAILS = ' Admin@Example.com , x@y.z';
    expect(await t.withIdentity(ADMIN).query(api.users.me, {})).toEqual({ isAdmin: true });
    expect(await t.withIdentity(BOB).query(api.users.me, {})).toEqual({ isAdmin: false });
    expect(await t.query(api.users.me, {})).toBeNull();
  });

  it('lists pending landlords and reviews', async () => {
    const t = setup();
    const pending = await seedLandlord(t, { status: 'pending', name: 'Pending LLC' });
    await seedLandlord(t, { status: 'approved' });
    const reviewId = await seedReview(t, pending);
    await t.withIdentity(ADMIN).mutation(api.admin.setReviewVerification, { id: reviewId, status: 'pending' });
    expect((await t.withIdentity(ADMIN).query(api.admin.pendingLandlords, {})).map(l => l.name)).toEqual(['Pending LLC']);
    expect((await t.withIdentity(ADMIN).query(api.admin.pendingReviews, {})).map(r => r._id)).toEqual([reviewId]);
  });

  it('approves a landlord and soft-deletes one', async () => {
    const t = setup();
    const id = await seedLandlord(t, { status: 'pending' });
    await t.withIdentity(ADMIN).mutation(api.admin.setLandlordStatus, { id, status: 'approved' });
    expect((await t.query(api.landlords.get, { id }))?.status).toBe('approved');
    await t.withIdentity(ADMIN).mutation(api.admin.deleteLandlord, { id });
    expect(await t.query(api.landlords.get, { id })).toBeNull();
  });

  it('stats counts approved landlords, live reviews, distinct addresses and reviewers', async () => {
    const t = setup();
    const a = await seedLandlord(t);
    await seedLandlord(t, { status: 'pending' });
    await seedReview(t, a, ALICE, { property_address: '1 Main St' });
    await seedReview(t, a, BOB, { property_address: ' 1 main st ' });
    const gone = await seedReview(t, a, BOB, { property_address: '2 Oak St' });
    await t.withIdentity(ADMIN).mutation(api.reviews.remove, { id: gone });
    expect(await t.withIdentity(ADMIN).query(api.admin.stats, {})).toEqual({ landlordCount: 1, reviewCount: 2, addressCount: 1, userCount: 2 });
  });

  it('does not treat an unverified email as an admin', async () => {
    const t = setup();
    expect(await t.withIdentity({ ...ADMIN, emailVerified: false }).query(api.users.me, {})).toEqual({ isAdmin: false });
  });
});

