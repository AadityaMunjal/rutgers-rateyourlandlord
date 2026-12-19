import type { AdminStats, IApiService, NewReview, ReviewUpdate } from './interfaces';
import { computeLandlordStats } from '../utils/landlordStats';
import type { Landlord, Review } from '../types';
import { siteConfig } from '../siteConfig';

// Clearly fake landlord data (city comes from site.config.json) for demo/development mode
const MOCK_LANDLORDS: Landlord[] = [
  {
    id: 'demo-1',
    name: 'Demo: John Peterson',
    addresses: ['123 Main St', '125 Main St'],
    city: siteConfig.location.city,
    status: 'approved',
    is_deleted: false,
    created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: 'demo-2',
    name: 'Demo: Margaret Sullivan',
    addresses: ['456 Craig St'],
    city: siteConfig.location.city,
    status: 'approved',
    is_deleted: false,
    created_at: '2024-02-03T14:30:00Z',
  },
  {
    id: 'demo-3',
    name: 'Demo: Campus Properties LLC',
    addresses: ['789 Atwood St', '791 Atwood St', '793 Atwood St'],
    city: siteConfig.location.city,
    status: 'approved',
    is_deleted: false,
    created_at: '2024-03-20T09:15:00Z',
  },
  {
    id: 'demo-4',
    name: 'Demo: Robert Kaminski',
    addresses: ['22 Semple St'],
    city: siteConfig.location.city,
    status: 'approved',
    is_deleted: false,
    created_at: '2024-04-10T11:45:00Z',
  },
  {
    id: 'demo-5',
    name: 'Demo: Shadyside Rentals Inc.',
    addresses: ['310 S Aiken Ave', '312 S Aiken Ave'],
    city: siteConfig.location.city,
    status: 'approved',
    is_deleted: false,
    created_at: '2024-05-01T08:00:00Z',
  },
];

const MOCK_REVIEWS: Record<string, Review[]> = {
  'demo-1': [
    {
      id: 'demo-r101',
      landlord_id: 'demo-1',
      is_mine: false,
      landlord_rating: 4,
      building_rating: 4,
      comment:
        '[DEMO REVIEW] John was generally a great landlord. Very responsive to maintenance requests and always professional. The apartment was well-maintained and he respected our privacy.',
      would_rent_again: true,
      rent_amount: 1200,
      property_address: '123 Main St, Apt 2B',
      verification_status: 'verified',
      created_by_student: true,
      tags: ['Communicative', 'Timely Maintenance', 'Pet Friendly'],
      is_deleted: false,
      created_at: '2024-06-01T12:00:00Z',
      updated_at: '2024-06-01T12:00:00Z',
    },
    {
      id: 'demo-r102',
      landlord_id: 'demo-1',
      is_mine: false,
      landlord_rating: 3,
      building_rating: 2,
      comment:
        '[DEMO REVIEW] Decent landlord overall. Took a while to fix a leaky faucet (about 2 weeks), but was always polite. Returned security deposit on time.',
      would_rent_again: false,
      rent_amount: 1150,
      property_address: '125 Main St, Apt 1A',
      verification_status: 'unverified',
      created_by_student: false,
      tags: ['Slow Communication', 'Communicative'],
      is_deleted: false,
      created_at: '2024-07-15T09:30:00Z',
      updated_at: '2024-07-15T09:30:00Z',
    },
  ],
  'demo-2': [
    {
      id: 'demo-r201',
      landlord_id: 'demo-2',
      is_mine: false,
      landlord_rating: 5,
      building_rating: 5,
      comment:
        '[DEMO REVIEW] Margaret is an amazing landlord! She fixed every issue within 24 hours, was always respectful, and even left a welcome gift when we moved in.',
      would_rent_again: true,
      rent_amount: 950,
      property_address: '456 Craig St, Apt 3',
      verification_status: 'verified',
      created_by_student: true,
      is_deleted: false,
      created_at: '2024-08-20T15:00:00Z',
      updated_at: '2024-08-20T15:00:00Z',
    },
    {
      id: 'demo-r202',
      landlord_id: 'demo-2',
      is_mine: false,
      landlord_rating: 5,
      building_rating: 5,
      comment:
        '[DEMO REVIEW] One of the best renting experiences I have had. The apartment was clean, repairs were done quickly, and Margaret was always fair.',
      would_rent_again: true,
      rent_amount: 1000,
      property_address: '456 Craig St, Apt 4',
      verification_status: 'verified',
      created_by_student: true,
      is_deleted: false,
      created_at: '2024-09-05T10:00:00Z',
      updated_at: '2024-09-05T10:00:00Z',
    },
  ],
  'demo-3': [
    {
      id: 'demo-r301',
      landlord_id: 'demo-3',
      is_mine: false,
      landlord_rating: 2,
      building_rating: 2,
      comment:
        '[DEMO REVIEW] Very hard to get in touch with. Maintenance requests often went unanswered for weeks. The property management company was unresponsive.',
      would_rent_again: false,
      rent_amount: 1400,
      property_address: '789 Atwood St, Unit 5',
      verification_status: 'unverified',
      created_by_student: false,
      is_deleted: false,
      created_at: '2024-05-10T08:00:00Z',
      updated_at: '2024-05-10T08:00:00Z',
    },
    {
      id: 'demo-r302',
      landlord_id: 'demo-3',
      is_mine: false,
      landlord_rating: 3,
      building_rating: 3,
      comment:
        '[DEMO REVIEW] Average experience. Communication could be better but they do fix things eventually. Great location for students.',
      would_rent_again: false,
      rent_amount: 1350,
      property_address: '791 Atwood St, Unit 2',
      verification_status: 'unverified',
      created_by_student: true,
      is_deleted: false,
      created_at: '2024-06-22T14:00:00Z',
      updated_at: '2024-06-22T14:00:00Z',
    },
  ],
  'demo-4': [
    {
      id: 'demo-r401',
      landlord_id: 'demo-4',
      is_mine: false,
      landlord_rating: 4,
      building_rating: 4,
      comment:
        '[DEMO REVIEW] Robert is a hands-off landlord which I appreciated. He respected our privacy and fixed things promptly.',
      would_rent_again: true,
      rent_amount: 850,
      property_address: '22 Semple St, Apt 1',
      verification_status: 'verified',
      created_by_student: true,
      is_deleted: false,
      created_at: '2024-10-01T11:00:00Z',
      updated_at: '2024-10-01T11:00:00Z',
    },
  ],
  'demo-5': [
    {
      id: 'demo-r501',
      landlord_id: 'demo-5',
      is_mine: false,
      landlord_rating: 3,
      building_rating: 3,
      comment:
        '[DEMO REVIEW] Pretty standard property management experience. Nothing exceptional but nothing terrible either. They keep common areas clean.',
      would_rent_again: true,
      rent_amount: 1600,
      property_address: '310 S Aiken Ave, Apt 2A',
      verification_status: 'unverified',
      created_by_student: false,
      is_deleted: false,
      created_at: '2024-11-15T16:30:00Z',
      updated_at: '2024-11-15T16:30:00Z',
    },
  ],
};

let nextId = 1000;

const allReviews = () => Object.values(MOCK_REVIEWS).flat();

/** Same card numbers the real server sends with each landlord. */
const withStats = (landlord: Landlord): Landlord => ({
  ...landlord,
  stats: computeLandlordStats((MOCK_REVIEWS[landlord.id] ?? []).filter(r => !r.is_deleted)),
});

/** In-memory demo data. Nothing is saved; sign-in isn't available in demo mode. */
export class MockApiService implements IApiService {
  async getLandlords(): Promise<Landlord[]> {
    return MOCK_LANDLORDS.filter(landlord => !landlord.is_deleted).map(withStats);
  }

  async getLandlordById(id: string): Promise<Landlord | undefined> {
    const landlord = MOCK_LANDLORDS.find(l => l.id === id && !l.is_deleted);
    return landlord && withStats(landlord);
  }

  async deleteLandlord(landlordId: string): Promise<boolean> {
    const landlord = MOCK_LANDLORDS.find(l => l.id === landlordId && !l.is_deleted);
    if (!landlord) throw new Error('Landlord not found.');
    landlord.is_deleted = true;
    return true;
  }

  async getReviewsByLandlordId(landlordId: string, includeDeleted = false): Promise<Review[]> {
    const reviews = MOCK_REVIEWS[landlordId] ?? [];
    return includeDeleted ? [...reviews] : reviews.filter(review => !review.is_deleted);
  }

  async getReviewById(reviewId: string): Promise<Review | undefined> {
    const found = allReviews().find(r => r.id === reviewId);
    return found ? { ...found } : undefined;
  }

  async getMyLatestReviewForLandlord(_landlordId: string): Promise<Review | undefined> {
    return undefined;
  }

  async addLandlord(landlordData: { name: string; addresses?: string[] }): Promise<Landlord> {
    return {
      ...landlordData,
      id: `demo-${++nextId}`,
      city: siteConfig.location.city,
      status: 'pending',
      is_deleted: false,
      created_at: new Date().toISOString(),
    };
  }

  async addReview(reviewData: NewReview): Promise<Review> {
    return {
      ...reviewData,
      id: `demo-r${++nextId}`,
      is_mine: false,
      created_by_student: false,
      verification_status: 'pending',
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  async updateReview(_reviewId: string, _data: { [K in keyof ReviewUpdate]: ReviewUpdate[K] | null }): Promise<void> {}

  async deleteReview(reviewId: string): Promise<boolean> {
    const review = allReviews().find(r => r.id === reviewId);
    if (!review) throw new Error('Review not found.');
    review.is_deleted = true;
    return true;
  }

  async restoreReview(reviewId: string): Promise<boolean> {
    const review = allReviews().find(r => r.id === reviewId);
    if (!review) throw new Error('Review not found.');
    review.is_deleted = false;
    return true;
  }

  async getPendingLandlords(): Promise<Landlord[]> {
    return [];
  }

  async getPendingReviews(): Promise<Review[]> {
    return [];
  }

  async updateLandlordStatus(_landlordId: string, _status: 'pending' | 'approved' | 'rejected'): Promise<boolean> {
    return true;
  }

  async updateReviewVerificationStatus(
    _reviewId: string,
    _verificationStatus: 'unverified' | 'pending' | 'verified'
  ): Promise<boolean> {
    return true;
  }

  async updateLandlordAddresses(_landlordId: string, _addresses: string[]): Promise<boolean> {
    return true;
  }

  async getAdminStats(): Promise<AdminStats> {
    const live = allReviews().filter(r => !r.is_deleted);
    return {
      landlordCount: MOCK_LANDLORDS.filter(l => !l.is_deleted && l.status === 'approved').length,
      reviewCount: live.length,
      addressCount: new Set(live.map(r => r.property_address?.trim().toLowerCase()).filter(Boolean)).size,
      userCount: 0, // demo data has no real authors
    };
  }
}
