import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithRoutes } from '../utils/renderWithProviders';
import {
  createMockApiService,
  LOGGED_IN,
  TEST_LANDLORD,
  TEST_REVIEW,
  TEST_USER,
} from '../utils/createMockServices';
import { getCommentField, getSubmitReviewButton } from '../utils/queryHelpers';


beforeEach(() => {
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
});

describe('Flow 4: Submit Review (Logged In)', () => {
  it('base: logged-in user; fill comment; submit → api.addReview called; success alert shown', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getLandlordById: vi.fn().mockResolvedValue(TEST_LANDLORD),
      addReview: vi.fn().mockResolvedValue(TEST_REVIEW),
    });
    const auth = LOGGED_IN;

    const { default: AddReviewPage } = await import('../../pages/AddReviewPage');

    renderWithRoutes(
      [{ path: '/landlord/:id/add-review', element: <AddReviewPage /> }],
      { api, auth, initialRoute: '/landlord/1/add-review' }
    );

    // Wait for landlord name to appear (page loaded)
    await screen.findByText('Test Landlord');


    // Fill in the comment
    const commentBox = getCommentField();
    await user.type(commentBox, 'This is a great landlord who fixed things quickly.');
    // Rent and address are required fields on the current form.
    await user.type(document.getElementById('rentAmount')!, '1200');
    await user.type(document.getElementById('propertyAddress')!, '123 Test St');

    // Submit
    await user.click(getSubmitReviewButton());

    await waitFor(() => {
      expect(api.addReview).toHaveBeenCalled();
    });

    expect(window.alert).toHaveBeenCalledWith('Review submitted successfully!');
  });

  it('edge: do not fill comment; click Submit Review → alert("Please add a comment..."); api.addReview NOT called', async () => {
    const user = userEvent.setup();
    const api = createMockApiService({
      getLandlordById: vi.fn().mockResolvedValue(TEST_LANDLORD),
      addReview: vi.fn().mockResolvedValue(TEST_REVIEW),
    });
    const auth = LOGGED_IN;

    const { default: AddReviewPage } = await import('../../pages/AddReviewPage');

    renderWithRoutes(
      [{ path: '/landlord/:id/add-review', element: <AddReviewPage /> }],
      { api, auth, initialRoute: '/landlord/1/add-review' }
    );

    // Wait for landlord name to appear
    await screen.findByText('Test Landlord');


    // Submit the form directly to bypass native HTML5 required-field validation,
    // so the JS validation inside handleSubmit can run and show the alert.
    const submitButton = getSubmitReviewButton();
    fireEvent.submit(submitButton.closest('form')!);

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalledWith('Please add a comment to your review.');
    });

    expect(api.addReview).not.toHaveBeenCalled();
  });
});
