import { query } from './_generated/server';
import { isAdminIdentity } from './lib/access';

/** The signed-in user's role, or null when logged out. The UI's admin view relies on this. */
export const me = query({
  args: {},
  handler: async ctx => {
    const identity = await ctx.auth.getUserIdentity();
    return identity ? { isAdmin: isAdminIdentity(identity) } : null;
  },
});
