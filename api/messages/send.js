// POST { conversationId | propertyId, body } as JSON, or a form with an "image" file
import { handler, ApiError } from '../_lib/http.js';
import { query, STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, textId } from '../_lib/validate.js';
import { readImage, putImage, deleteImages } from '../_lib/storage.js';
import { memberConversation } from '../_lib/conversations.js';

async function assertNotBlocked(a, b) {
  const blocked = await query(
    `SELECT 1 FROM blocked_users WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)`, [a, b]);
  if (blocked.length) throw new ApiError(403, 'Messages cannot be sent in this conversation.');
}

async function startConversation(user, propertyId) {
  const rows = await query(`SELECT p.landlord_id FROM properties p WHERE p.id = $1 AND ${STATUS} <> 'hidden'`, [propertyId]);
  if (!rows.length) throw new ApiError(404, 'Property not found.');
  const owner = rows[0].landlord_id;
  if (owner === user.id) throw new ApiError(400, 'This is your own listing.');
  await assertNotBlocked(user.id, owner);
  const existing = await query(
    'SELECT id FROM conversations WHERE property_id = $1 AND customer_id = $2 ORDER BY created_at LIMIT 1', [propertyId, user.id]);
  if (existing.length) return existing[0].id;
  const id = crypto.randomUUID();
  await query(`INSERT INTO conversations (id, property_id, customer_id, landlord_id, blocked, created_at)
               VALUES ($1,$2,$3,$4,FALSE,now())`, [id, propertyId, user.id, owner]);
  return id;
}

export default handler('POST', async req => {
  const user = await requireUser(req);
  const input = req.form ? Object.fromEntries(req.form) : body(req);
  const message = typeof input.body === 'string' ? input.body.trim() : '';
  if (message.length > 2000) throw new ApiError(400, 'Message is too long.');
  const image = input.image ? await readImage(input.image) : null;
  if (!message && !image) throw new ApiError(400, 'Write a message first.');

  const id = input.conversationId
    ? textId(input.conversationId, 'Conversation')
    : await startConversation(user, textId(input.propertyId, 'Property'));
  const member = await memberConversation(id, user.id);
  if (member.legacy_blocked) throw new ApiError(403, 'Messages cannot be sent in this conversation.');
  await assertNotBlocked(user.id, member.other_id);

  const key = image ? await putImage('MESSAGE_FILES', `private/${id}`, image) : null;
  try {
    await query(
      `INSERT INTO messages (conversation_id, sender_id, message_text, attachment_url, attachment_type, is_read, created_at)
       VALUES ($1,$2,$3,$4,$5,FALSE,now())`, [id, user.id, message, key, image?.mime ?? null]);
  } catch (error) {
    if (key) await deleteImages('MESSAGE_FILES', [key]);
    throw error;
  }
  return { conversationId: id };
});
