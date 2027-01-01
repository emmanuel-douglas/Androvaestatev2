// GET a private message photo, only for conversation members. ?id=
import { handler, ApiError } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { numberId } from '../_lib/validate.js';
import { getMessageFile } from '../_lib/storage.js';
import { clearedAt } from '../_lib/conversations.js';

export default handler('GET', async (req, res) => {
  const user = await requireUser(req);
  const rows = await query(
    `SELECT m.attachment_url, m.attachment_type FROM messages m JOIN conversations c ON c.id = m.conversation_id
     WHERE m.id = $1::bigint AND (c.customer_id = $2 OR c.landlord_id = $2)
       AND m.attachment_url LIKE 'private/%' AND m.created_at > ${clearedAt('$2')}`,
    [numberId(req.query.id, 'Photo'), user.id]);
  if (!rows.length) throw new ApiError(404, 'Photo not found.');
  const file = await getMessageFile(rows[0].attachment_url);
  res.setHeader('Content-Type', rows[0].attachment_type);
  res.status(200).end(file);
});
