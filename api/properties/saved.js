// GET saved properties, or POST { propertyId, saved: true|false }
import { handler } from '../_lib/http.js';
import { query, PROPERTY_FIELDS, STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, textId } from '../_lib/validate.js';

const list = handler('GET', async req => {
  const user = await requireUser(req);
  const items = await query(
    `SELECT ${PROPERTY_FIELDS}, TRUE AS saved FROM saved_properties s
     JOIN properties p ON p.id = s.property_id LEFT JOIN users u ON u.id = p.landlord_id
     WHERE s.user_id = $1 AND ${STATUS} <> 'hidden' ORDER BY s.created_at DESC`, [user.id]);
  return { items };
});

const toggle = handler('POST', async req => {
  const user = await requireUser(req);
  const input = body(req);
  const id = textId(input.propertyId, 'Property');
  if (input.saved) {
    await query(
      `INSERT INTO saved_properties (user_id, property_id, created_at)
       SELECT $1::text, p.id, now() FROM properties p WHERE p.id = $2
       AND NOT EXISTS (SELECT 1 FROM saved_properties s WHERE s.user_id = $1::text AND s.property_id = p.id)`,
      [user.id, id]);
  } else {
    await query('DELETE FROM saved_properties WHERE user_id = $1 AND property_id = $2', [user.id, id]);
  }
  return { saved: Boolean(input.saved) };
});

export default (req, res) => (req.method === 'GET' ? list : toggle)(req, res);
