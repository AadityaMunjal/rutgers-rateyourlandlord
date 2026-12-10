import type { UserIdentity } from 'convex/server';
import type { Doc } from '../_generated/dataModel';

/**
 * What readers may see. Reviews are anonymous: the author's id never leaves the
 * server, so nobody can link one person's reviews together. `is_mine` tells the
 * signed-in viewer which reviews they can edit.
 */
export function publicReview(doc: Doc<'reviews'>, viewer: UserIdentity | null) {
  const { user_id, ...rest } = doc;
  return { ...rest, is_mine: !!viewer && viewer.subject === user_id };
}

/** Landlords never reveal which account added them. */
export function publicLandlord(doc: Doc<'landlords'>) {
  const { created_by: _createdBy, ...rest } = doc;
  return rest;
}
