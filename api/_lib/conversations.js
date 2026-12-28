// Membership rules for the existing conversations table (customer_id / landlord_id).
import { ApiError } from './http.js';
import { query } from './database.js';

// SQL for "when did this user last clear the conversation"; p is the user-id parameter
export const clearedAt = p => `COALESCE(CASE WHEN c.customer_id = ${p} THEN c.customer_cleared_at ELSE c.landlord_cleared_at END, 'epoch'::timestamptz)`;

export async function memberConversation(id, userId) {
  const rows = await query(
    `SELECT c.id, c.property_id, COALESCE(c.blocked, FALSE) AS legacy_blocked, (c.customer_id = $2) AS is_customer,
            CASE WHEN c.customer_id = $2 THEN c.landlord_id ELSE c.customer_id END AS other_id
     FROM conversations c WHERE c.id = $1 AND (c.customer_id = $2 OR c.landlord_id = $2)`, [id, userId]);
  if (!rows.length) throw new ApiError(404, 'Conversation not found.');
  return rows[0];
}
