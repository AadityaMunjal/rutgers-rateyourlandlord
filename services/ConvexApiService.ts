import type { ConvexReactClient } from 'convex/react';
import { ConvexError } from 'convex/values';
import type { FunctionReference } from 'convex/server';
import { api } from '../convex/_generated/api';
import type { Landlord, Review } from '../types';
import type { AdminStats, IApiService, NewReview, ReviewUpdate } from './interfaces';

type Client = Pick<ConvexReactClient, 'query' | 'mutation'>;

type LandlordDoc = Omit<Landlord, 'id' | 'created_at'> & { _id: string; _creationTime: number };
type ReviewDoc = Omit<Review, 'id' | 'created_at' | 'updated_at'> & { _id: string; _creationTime: number; updated_at: number };

function toLandlord({ _id, _creationTime, ...rest }: LandlordDoc): Landlord {
  return { ...rest, id: _id, created_at: new Date(_creationTime).toISOString() };
}

function toReview({ _id, _creationTime, updated_at, ...rest }: ReviewDoc): Review {
  return {
    ...rest,
    id: _id,
    created_at: new Date(_creationTime).toISOString(),
    updated_at: new Date(updated_at).toISOString(),
  };
}

/** Convex rejects explicit `undefined` values, so drop them before sending. */
function compact<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Production deployments hide plain error text and prefix ConvexError messages with
 * request details. Surface just the message the server meant for the user.
 */
function userFacing(err: unknown): never {
  if (err instanceof ConvexError) throw new Error(typeof err.data === 'string' ? err.data : 'Something went wrong.');
  throw err;
}

/** IApiService backed by Convex. Permissions are enforced by the Convex functions, not here. */
export class ConvexApiService implements IApiService {
  private client: Client;

  constructor(client: Client) {
    const raw = client;
    this.client = {
      query: ((fn: FunctionReference<'query'>, args: unknown) => raw.query(fn, args as never).catch(userFacing)) as Client['query'],
      mutation: ((fn: FunctionReference<'mutation'>, args: unknown) => raw.mutation(fn, args as never).catch(userFacing)) as Client['mutation'],
    };
  }

  async getLandlords(): Promise<Landlord[]> {
    return (await this.client.query(api.landlords.list, {})).map(toLandlord);
  }

  async getLandlordById(id: string): Promise<Landlord | undefined> {
    const doc = await this.client.query(api.landlords.get, { id });
    return doc ? toLandlord(doc) : undefined;
  }

  async getReviewsByLandlordId(landlordId: string, includeDeleted = false): Promise<Review[]> {
    return (await this.client.query(api.reviews.listByLandlord, { landlordId, includeDeleted })).map(toReview);
  }

  async getReviewById(id: string): Promise<Review | undefined> {
    const doc = await this.client.query(api.reviews.get, { id });
    return doc ? toReview(doc) : undefined;
  }

  async getMyLatestReviewForLandlord(landlordId: string): Promise<Review | undefined> {
    const doc = await this.client.query(api.reviews.myLatestForLandlord, { landlordId });
    return doc ? toReview(doc) : undefined;
  }

  async addLandlord(
    landlordData: { name: string; addresses?: string[] },
    reviewData?: Omit<NewReview, 'landlord_id'>
  ): Promise<Landlord> {
    const id = await this.client.mutation(api.landlords.create, {
      name: landlordData.name,
      addresses: landlordData.addresses ?? [],
      ...(reviewData ? { review: compact({ ...reviewData, tags: reviewData.tags ?? [] }) } : {}),
    });
    const created = await this.getLandlordById(id);
    if (!created) throw new Error('Landlord was created but could not be loaded.');
    return created;
  }

  async addReview(reviewData: NewReview): Promise<Review> {
    const id = await this.client.mutation(api.reviews.create, compact({ ...reviewData, tags: reviewData.tags ?? [] }));
    const created = await this.getReviewById(id);
    if (!created) throw new Error('Review was created but could not be loaded.');
    return created;
  }

  async deleteLandlord(id: string): Promise<boolean> {
    await this.client.mutation(api.admin.deleteLandlord, { id });
    return true;
  }

  async updateReview(id: string, data: { [K in keyof ReviewUpdate]: ReviewUpdate[K] | null }): Promise<void> {
    await this.client.mutation(api.reviews.update, compact({ id, ...data }));
  }

  async deleteReview(id: string): Promise<boolean> {
    await this.client.mutation(api.reviews.remove, { id });
    return true;
  }

  async restoreReview(id: string): Promise<boolean> {
    await this.client.mutation(api.admin.restoreReview, { id });
    return true;
  }

  async getPendingLandlords(): Promise<Landlord[]> {
    return (await this.client.query(api.admin.pendingLandlords, {})).map(toLandlord);
  }

  async getPendingReviews(): Promise<Review[]> {
    return (await this.client.query(api.admin.pendingReviews, {})).map(toReview);
  }

  async updateLandlordStatus(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<boolean> {
    await this.client.mutation(api.admin.setLandlordStatus, { id, status });
    return true;
  }

  async updateReviewVerificationStatus(id: string, status: 'unverified' | 'pending' | 'verified'): Promise<boolean> {
    await this.client.mutation(api.admin.setReviewVerification, { id, status });
    return true;
  }

  async updateLandlordAddresses(id: string, addresses: string[]): Promise<boolean> {
    await this.client.mutation(api.landlords.updateAddresses, { id, addresses });
    return true;
  }

  async getAdminStats(): Promise<AdminStats> {
    return this.client.query(api.admin.stats, {});
  }
}
