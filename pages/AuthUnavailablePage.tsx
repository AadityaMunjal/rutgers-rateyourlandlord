import React from 'react';

/** Shown on /login and /register in demo mode, where there is no Clerk app. */
const AuthUnavailablePage: React.FC = () => (
  <div className="content-page">
    <h1>Sign in</h1>
    <p>Sign-in is not available in demo mode. Add your Convex and Clerk keys to <code>.env.local</code> to enable accounts.</p>
  </div>
);

export default AuthUnavailablePage;
