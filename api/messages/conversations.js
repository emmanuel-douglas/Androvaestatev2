// GET the signed-in user's conversations. ?q= searches names and property titles.
import { handler } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { clearedAt } from '../_lib/conversations.js';

export default handler('GET', async req => {
  const user = await requireUser(req);
  const search = `%${String(req.query.q || '').slice(0, 60).replace(/[\\%_]/g, '\\$&')}%`;
  const items = await query(
    `SELECT c.id, COALESCE(o.display_name, o.name, 'Androva member') AS other_name, o.image_url AS other_image,
            p.title AS property_title, m.message_text AS last_body, m.created_at AS last_at,
            (SELECT count(*)::int FROM messages x WHERE x.conversation_id = c.id AND x.sender_id <> $1
               AND x.is_read IS NOT TRUE AND x.created_at > ${clearedAt('$1')}) AS unread
     FROM conversations c
     LEFT JOIN users o ON o.id = CASE WHEN c.customer_id = $1 THEN c.landlord_id ELSE c.customer_id END
     LEFT JOIN properties p ON p.id = c.property_id
     JOIN LATERAL (SELECT message_text, created_at FROM messages
                   WHERE conversation_id = c.id AND created_at > ${clearedAt('$1')}
                   ORDER BY created_at DESC, id DESC LIMIT 1) m ON TRUE
     WHERE (c.customer_id = $1 OR c.landlord_id = $1)
       AND (COALESCE(o.display_name, o.name, '') ILIKE $2 OR COALESCE(p.title,'') ILIKE $2)
     ORDER BY m.created_at DESC LIMIT 100`,
    [user.id, search]);
  return { items };
});
