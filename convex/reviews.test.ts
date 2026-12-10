// @vitest-environment edge-runtime
import { describe, it, expect } from 'vitest';
import { api } from './_generated/api';
import { setup, seedLandlord, ALICE, BOB, ADMIN, REVIEW_INPUT } from './testHelpers.test-utils';

describe('reviews', () => {
  it('rejects create while logged out', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    await expect(t.mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT })).rejects.toThrow(/Not signed in/);
  });

  it('sets user_id, student badge and pending status (admin review queue) on the server', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    const review = await t.query(api.reviews.get, { id });
    expect(review).toMatchObject({ is_mine: false, created_by_student: true, verification_status: 'pending', is_deleted: false });
  });

  it('does not badge an unverified student email', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity({ ...ALICE, emailVerified: false }).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    expect((await t.query(api.reviews.get, { id }))?.created_by_student).toBe(false);
  });

  it('does not badge a non-student domain', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(BOB).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    expect((await t.query(api.reviews.get, { id }))?.created_by_student).toBe(false);
  });

  it('rejects client-supplied user_id or created_by_student', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    await expect(
      t.withIdentity(BOB).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT, user_id: 'someone', created_by_student: true } as any)
    ).rejects.toThrow();
  });

  it('rejects a rating outside 1–5', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    await expect(t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT, landlord_rating: 6 })).rejects.toThrow(/rating/i);
  });

  it('rejects an empty comment', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    await expect(t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT, comment: '   ' })).rejects.toThrow(/comment/i);
  });

  it('rejects the 6th review in 24 hours', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const alice = t.withIdentity(ALICE);
    for (let i = 0; i < 5; i++) await alice.mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    await expect(alice.mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT })).rejects.toThrow(/Daily limit/);
  });

  it('rejects a review for an unknown landlord id', async () => {
    const t = setup();
    await expect(t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: 'nope', ...REVIEW_INPUT })).rejects.toThrow(/Landlord not found/);
  });

  it("does not let another user update or remove someone's review", async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    await expect(t.withIdentity(BOB).mutation(api.reviews.update, { id, comment: 'hacked' })).rejects.toThrow(/Not allowed/);
    await expect(t.withIdentity(BOB).mutation(api.reviews.remove, { id })).rejects.toThrow(/Not allowed/);
  });

  it('lets the owner update their review and bumps updated_at', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    const before = (await t.query(api.reviews.get, { id }))!.updated_at;
    await new Promise(r => setTimeout(r, 5));
    await t.withIdentity(ALICE).mutation(api.reviews.update, { id, comment: 'Updated.' });
    const after = (await t.query(api.reviews.get, { id }))!;
    expect(after.comment).toBe('Updated.');
    expect(after.updated_at).toBeGreaterThan(before);
  });

  it('lets an admin remove any review', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    await t.withIdentity(ADMIN).mutation(api.reviews.remove, { id });
    expect((await t.withIdentity(ADMIN).query(api.reviews.get, { id }))?.is_deleted).toBe(true);
    // Logged-out visitors don't see deleted reviews at all.
    expect(await t.query(api.reviews.get, { id })).toBeNull();
  });

  it('hides deleted reviews from non-admins even with includeDeleted', async () => {
    const t = setup();
    const landlordId = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: landlordId, ...REVIEW_INPUT });
    await t.withIdentity(ALICE).mutation(api.reviews.remove, { id });
    expect(await t.withIdentity(BOB).query(api.reviews.listByLandlord, { landlordId, includeDeleted: true })).toEqual([]);
    expect(await t.withIdentity(ADMIN).query(api.reviews.listByLandlord, { landlordId, includeDeleted: true })).toHaveLength(1);
  });

  it('returns null for a garbage id', async () => {
    const t = setup();
    expect(await t.query(api.reviews.get, { id: 'abc' })).toBeNull();
  });

  it("myLatestForLandlord returns only the caller's newest review", async () => {
    const t = setup();
    const landlordId = await seedLandlord(t);
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: landlordId, ...REVIEW_INPUT, comment: 'first' });
    await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: landlordId, ...REVIEW_INPUT, comment: 'second' });
    await t.withIdentity(BOB).mutation(api.reviews.create, { landlord_id: landlordId, ...REVIEW_INPUT, comment: 'bob' });
    expect((await t.withIdentity(ALICE).query(api.reviews.myLatestForLandlord, { landlordId }))?.comment).toBe('second');
    expect(await t.query(api.reviews.myLatestForLandlord, { landlordId })).toBeNull();
  });

  it('never exposes user_id to readers; marks the caller\'s own reviews with is_mine', async () => {
    const t = setup();
    const landlordId = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id: landlordId, ...REVIEW_INPUT });
    const asGuest = await t.query(api.reviews.listByLandlord, { landlordId });
    expect(asGuest[0]).not.toHaveProperty('user_id');
    expect(asGuest[0].is_mine).toBe(false);
    expect((await t.withIdentity(ALICE).query(api.reviews.listByLandlord, { landlordId }))[0].is_mine).toBe(true);
    const single = await t.withIdentity(BOB).query(api.reviews.get, { id });
    expect(single).not.toHaveProperty('user_id');
    expect(single?.is_mine).toBe(false);
    expect((await t.withIdentity(ALICE).query(api.reviews.myLatestForLandlord, { landlordId }))?.is_mine).toBe(true);
  });

  it('throws ConvexError so the message survives in production', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    await expect(t.mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT })).rejects.toHaveProperty('data', 'Not signed in');
  });

  it('accepts email_verified sent as the string "true"', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity({ ...ALICE, emailVerified: 'true' as any }).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    expect((await t.withIdentity(ALICE).query(api.reviews.get, { id }))?.created_by_student).toBe(true);
  });

  it('sends a verified review back to pending when its content is edited', async () => {
    const t = setup();
    const landlord_id = await seedLandlord(t);
    const id = await t.withIdentity(ALICE).mutation(api.reviews.create, { landlord_id, ...REVIEW_INPUT });
    await t.withIdentity(ADMIN).mutation(api.admin.setReviewVerification, { id, status: 'verified' });
    await t.withIdentity(ALICE).mutation(api.reviews.update, { id, comment: 'Changed my mind.' });
    expect((await t.withIdentity(ALICE).query(api.reviews.get, { id }))?.verification_status).toBe('pending');
  });
});

