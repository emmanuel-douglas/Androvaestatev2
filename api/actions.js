// POST { conversationId, action: 'clear' | 'block' | 'unblock' }
import { handler } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, textId, oneOf } from '../_lib/validate.js';
import { memberConversation } from '../_lib/conversations.js';

export default handler('POST', async req => {
  const user = await requireUser(req);
  const input = body(req);
  const id = textId(input.conversationId, 'Conversation');
  const action = oneOf(input.action, ['clear', 'block', 'unblock'], 'action');
  const member = await memberConversation(id, user.id);

  if (action === 'clear') {
    // Hides earlier messages for this user only; nothing is deleted
    const column = member.is_customer ? 'customer_cleared_at' : 'landlord_cleared_at'; // fixed choices only
    await query(`UPDATE conversations SET ${column} = now() WHERE id = $1`, [id]);
  } else if (action === 'block') {
    await query('INSERT INTO blocked_users (blocker_id, blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [user.id, member.other_id]);
  } else {
    await query('DELETE FROM blocked_users WHERE blocker_id = $1 AND blocked_id = $2', [user.id, member.other_id]);
  }
  return { action };
});
