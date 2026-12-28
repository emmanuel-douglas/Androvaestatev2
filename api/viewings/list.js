// GET viewing requests made by the user, or received with ?role=owner
import { handler } from '../_lib/http.js';
import { query, VIEWING_STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';

export default handler('GET', async req => {
  const user = await requireUser(req);
  const column = req.query.role === 'owner' ? 'p.landlord_id' : 'v.user_id'; // fixed choices only
  const items = await query(
    `SELECT v.id::text AS id,
            (v.requested_date + COALESCE(v.requested_time, '00:00'::time)) AT TIME ZONE 'Africa/Blantyre' AS scheduled_for,
            v.note, ${VIEWING_STATUS} AS status, p.id AS property_id, p.title, p.location,
            COALESCE(u.display_name, u.name, 'Androva member') AS requester_name
     FROM viewing_requests v JOIN properties p ON p.id = v.property_id LEFT JOIN users u ON u.id = v.user_id
     WHERE ${column} = $1 ORDER BY v.requested_date DESC, v.requested_time DESC LIMIT 100`, [user.id]);
  return { items };
});
