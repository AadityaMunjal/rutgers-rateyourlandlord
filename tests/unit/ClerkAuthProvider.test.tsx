import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const clerk = { user: null as any, isLoaded: true };
const convex = { isLoading: false, isAuthenticated: false, me: undefined as any };
const useQuery = vi.fn((_fn: unknown, args: unknown) => (args === 'skip' ? undefined : convex.me));

vi.mock('@clerk/react', () => ({
  useUser: () => ({ user: clerk.user, isLoaded: clerk.isLoaded }),
  useClerk: () => ({ signOut: vi.fn() }),
}));
vi.mock('convex/react', () => ({
  useConvexAuth: () => ({ isLoading: convex.isLoading, isAuthenticated: convex.isAuthenticated }),
  useQuery: (fn: unknown, args: unknown) => useQuery(fn, args),
}));

import { ClerkAuthProvider, useAuth } from '../../context/AuthContext';

function Probe() {
  const { user, isAdmin, loading } = useAuth();
  return <div>{JSON.stringify({ user: !!user, isAdmin, loading })}</div>;
}

const renderState = () => {
  render(<ClerkAuthProvider><Probe /></ClerkAuthProvider>);
  return JSON.parse(screen.getByText(/loading/).textContent!);
};

beforeEach(() => {
  clerk.user = { id: 'user_admin', primaryEmailAddress: { emailAddress: 'admin@example.com' } };
  clerk.isLoaded = true;
  Object.assign(convex, { isLoading: false, isAuthenticated: false, me: undefined });
  useQuery.mockClear();
});

describe('ClerkAuthProvider', () => {
  it('stays loading while Convex is still receiving the Clerk token', () => {
    convex.isLoading = true;
    expect(renderState()).toMatchObject({ user: true, loading: true });
  });

  it('does not ask users.me before Convex is authenticated', () => {
    convex.isLoading = true;
    renderState();
    expect(useQuery).toHaveBeenCalledWith(expect.anything(), 'skip');
  });

  it('stays loading until users.me answers for an authenticated user', () => {
    convex.isAuthenticated = true;
    expect(renderState()).toMatchObject({ loading: true, isAdmin: false });
  });

  it('reports admin once users.me answers', () => {
    convex.isAuthenticated = true;
    convex.me = { isAdmin: true };
    expect(renderState()).toMatchObject({ loading: false, isAdmin: true });
  });

  it('is logged out and not loading with no Clerk user', () => {
    clerk.user = null;
    expect(renderState()).toMatchObject({ user: false, loading: false, isAdmin: false });
  });
});
