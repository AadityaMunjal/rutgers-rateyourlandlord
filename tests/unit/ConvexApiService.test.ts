import { describe, it, expect, vi } from 'vitest';
import { ConvexError } from 'convex/values';
import { api } from '../../convex/_generated/api';
import { ConvexApiService } from '../../services/ConvexApiService';

const landlordDoc = { _id: 'k1', _creationTime: Date.UTC(2026, 0, 2), name: 'A LLC', city: 'Your City', addresses: [], status: 'approved', is_deleted: false };
const reviewDoc = {
  _id: 'r1', _creationTime: Date.UTC(2026, 0, 3), updated_at: Date.UTC(2026, 0, 4), landlord_id: 'k1', is_mine: false,
  landlord_rating: 4, building_rating: 3, comment: 'ok', tags: [], would_rent_again: true,
  verification_status: 'unverified', created_by_student: false, is_deleted: false,
};

function fakeClient() {
  return { query: vi.fn(), mutation: vi.fn() };
}

describe('ConvexApiService', () => {
  it('maps a landlord document to the app shape', async () => {
    const client = fakeClient();
    client.query.mockResolvedValue(landlordDoc);
    const service = new ConvexApiService(client as any);
    const landlord = await service.getLandlordById('k1');
    expect(client.query).toHaveBeenCalledWith(api.landlords.get, { id: 'k1' });
    expect(landlord).toEqual({ id: 'k1', name: 'A LLC', city: 'Your City', addresses: [], status: 'approved', is_deleted: false, created_at: '2026-01-02T00:00:00.000Z' });
  });

  it('returns undefined when the server returns null', async () => {
    const client = fakeClient();
    client.query.mockResolvedValue(null);
    expect(await new ConvexApiService(client as any).getLandlordById('nope')).toBeUndefined();
  });

  it('creates a review and returns the stored, mapped review', async () => {
    const client = fakeClient();
    client.mutation.mockResolvedValue('r1');
    client.query.mockResolvedValue(reviewDoc);
    const input = { landlord_id: 'k1', landlord_rating: 4, building_rating: 3, comment: 'ok', tags: [], would_rent_again: true };
    const review = await new ConvexApiService(client as any).addReview(input);
    expect(client.mutation).toHaveBeenCalledWith(api.reviews.create, input);
    expect(client.query).toHaveBeenCalledWith(api.reviews.get, { id: 'r1' });
    expect(review).toMatchObject({ id: 'r1', landlord_id: 'k1', created_at: '2026-01-03T00:00:00.000Z', updated_at: '2026-01-04T00:00:00.000Z' });
    expect(review).not.toHaveProperty('_id');
  });

  it('drops undefined optional fields before calling Convex', async () => {
    const client = fakeClient();
    client.mutation.mockResolvedValue('r1');
    client.query.mockResolvedValue(reviewDoc);
    await new ConvexApiService(client as any).addReview({ landlord_id: 'k1', landlord_rating: 4, building_rating: 3, comment: 'ok', tags: [], would_rent_again: true, bedrooms: undefined });
    expect(client.mutation.mock.calls[0][1]).not.toHaveProperty('bedrooms');
  });

  it('asks the admin stats query', async () => {
    const client = fakeClient();
    client.query.mockResolvedValue({ landlordCount: 1, reviewCount: 2, addressCount: 3, userCount: 4 });
    expect(await new ConvexApiService(client as any).getAdminStats()).toEqual({ landlordCount: 1, reviewCount: 2, addressCount: 3, userCount: 4 });
    expect(client.query).toHaveBeenCalledWith(api.admin.stats, {});
  });

  it('turns a server ConvexError into an Error with the plain message', async () => {
    const client = fakeClient();
    const serverError = new ConvexError('Daily limit reached. Please try again tomorrow.');
    // What the browser actually receives from a production deployment.
    serverError.message = '[CONVEX M(reviews:create)] [Request ID: abc] Server Error\nUncaught ConvexError: Daily limit reached. Please try again tomorrow.';
    client.mutation.mockRejectedValue(serverError);
    const input = { landlord_id: 'k1', landlord_rating: 4, building_rating: 3, comment: 'ok', tags: [], would_rent_again: true };
    await expect(new ConvexApiService(client as any).addReview(input)).rejects.toThrow(/^Daily limit reached\. Please try again tomorrow\.$/);
  });
});

