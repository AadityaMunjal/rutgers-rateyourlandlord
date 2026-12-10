import React from 'react';
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithRoutes } from '../utils/renderWithProviders';
import { createMockApiService, TEST_LANDLORD } from '../utils/createMockServices';
import RequireAuth from '../../components/RequireAuth';
import AddReviewPage from '../../pages/AddReviewPage';
import AddLandlordPage from '../../pages/AddLandlordPage';

const routes = [
  { path: '/login/*', element: <div>Login screen</div> },
  { path: '/landlord/:id/add-review', element: <RequireAuth><AddReviewPage /></RequireAuth> },
  { path: '/add-landlord', element: <RequireAuth><AddLandlordPage /></RequireAuth> },
];

describe('Flow 5: Logged-out visitors must sign in to post', () => {
  it('redirects /landlord/:id/add-review to /login', async () => {
    const api = createMockApiService({ getLandlordById: async () => TEST_LANDLORD });
    renderWithRoutes(routes, { api, initialRoute: '/landlord/1/add-review' });
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(api.addReview).not.toHaveBeenCalled();
  });

  it('redirects /add-landlord to /login', async () => {
    renderWithRoutes(routes, { initialRoute: '/add-landlord' });
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
  });
});
