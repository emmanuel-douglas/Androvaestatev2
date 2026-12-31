// Reports which services have settings and whether the database is ready. No secrets.
import { handler } from './_lib/http.js';
import { query } from './_lib/database.js';

export default handler('GET', async () => {
  const has = (...names) => names.every(n => Boolean(process.env[n]));
  const passes = async sql => { try { await query(sql); return true; } catch { return false; } };
  return {
    databaseReady: await passes('SELECT landlord_id, image_1 FROM properties LIMIT 1'),
profileColumnReady: await passes('SELECT updated_at FROM public.users LIMIT 1'),
    migrationApplied: await passes('SELECT p.landlord_name, (SELECT count(*) FROM reports) FROM properties p LIMIT 1'),
    clerkConfigured: has('CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY', 'APP_URL'),
    r2Configured: has('R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME', 'R2_PUBLIC_URL'),
    messagePhotosConfigured: has('R2_MESSAGES_BUCKET_NAME'),
    emailConfigured: has('RESEND_API_KEY', 'RESEND_FROM_EMAIL')
  };
});
