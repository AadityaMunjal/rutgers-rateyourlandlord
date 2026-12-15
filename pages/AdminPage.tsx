import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Landlord, Review } from '../types';
import type { AdminStats } from '../services/interfaces';
import { useApiService } from '../context/ServicesContext';
import { useData } from '../context/DataContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { gradeColors, toLetterGrade } from '../utils/grading';
import { studentBadgeLabel } from '../siteConfig';

type QueueItem =
  | { key: string; kind: 'landlord'; landlord: Landlord; firstReview?: Review; submitted: string }
  | { key: string; kind: 'review'; review: Review; landlordName?: string; submitted: string };

type Filter = 'all' | 'landlord' | 'review';

type Toast = { message: string; undo?: () => Promise<void>; error?: boolean };

const TOAST_MS = 8000;

/** "just now", "12m", "5h", "3d", then a date. */
function waitingFor(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '';
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  return new Date(iso).toLocaleDateString();
}

function submittedOn(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Ignore shortcuts while someone is typing. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

const Grade: React.FC<{ label: string; rating: number }> = ({ label, rating }) => (
  <div className="mod-grade">
    {Number.isFinite(rating) ? (
      <span className="mod-grade__box" style={gradeColors(toLetterGrade(rating))}>{rating.toFixed(1)}</span>
    ) : (
      <span className="mod-grade__box">–</span>
    )}
    <span className="mod-grade__label">{label}</span>
  </div>
);

/** The review as the public will see it, laid out for reading. */
const ReviewBody: React.FC<{ review: Review }> = ({ review }) => (
  <div className="mod-review">
    <div className="mod-review__grades">
      <Grade label="Landlord" rating={review.landlord_rating} />
      <Grade label="Building" rating={review.building_rating} />
    </div>
    <div className="mod-review__text">
      <p className="mod-review__comment">{review.comment}</p>
      {review.tags && review.tags.length > 0 && (
        <p className="mod-review__tags">{review.tags.map(t => `#${t.toLowerCase()}`).join(' ')}</p>
      )}
      <dl className="mod-facts">
        {review.property_address && (<><dt>Address</dt><dd>{review.property_address}</dd></>)}
        {review.rent_amount != null && (<><dt>Rent</dt><dd>${review.rent_amount.toFixed(0)}/mo</dd></>)}
        {review.bedrooms != null && (<><dt>Bedrooms</dt><dd>{review.bedrooms}</dd></>)}
        <dt>Would rent again</dt><dd>{review.would_rent_again ? 'Yes' : 'No'}</dd>
        <dt>Author</dt><dd>{review.created_by_student ? studentBadgeLabel : 'Not a verified student'}</dd>
      </dl>
    </div>
  </div>
);

const AdminPage: React.FC = () => {
  const api = useApiService();
  const { landlords, deleteReview, restoreReview, refreshLandlords } = useData();
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [pendingLandlords, setPendingLandlords] = useState<Landlord[]>([]);
  const [pendingReviews, setPendingReviews] = useState<Review[]>([]);
  const [firstReviews, setFirstReviews] = useState<Record<string, Review>>({});
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !isAdmin) navigate('/');
  }, [isAdmin, authLoading, navigate]);

  const load = useCallback(async () => {
    const [fetchedLandlords, reviews] = await Promise.all([api.getPendingLandlords(), api.getPendingReviews()]);
    // A new landlord's first review waits with the landlord; it joins the queue once the landlord is approved.
    const lists = await Promise.all(fetchedLandlords.map(l => api.getReviewsByLandlordId(l.id)));
    const map: Record<string, Review> = {};
    fetchedLandlords.forEach((l, i) => { if (lists[i][0]) map[l.id] = lists[i][0]; });
    setPendingLandlords(fetchedLandlords);
    setPendingReviews(reviews);
    setFirstReviews(map);
    api.getAdminStats().then(setStats).catch(() => {});
  }, [api]);

  useEffect(() => {
    if (!isAdmin) return;
    load()
      .catch(error => setToast({ message: `Couldn't load the queue: ${errorText(error)}`, error: true }))
      .finally(() => setLoading(false));
  }, [isAdmin, load]);

  const queue = useMemo<QueueItem[]>(() => {
    const pendingIds = new Set(pendingLandlords.map(l => l.id));
    const items: QueueItem[] = [
      ...pendingLandlords.map(l => ({
        key: `landlord:${l.id}`, kind: 'landlord' as const, landlord: l, firstReview: firstReviews[l.id], submitted: l.created_at ?? '',
      })),
      ...pendingReviews
        .filter(r => !pendingIds.has(r.landlord_id))
        .map(r => ({
          key: `review:${r.id}`, kind: 'review' as const, review: r,
          landlordName: landlords.find(l => l.id === r.landlord_id)?.name, submitted: r.created_at,
        })),
    ];
    // Oldest first: whoever has waited longest gets an answer first.
    return items.sort((a, b) => new Date(a.submitted).getTime() - new Date(b.submitted).getTime());
  }, [pendingLandlords, pendingReviews, firstReviews, landlords]);

  const visible = useMemo(() => (filter === 'all' ? queue : queue.filter(i => i.kind === filter)), [queue, filter]);
  const selected = visible.find(i => i.key === selectedKey) ?? visible[0] ?? null;
  const counts = { all: queue.length, landlord: queue.filter(i => i.kind === 'landlord').length, review: queue.filter(i => i.kind === 'review').length };

  const showToast = (t: Toast | null) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    if (t) toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  };
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const select = (key: string | null) => {
    setSelectedKey(key);
    detailRef.current?.scrollTo?.({ top: 0 });
  };

  const move = (step: number) => {
    if (!visible.length) return;
    const i = selected ? visible.indexOf(selected) : -1;
    select(visible[Math.min(visible.length - 1, Math.max(0, i + step))].key);
  };

  const nameOf = (item: QueueItem) => (item.kind === 'landlord' ? item.landlord.name : `the review of ${item.landlordName ?? 'this landlord'}`);

  /** Runs a decision, moves to the next item, and offers an undo. */
  const decide = async (item: QueueItem, approve: boolean) => {
    if (busy) return;
    setBusy(true);
    const i = visible.indexOf(item);
    const next = visible[i + 1] ?? visible[i - 1] ?? null;
    try {
      let undo: () => Promise<void>;
      if (item.kind === 'landlord') {
        await api.updateLandlordStatus(item.landlord.id, approve ? 'approved' : 'rejected');
        undo = async () => { await api.updateLandlordStatus(item.landlord.id, 'pending'); };
        if (approve) refreshLandlords();
      } else if (approve) {
        await api.updateReviewVerificationStatus(item.review.id, 'verified');
        undo = async () => { await api.updateReviewVerificationStatus(item.review.id, 'pending'); };
      } else {
        await deleteReview(item.review.id, item.review.landlord_id);
        undo = async () => { await restoreReview(item.review.id, item.review.landlord_id); };
      }
      select(next?.key ?? null);
      const verb = approve ? 'Approved' : 'Rejected';
      showToast({
        message: `${verb} ${nameOf(item)}.`,
        undo: async () => {
          await undo();
          if (item.kind === 'landlord') refreshLandlords();
          await load();
          select(item.key);
          showToast({ message: `Moved ${nameOf(item)} back to the queue.` });
        },
      });
      await load();
    } catch (error) {
      showToast({ message: `Couldn't ${approve ? 'approve' : 'reject'} ${nameOf(item)}: ${errorText(error)}`, error: true });
    } finally {
      setBusy(false);
    }
  };

  const runUndo = async () => {
    if (!toast?.undo || busy) return;
    setBusy(true);
    try { await toast.undo(); }
    catch (error) { showToast({ message: `Couldn't undo: ${errorText(error)}`, error: true }); }
    finally { setBusy(false); }
  };

  // Keyboard triage: J/K or arrows to move, A approve, R reject, Z undo.
  const keys = useRef({ move, decide, runUndo, selected });
  keys.current = { move, decide, runUndo, selected };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = keys.current;
      const key = e.key.toLowerCase();
      // Arrow keys only steer the queue while it has focus, so they still scroll the page elsewhere.
      const inQueue = e.target instanceof HTMLElement && !!e.target.closest('.mod-queue');
      if (key === 'j' || (inQueue && key === 'arrowdown')) { e.preventDefault(); k.move(1); }
      else if (key === 'k' || (inQueue && key === 'arrowup')) { e.preventDefault(); k.move(-1); }
      else if (key === 'a' && k.selected) k.decide(k.selected, true);
      else if (key === 'r' && k.selected) k.decide(k.selected, false);
      else if (key === 'z') k.runUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (authLoading || !isAdmin) return null;

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'landlord', label: 'Landlords' },
    { id: 'review', label: 'Reviews' },
  ];

  const totals = [
    { label: 'landlords', value: stats?.landlordCount },
    { label: 'reviews', value: stats?.reviewCount },
    { label: 'addresses', value: stats?.addressCount },
    { label: 'users', value: stats?.userCount === -1 ? undefined : stats?.userCount },
  ];

  return (
    <div className="mod">
      <header className="mod-bar">
        <div>
          <h1 className="mod-bar__title">Moderation</h1>
          <p className="mod-bar__status">
            {loading ? 'Loading the queue…' : counts.all === 0 ? 'All caught up' : `${counts.all} waiting for a decision`}
          </p>
        </div>
        <dl className="mod-totals" aria-label="Site totals">
          {totals.map(t => (
            <div key={t.label} className="mod-totals__item">
              <dt>{t.label}</dt>
              <dd>{t.value == null ? '–' : t.value.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="mod-desk">
        <aside className="mod-queue" aria-label="Queue">
          <div className="mod-filter" role="group" aria-label="Show">
            {filters.map(f => (
              <button
                key={f.id}
                type="button"
                className="mod-filter__btn"
                aria-pressed={filter === f.id}
                onClick={() => { setFilter(f.id); setSelectedKey(null); }}
              >
                {f.label} <span className="mod-filter__count">{counts[f.id]}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <LoadingSpinner />
          ) : visible.length === 0 ? (
            <p className="mod-queue__empty">
              {filter === 'landlord' ? 'No landlords waiting.' : filter === 'review' ? 'No reviews waiting.' : 'Nothing waiting.'}
            </p>
          ) : (
            <ul className="mod-list">
              {visible.map(item => {
                const title = item.kind === 'landlord' ? item.landlord.name : item.landlordName ?? 'Review';
                const line = item.kind === 'landlord'
                  ? item.landlord.addresses?.[0] ?? item.landlord.city
                  : item.review.comment;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      className="mod-row"
                      aria-current={selected?.key === item.key ? 'true' : undefined}
                      onClick={() => select(item.key)}
                    >
                      <span className="mod-row__top">
                        <span className={`mod-kind mod-kind--${item.kind}`}>{item.kind === 'landlord' ? 'New landlord' : 'Review'}</span>
                        <span className="mod-row__age" title={submittedOn(item.submitted)}>{waitingFor(item.submitted)}</span>
                      </span>
                      <span className="mod-row__title">{title}</span>
                      <span className="mod-row__line">{line}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mod-keys" aria-hidden="true">
            <kbd>J</kbd><kbd>K</kbd> move <kbd>A</kbd> approve <kbd>R</kbd> reject <kbd>Z</kbd> undo
          </p>
        </aside>

        <section className="mod-detail" aria-label="Selected item" ref={detailRef}>
          {loading ? null : !selected ? (
            <div className="mod-detail__empty">
              <h2>{counts.all === 0 ? 'Nothing to review' : 'Pick something from the queue'}</h2>
              <p>
                {counts.all === 0
                  ? 'New landlords and reviews show up here as people submit them.'
                  : 'Select an item on the left to read it and decide.'}
              </p>
            </div>
          ) : (
            <>
              <article className="mod-doc" key={selected.key}>
                {selected.kind === 'landlord' ? (
                  <>
                    <p className="mod-doc__kind">New landlord, submitted {submittedOn(selected.submitted)}</p>
                    <h2 className="mod-doc__title">{selected.landlord.name}</h2>
                    <p className="mod-doc__sub">{selected.landlord.city}</p>
                    {selected.landlord.addresses && selected.landlord.addresses.length > 0 && (
                      <ul className="mod-addresses">
                        {selected.landlord.addresses.map(a => <li key={a}>{a}</li>)}
                      </ul>
                    )}
                    {selected.firstReview ? (
                      <div className="mod-doc__attached">
                        <h3>Their first review</h3>
                        <p className="mod-doc__note">This review joins the queue once you approve the landlord.</p>
                        <ReviewBody review={selected.firstReview} />
                      </div>
                    ) : (
                      <p className="mod-doc__note">Submitted without a review.</p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="mod-doc__kind">Review, submitted {submittedOn(selected.submitted)}</p>
                    <h2 className="mod-doc__title">
                      {selected.landlordName ? (
                        <Link to={`/landlord/${selected.review.landlord_id}`} target="_blank" rel="noreferrer">{selected.landlordName}</Link>
                      ) : 'Unknown landlord'}
                    </h2>
                    <ReviewBody review={selected.review} />
                  </>
                )}
              </article>
            </>
          )}

          {!loading && (selected || toast) && (
            <div className="mod-actions">
              {toast && (
                <div className={`mod-toast${toast.error ? ' mod-toast--error' : ''}`} role={toast.error ? 'alert' : 'status'}>
                  <span>{toast.message}</span>
                  {toast.undo && (
                    <button type="button" className="mod-toast__undo" onClick={runUndo} disabled={busy}>Undo</button>
                  )}
                  <button type="button" className="mod-toast__close" aria-label="Dismiss" onClick={() => showToast(null)}>×</button>
                </div>
              )}
              {selected && (
                <div className="mod-actions__buttons">
                  <button
                    type="button" className="mod-btn mod-btn--reject" disabled={busy}
                    aria-keyshortcuts="R" onClick={() => decide(selected, false)}
                  >
                    Reject {selected.kind === 'landlord' ? 'landlord' : 'review'} <kbd aria-hidden="true">R</kbd>
                  </button>
                  <button
                    type="button" className="mod-btn mod-btn--approve" disabled={busy}
                    aria-keyshortcuts="A" onClick={() => decide(selected, true)}
                  >
                    Approve {selected.kind === 'landlord' ? 'landlord' : 'review'} <kbd aria-hidden="true">A</kbd>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AdminPage;
