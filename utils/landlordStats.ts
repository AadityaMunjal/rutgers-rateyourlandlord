/**
 * The summary numbers shown on each landlord card. The server keeps them on the
 * landlord record (convex/lib/landlordStats.ts), so the homepage never has to
 * download every review to show a grade.
 */
export interface LandlordStats {
  review_count: number;
  /** null when there are no reviews yet */
  avg_landlord_rating: number | null;
  avg_building_rating: number | null;
  /** 0–100 */
  would_rent_again_pct: number | null;
}

type RatedReview = { landlord_rating: number; building_rating: number; would_rent_again: boolean };

/** Expects only reviews the public can see (not deleted). */
export function computeLandlordStats(reviews: RatedReview[]): LandlordStats {
  const n = reviews.length;
  if (n === 0) {
    return { review_count: 0, avg_landlord_rating: null, avg_building_rating: null, would_rent_again_pct: null };
  }
  const sum = (pick: (r: RatedReview) => number) => reviews.reduce((total, r) => total + (Number(pick(r)) || 0), 0);
  return {
    review_count: n,
    avg_landlord_rating: sum(r => r.landlord_rating) / n,
    avg_building_rating: sum(r => r.building_rating) / n,
    would_rent_again_pct: (reviews.filter(r => r.would_rent_again).length / n) * 100,
  };
}
