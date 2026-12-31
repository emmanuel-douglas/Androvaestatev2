// Reports which services have settings and whether the database is ready. No secrets.
import { handler } from './_lib/http.js';
import { query } from './_lib/database.js';

export default handler('GET', async () => {
  const has = (...names) => names.every(n => Boolean(process.env[n]));
  const passes = async sql => { try { await query(sql); return true; } catch { return false; } };
  return {
    databaseReady: await passes('SELECT landlord_id, image_1 FROM properties LIMIT 1'),
    migrationApplied: await passes('SELECT p.landlord_name, (SELECT count(*) FROM reports) FROM properties p LIMIT 1'),
    clerkConfigured: has('CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY', 'APP_URL'),
    storageConfigured: has('NEON_STORAGE_ENDPOINT', 'NEON_STORAGE_REGION', 'NEON_STORAGE_ACCESS_KEY_ID',
      'NEON_STORAGE_SECRET_ACCESS_KEY', 'NEON_PHOTOS_BUCKET'),
    messagePhotosConfigured: has('NEON_MESSAGES_BUCKET'),
    emailConfigured: has('RESEND_API_KEY', 'RESEND_FROM_EMAIL')
  };
});
