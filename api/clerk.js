// Server-side Clerk verification. The user id always comes from the token.
import { createClerkClient, verifyToken } from '@clerk/backend';
import { ApiError } from './http.js';
import { query } from './database.js';

async function userIdFrom(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) return null;
  const { CLERK_SECRET_KEY: secretKey, CLERK_JWT_KEY: jwtKey, APP_URL } = process.env;
  if (!secretKey || !APP_URL) throw new ApiError(503, 'Sign-in is not configured yet.');
  try {
    // APP_URL may list several allowed site addresses, separated by commas
    const authorizedParties = APP_URL.split(',').map(a => a.trim().replace(/\/$/, ''));
    const out = await verifyToken(token, { secretKey, jwtKey: jwtKey || undefined, authorizedParties });
    if (out?.errors) return null;
    return (out?.data ?? out)?.sub || null;
  } catch {
    return null;
  }
}

async function fetchClerkProfile(id) {
  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  const user = await clerk.users.getUser(id);
  const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress || null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || 'Androva member';
  return { name, email, imageUrl: user.imageUrl || null };
}

// Copies the Clerk account into Neon without overwriting a stored name
export async function syncUser(id) {
  const profile = await fetchClerkProfile(id);
  const update = () => query(
    `UPDATE users SET name = COALESCE(NULLIF(name,''), $2), email = $3, image_url = $4 WHERE id = $1 RETURNING *`,
    [id, profile.name, profile.email, profile.imageUrl]);
  const existing = await update();
  if (existing.length) return existing[0];
  try {
    const rows = await query(
      `INSERT INTO users (id, name, email, image_url, verified, created_at) VALUES ($1,$2,$3,$4,FALSE,now()) RETURNING *`,
      [id, profile.name, profile.email, profile.imageUrl]);
    return rows[0];
  } catch (error) {
    const again = await update(); // another request created it first
    if (again.length) return again[0];
    throw error;
  }
}

export async function requireUser(req) {
  const id = await userIdFrom(req);
  if (!id) throw new ApiError(401, 'Please sign in to continue.');
  const rows = await query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] || syncUser(id);
}

// For public pages: returns { id } when signed in, otherwise null
export async function optionalUser(req) {
  const id = await userIdFrom(req);
  return id ? { id } : null;
}
