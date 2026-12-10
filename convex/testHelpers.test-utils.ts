import { convexTest } from 'convex-test';
import schema from './schema';
import { modules } from './test.setup';
import { siteConfig } from '../siteConfig';

export const ADMIN = { subject: 'user_admin', email: 'admin@example.com', emailVerified: true };
export const ALICE = { subject: 'user_alice', email: `alice@${siteConfig.students.emailDomains[0]}`, emailVerified: true };
export const BOB = { subject: 'user_bob', email: 'bob@gmail.com', emailVerified: true };

export function setup() {
  process.env.ADMIN_EMAILS = 'admin@example.com';
  return convexTest(schema, modules);
}

export type T = ReturnType<typeof setup>;

export async function seedLandlord(t: T, overrides: Record<string, unknown> = {}) {
  return t.run(ctx =>
    ctx.db.insert('landlords', {
      name: 'Seed Landlord',
      city: siteConfig.location.city,
      addresses: ['1 Main St'],
      status: 'approved',
      is_deleted: false,
      ...overrides,
    } as any)
  );
}

export const REVIEW_INPUT = {
  landlord_rating: 4,
  building_rating: 3,
  comment: 'Fixed the heat within a day.',
  tags: ['Communicative'],
  would_rent_again: true,
  rent_amount: 1200,
  bedrooms: 2,
  property_address: '1 Main St',
};
