import { vi } from 'vitest';
import type { IApiService } from '../../services/interfaces';
import type { AuthState } from '../../context/AuthContext';
import type { Landlord, Review } from '../../types';

export const TEST_USER = { id: 'user-123', email: 'test@example.edu' };
export const TEST_ADMIN = { id: 'admin-456', email: 'admin@example.com' };

export const TEST_LANDLORD: Landlord = {
  id: '1',
  name: 'Test Landlord',
  addresses: ['123 Test St'],
  city: 'Your City',
  status: 'approved',
  is_deleted: false,
  created_at: '2024-01-01T00:00:00Z',
};

export const TEST_REVIEW: Review = {
  id: '10',
  landlord_id: '1',
  is_mine: true,
  landlord_rating: 4,
  building_rating: 4,
  bedrooms: 2,
  tags: [],
  comment: 'Great landlord overall.',
  would_rent_again: true,
  rent_amount: 1200,
  property_address: '123 Test St',
  verification_status: 'verified',
  created_by_student: true,
  is_deleted: false,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
};

export function createMockApiService(overrides?: Partial<IApiService>): IApiService {
  return {
    getLandlords: vi.fn().mockResolvedValue([]),
    getLandlordById: vi.fn().mockResolvedValue(undefined),
    getReviewsByLandlordId: vi.fn().mockResolvedValue([]),
    getReviewById: vi.fn().mockResolvedValue(undefined),
    getMyLatestReviewForLandlord: vi.fn().mockResolvedValue(undefined),
    addLandlord: vi.fn().mockResolvedValue({ ...TEST_LANDLORD, id: '999' }),
    addReview: vi.fn().mockResolvedValue(TEST_REVIEW),
    deleteLandlord: vi.fn().mockResolvedValue(true),
    updateReview: vi.fn().mockResolvedValue(undefined),
    deleteReview: vi.fn().mockResolvedValue(true),
    restoreReview: vi.fn().mockResolvedValue(true),
    getPendingLandlords: vi.fn().mockResolvedValue([]),
    getPendingReviews: vi.fn().mockResolvedValue([]),
    updateLandlordStatus: vi.fn().mockResolvedValue(true),
    updateReviewVerificationStatus: vi.fn().mockResolvedValue(true),
    updateLandlordAddresses: vi.fn().mockResolvedValue(true),
    getAdminStats: vi.fn().mockResolvedValue({ landlordCount: 0, reviewCount: 0, addressCount: 0, userCount: 0 }),
    ...overrides,
  };
}

export const LOGGED_IN: Partial<AuthState> = { user: TEST_USER, isAdmin: false };
export const ADMIN: Partial<AuthState> = { user: TEST_ADMIN, isAdmin: true };
