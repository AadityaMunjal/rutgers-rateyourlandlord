import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider, useAuth } from '@clerk/react';
import { ConvexReactClient } from 'convex/react';
import { ConvexProviderWithClerk } from 'convex/react-clerk';
import App from './App';
import { ConvexApiService } from './services/ConvexApiService';
import { MockApiService } from './services/MockApiService';

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element to mount to');

// Both keys are needed for real data and sign-in; otherwise run the fake-data demo.
const convex = convexUrl && clerkKey ? new ConvexReactClient(convexUrl) : null;
const demoApi = new MockApiService();

function Root() {
  if (!convex || !clerkKey) return <App api={demoApi} authMode="demo" />;
  return (
    <ClerkProvider publishableKey={clerkKey}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <App api={new ConvexApiService(convex)} authMode="clerk" />
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
