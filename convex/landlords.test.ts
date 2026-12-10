// @vitest-environment edge-runtime
import { describe, it, expect } from 'vitest';
import { api } from './_generated/api';
import { setup, seedLandlord, ALICE, ADMIN, REVIEW_INPUT } from './testHelpers.test-utils';
import { siteConfig } from '../siteConfig';

describe('landlords', () => {
  it('rejects create while logged out', async () => {
    const t = setup();
    await expect(t.mutation(api.landlords.create, { name: 'New LLC', addresses: [] })).rejects.toThrow(/Not signed in/);
  });

  it('creates a pending landlord in the configured city', async () => {
    const t = setup();
    const id = await t.withIdentity(ALICE).mutation(api.landlords.create, { name: 'New LLC', addresses: ['2 Main St'] });
    expect(await t.query(api.landlords.get, { id })).toMatchObject({ name: 'New LLC', city: siteConfig.location.city, status: 'pending', is_deleted: false, addresses: ['2 Main St'] });
  });

  it('creates the optional first review with server-side fields', async () => {
    const t = setup();
    const id = await t.withIdentity(ALICE).mutation(api.landlords.create, { name: 'New LLC', addresses: [], review: REVIEW_INPUT });
    const reviews = await t.withIdentity(ALICE).query(api.reviews.listByLandlord, { landlordId: id });
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ is_mine: true, created_by_student: true });
  });

  it('rejects the 4th landlord in 24 hours', async () => {
    const t = setup();
    const alice = t.withIdentity(ALICE);
    for (let i = 0; i < 3; i++) await alice.mutation(api.landlords.create, { name: `LLC ${i}`, addresses: [] });
    await expect(alice.mutation(api.landlords.create, { name: 'LLC 4', addresses: [] })).rejects.toThrow(/Daily limit/);
  });

  it('get returns null for deleted landlords and garbage ids', async () => {
    const t = setup();
    const deleted = await seedLandlord(t, { is_deleted: true });
    expect(await t.query(api.landlords.get, { id: deleted })).toBeNull();
    expect(await t.query(api.landlords.get, { id: '123' })).toBeNull();
  });

  it('list returns non-deleted landlords sorted by name', async () => {
    const t = setup();
    await seedLandlord(t, { name: 'Zeta' });
    await seedLandlord(t, { name: 'Alpha' });
    await seedLandlord(t, { name: 'Gone', is_deleted: true });
    expect((await t.query(api.landlords.list, {})).map(l => l.name)).toEqual(['Alpha', 'Zeta']);
  });

  it('only admins can update addresses', async () => {
    const t = setup();
    const id = await seedLandlord(t);
    await expect(t.withIdentity(ALICE).mutation(api.landlords.updateAddresses, { id, addresses: ['x'] })).rejects.toThrow(/Admins only/);
    await t.withIdentity(ADMIN).mutation(api.landlords.updateAddresses, { id, addresses: ['9 Elm St'] });
    expect((await t.query(api.landlords.get, { id }))?.addresses).toEqual(['9 Elm St']);
  });

  it('never exposes who created a landlord', async () => {
    const t = setup();
    const id = await t.withIdentity(ALICE).mutation(api.landlords.create, { name: 'New LLC', addresses: [] });
    expect(await t.query(api.landlords.get, { id })).not.toHaveProperty('created_by');
    expect((await t.query(api.landlords.list, {}))[0]).not.toHaveProperty('created_by');
  });
});

