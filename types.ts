import type { LandlordStats } from './utils/landlordStats';

export interface Review {
  id: string;
  landlord_id: string;
  /** True when the signed-in viewer wrote this review. Authors are never revealed. */
  is_mine?: boolean;
  landlord_rating: number;
  building_rating: number;
  comment: string;
  would_rent_again: boolean;
  rent_amount?: number;
  bedrooms?: number;
  property_address?: string;
  verification_status: 'unverified' | 'pending' | 'verified';
  created_by_student: boolean; // Set by the server for verified emails on a configured student domain
  tags?: string[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface Landlord {
  id: string;
  name: string;
  addresses?: string[];
  city: string;
  status?: 'pending' | 'approved' | 'rejected';
  is_deleted: boolean;
  created_at?: string;
  /** Card numbers from the server; missing only for landlords the server has not sent them for. */
  stats?: LandlordStats;
}

export interface User {
  id: string;
  email: string;
}
