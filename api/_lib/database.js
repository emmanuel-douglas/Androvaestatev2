// Neon PostgreSQL. Always pass values as parameters ($1, $2 ...).
import { neon } from '@neondatabase/serverless';
import { ApiError } from './http.js';

export function db() {
  if (!process.env.DATABASE_URL) throw new ApiError(503, 'The database is not configured yet.');
  return neon(process.env.DATABASE_URL);
}
export const query = (sql, params = []) => db().query(sql, params);

// Runs several statements together: all succeed or none do
export function transaction(statements) {
  const sql = db();
  return sql.transaction(statements.map(([text, params]) => sql.query(text, params)));
}

// Existing records may use other words ("Houses", "For Rent", "available").
// These read them correctly without changing what is stored.
export const CATEGORY = `CASE WHEN lower(p.category) LIKE 'house%' THEN 'house' WHEN lower(p.category) LIKE 'apartment%' THEN 'apartment'
  WHEN lower(p.category) LIKE 'land%' THEN 'land' WHEN lower(p.category) LIKE 'shop%' THEN 'shop' ELSE lower(p.category) END`;
export const DEAL = `CASE WHEN lower(p.listing_type) LIKE '%rent%' THEN 'rent'
  WHEN lower(p.listing_type) LIKE '%sale%' OR lower(p.listing_type) LIKE '%sell%' THEN 'sale' ELSE lower(p.listing_type) END`;
export const STATUS = `CASE WHEN lower(COALESCE(p.status,'active')) IN ('active','available','published','approved') THEN 'active' ELSE lower(p.status) END`;
export const VIEWING_STATUS = `CASE lower(COALESCE(v.status,'pending')) WHEN 'approved' THEN 'confirmed' WHEN 'accepted' THEN 'confirmed'
  WHEN 'rejected' THEN 'declined' WHEN 'canceled' THEN 'cancelled' ELSE lower(COALESCE(v.status,'pending')) END`;

// Property columns in the names the frontend expects. Join: users u ON u.id = p.landlord_id
export const PROPERTY_FIELDS = `
  p.id, p.title, ${CATEGORY} AS category, ${DEAL} AS listing_type, p.price, p.currency,
  COALESCE(NULLIF(p.location,''), p.district, '') AS location, ${STATUS} AS status,
  COALESCE(p.featured, FALSE) AS is_featured, p.created_at, COALESCE(u.verified, FALSE) AS is_verified,
  to_json(array_remove(ARRAY[NULLIF(p.image_1,''), NULLIF(p.image_2,'')], NULL)) AS images`;
