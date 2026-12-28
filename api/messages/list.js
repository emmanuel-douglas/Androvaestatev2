// GET latest 100 messages in a conversation the user belongs to. ?conversationId=
import { handler } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { textId } from '../_lib/validate.js';
import { memberConversation, clearedAt } from '../_lib/conversations.js';

export default handler('GET', async req => {
  const user = await requireUser(req);
  const id = textId(req.query.conversationId, 'Conversation');
  const member = await memberConversation(id, user.id);
  const [details] = await query(
    `SELECT COALESCE(o.display_name, o.name, 'Androva member') AS other_name, o.image_url AS other_image,
            p.id AS property_id, p.title AS property_title,
            EXISTS(SELECT 1 FROM blocked_users b WHERE b.blocker_id = $2 AND b.blocked_id = $3) AS blocked
     FROM conversations c
     LEFT JOIN users o ON o.id = $3
     LEFT JOIN properties p ON p.id = c.property_id
     WHERE c.id = $1`, [id, user.id, member.other_id]);

  const messages = await query(
    `SELECT * FROM (
       SELECT m.id::text AS id, m.message_text AS body, m.created_at, (m.sender_id = $2) AS mine,
              CASE WHEN m.attachment_url LIKE 'private/%' THEN m.id::text END AS attachment_id,
              CASE WHEN m.attachment_url LIKE 'https://%' THEN m.attachment_url END AS attachment_url
       FROM messages m JOIN conversations c ON c.id = m.conversation_id
       WHERE m.conversation_id = $1 AND m.created_at > ${clearedAt('$2')}
       ORDER BY m.created_at DESC, m.id DESC LIMIT 100
     ) latest ORDER BY created_at`, [id, user.id]);
  await query('UPDATE messages SET is_read = TRUE WHERE conversation_id = $1 AND sender_id <> $2 AND is_read IS NOT TRUE', [id, user.id]);
  return { conversation: details, messages };
});
