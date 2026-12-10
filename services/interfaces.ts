import type { Landlord, Review } from '../types';

export type ReviewUpdate = Partial<
  Omit<Review, 'id' | 'landlord_id' | 'is_deleted' | 'created_at' | 'updated_at' | 'is_mine' | 'created_by_student' | 'verification_status'>
>;

/** What a reviewer submits. The server sets the author, created_by_student and verification_status. */
export type NewReview = Omit<
  Review,
  'id' | 'is_deleted' | 'created_at' | 'updated_at' | 'is_mine' | 'created_by_student' | 'verification_status'
>;

export type AdminStats = { landlordCount: number; reviewCount: number; addressCount: number; userCount: number };

export interface IApiService {
  getLandlords(): Promise<Landlord[]>;
  getLandlordById(id: string): Promise<Landlord | undefined>;
  getReviewsByLandlordId(landlordId: string, includeDeleted?: boolean): Promise<Review[]>;
  getReviewById(reviewId: string): Promise<Review | undefined>;
  getMyLatestReviewForLandlord(landlordId: string): Promise<Review | undefined>;
  addLandlord(
    landlordData: { name: string; addresses?: string[] },
    reviewData?: Omit<NewReview, 'landlord_id'>
  ): Promise<Landlord>;
  addReview(reviewData: NewReview): Promise<Review>;
  deleteLandlord(landlordId: string): Promise<boolean>;
  updateReview(reviewId: string, data: { [K in keyof ReviewUpdate]: ReviewUpdate[K] | null }): Promise<void>;
  deleteReview(reviewId: string): Promise<boolean>;
  restoreReview(reviewId: string): Promise<boolean>;
  getPendingLandlords(): Promise<Landlord[]>;
  getPendingReviews(): Promise<Review[]>;
  updateLandlordStatus(landlordId: string, status: 'pending' | 'approved' | 'rejected'): Promise<boolean>;
  updateReviewVerificationStatus(
    reviewId: string,
    verificationStatus: 'unverified' | 'pending' | 'verified'
  ): Promise<boolean>;
  updateLandlordAddresses(landlordId: string, addresses: string[]): Promise<boolean>;
  getAdminStats(): Promise<AdminStats>;
}
