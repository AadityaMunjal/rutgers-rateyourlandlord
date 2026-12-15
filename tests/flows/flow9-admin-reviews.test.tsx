import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithRoutes } from '../utils/renderWithProviders';
import {
  createMockApiService,
  ADMIN,
  TEST_ADMIN,
  TEST_REVIEW,
} from '../utils/createMockServices';
import type { Review } from '../../types';
import {
  getPendingReviewsTab,
  getAllApproveButtons,
  getAllRejectButtons,
} from '../utils/queryHelpers';


beforeEach(() => {
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
});

const PENDING_REVIEW: Review = {
  ...TEST_REVIEW,
  id: '20',
  verification_status: 'pending',
  comment: 'Pending review comment here.',
};

describe('Flow 9: Admin Reviews', () => {
  it('base: admin; click "Pending Reviews" tab; pending review shown; click Approve → api.updateReviewVerificationStatus(20, "verified") called', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getPendingLandlords: vi.fn().mockResolvedValue([]),
      getPendingReviews: vi.fn().mockResolvedValue([PENDING_REVIEW]),
      updateReviewVerificationStatus: vi.fn().mockResolvedValue(true),
    });
    const auth = ADMIN;

    const { default: AdminPage } = await import('../../pages/AdminPage');

    renderWithRoutes(
      [{ path: '/admin', element: <AdminPage /> }],
      { api, auth, initialRoute: '/admin' }
    );

    // Wait for admin page to render
    await screen.findByRole('heading', { name: /moderation/i });

    // Show only reviews
    await user.click(getPendingReviewsTab());

    // Pending review comment should be visible
    await screen.findAllByText(/pending review comment here/i);

    // Click Approve
    const approveButtons = getAllApproveButtons();
    await user.click(approveButtons[0]);

    // Decisions are undoable, so there is no confirm popup.
    expect(window.confirm).not.toHaveBeenCalled();

    // api.updateReviewVerificationStatus should be called with 'verified'
    await waitFor(() => {
      expect(api.updateReviewVerificationStatus).toHaveBeenCalledWith('20', 'verified');
    });
  });

  it('edge: click Reject → api.deleteReview(20) called instead of changing verification status', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getPendingLandlords: vi.fn().mockResolvedValue([]),
      getPendingReviews: vi.fn().mockResolvedValue([PENDING_REVIEW]),
      deleteReview: vi.fn().mockResolvedValue(true),
    });
    const auth = ADMIN;

    const { default: AdminPage } = await import('../../pages/AdminPage');

    renderWithRoutes(
      [{ path: '/admin', element: <AdminPage /> }],
      { api, auth, initialRoute: '/admin' }
    );

    // Wait for admin page to render
    await screen.findByRole('heading', { name: /moderation/i });

    // Show only reviews
    await user.click(getPendingReviewsTab());

    // Pending review comment should be visible
    await screen.findAllByText(/pending review comment here/i);

    // Click Reject
    const rejectButtons = getAllRejectButtons();
    await user.click(rejectButtons[0]);

    // Decisions are undoable, so there is no confirm popup.
    expect(window.confirm).not.toHaveBeenCalled();

    // Rejection should use the same soft-delete operation as the home-page delete action.
    await waitFor(() => {
      expect(api.deleteReview).toHaveBeenCalledWith('20');
    });
    expect(api.updateReviewVerificationStatus).not.toHaveBeenCalled();
  });

  it('undo after Reject restores the review and puts it back in the queue', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getPendingLandlords: vi.fn().mockResolvedValue([]),
      getPendingReviews: vi.fn().mockResolvedValue([PENDING_REVIEW]),
      deleteReview: vi.fn().mockResolvedValue(true),
      restoreReview: vi.fn().mockResolvedValue(true),
    });
    const { default: AdminPage } = await import('../../pages/AdminPage');
    renderWithRoutes([{ path: '/admin', element: <AdminPage /> }], { api, auth: ADMIN, initialRoute: '/admin' });

    await screen.findAllByText(/pending review comment here/i);
    await user.click(getAllRejectButtons()[0]);
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(api.restoreReview).toHaveBeenCalledWith('20'));
    expect(await screen.findByText(/back to the queue/i)).toBeInTheDocument();
  });

  it('keyboard: A approves the selected item', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getPendingLandlords: vi.fn().mockResolvedValue([]),
      getPendingReviews: vi.fn().mockResolvedValue([PENDING_REVIEW]),
      updateReviewVerificationStatus: vi.fn().mockResolvedValue(true),
    });
    const { default: AdminPage } = await import('../../pages/AdminPage');
    renderWithRoutes([{ path: '/admin', element: <AdminPage /> }], { api, auth: ADMIN, initialRoute: '/admin' });

    await screen.findAllByText(/pending review comment here/i);
    await user.keyboard('a');

    await waitFor(() => expect(api.updateReviewVerificationStatus).toHaveBeenCalledWith('20', 'verified'));
    expect(await screen.findByRole('status')).toHaveTextContent(/approved/i);
  });

  it('shows an empty queue plainly', async () => {
    const api = createMockApiService({
      getPendingLandlords: vi.fn().mockResolvedValue([]),
      getPendingReviews: vi.fn().mockResolvedValue([]),
    });
    const { default: AdminPage } = await import('../../pages/AdminPage');
    renderWithRoutes([{ path: '/admin', element: <AdminPage /> }], { api, auth: ADMIN, initialRoute: '/admin' });

    expect(await screen.findByRole('heading', { name: 'Nothing to review' })).toBeInTheDocument();
    expect(screen.getByText('All caught up')).toBeInTheDocument();
  });
});
