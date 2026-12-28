// Public browser configuration only. Never add secrets here.
import { handler } from './_lib/http.js';
export default handler('GET', async () => ({ clerkPublishableKey: process.env.CLERK_PUBLISHABLE_KEY || '' }));
