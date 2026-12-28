// GET own profile (re-synced from Clerk). ?view=dashboard adds landlord data.
import { handler } from '../_lib/http.js';
import { query, PROPERTY_FIELDS, STATUS, VIEWING_STATUS } from '../_lib/database.js';
import { requireUser, syncUser } from '../_lib/clerk.js';

export default handler('GET', async req => {
  const current = await requireUser(req);
  const user = await syncUser(current.id);
  const profile = {
    name: user.display_name || user.name, email: user.email, imageUrl: user.image_url,
    phone: user.phone || '', bio: user.bio || '', isVerified: Boolean(user.verified)
  };
  if (req.query.view !== 'dashboard') return { profile };

  const [stats] = await query(
    `SELECT count(*)::int AS listings,
            count(*) FILTER (WHERE ${STATUS} = 'active')::int AS active,
            COALESCE(sum(p.views),0)::int AS views,
            (SELECT count(*)::int FROM viewing_requests v JOIN properties x ON x.id = v.property_id
               WHERE x.landlord_id = $1 AND ${VIEWING_STATUS} = 'pending') AS pending,
            (SELECT count(*)::int FROM saved_properties s JOIN properties x ON x.id = s.property_id
               WHERE x.landlord_id = $1) AS saves
     FROM properties p WHERE p.landlord_id = $1`, [user.id]);
  const daily = await query(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(sum(v.views),0)::int AS views
     FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') d
     LEFT JOIN property_views v ON v.day = d::date
       AND v.property_id IN (SELECT id FROM properties WHERE landlord_id = $1)
     GROUP BY d ORDER BY d`, [user.id]);
  const listings = await query(
    `SELECT ${PROPERTY_FIELDS}, COALESCE(p.views,0) AS view_count FROM properties p
     LEFT JOIN users u ON u.id = p.landlord_id WHERE p.landlord_id = $1 ORDER BY p.created_at DESC NULLS LAST`, [user.id]);
  return { profile, stats, daily, listings };
});
