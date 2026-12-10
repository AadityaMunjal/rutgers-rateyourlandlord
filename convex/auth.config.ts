// Convex trusts session tokens issued by your Clerk app.
// Set CLERK_JWT_ISSUER_DOMAIN in the Convex dashboard (Settings → Environment Variables).
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: 'convex',
    },
  ],
};
