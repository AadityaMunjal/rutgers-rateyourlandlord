import React, { createContext, useContext, useMemo } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { useConvexAuth, useQuery } from 'convex/react';
import { api } from '../convex/_generated/api';
import type { User } from '../types';

export interface AuthState {
  user: User | null;
  /** Comes from the server (Convex users.me). The UI uses it only to show admin controls. */
  isAdmin: boolean;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const LOGGED_OUT: AuthState = { user: null, isAdmin: false, loading: false, logout: async () => {} };

/** Fixed auth state: logged out in demo mode, or whatever a test supplies. */
export const StaticAuthProvider: React.FC<{ value?: Partial<AuthState>; children: React.ReactNode }> = ({ value, children }) => {
  const state = useMemo(() => ({ ...LOGGED_OUT, ...value }), [value]);
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};

/** Real auth: Clerk for sign-in, Convex for the admin role. Needs ClerkProvider + ConvexProviderWithClerk above it. */
export const ClerkAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoaded } = useUser();
  const clerk = useClerk();
  // Clerk can report a signed-in user before Convex has received the token.
  // Wait for Convex, or users.me would answer "not signed in" and admins would be bounced.
  const { isLoading: convexAuthLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, user && isAuthenticated ? {} : 'skip');

  const state = useMemo<AuthState>(
    () => ({
      user: user ? { id: user.id, email: user.primaryEmailAddress?.emailAddress ?? '' } : null,
      isAdmin: me?.isAdmin ?? false,
      loading: !isLoaded || (!!user && (convexAuthLoading || (isAuthenticated && me === undefined))),
      logout: () => clerk.signOut(),
    }),
    [user, isLoaded, convexAuthLoading, isAuthenticated, me, clerk]
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthState => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth must be used within an auth provider');
  return context;
};
