// POST { propertyId | conversationId, reason }
import { handler, ApiError } from './_lib/http.js';
import { query } from './_lib/database.js';
import { requireUser } from './_lib/clerk.js';
import { body, textId, text } from './_lib/validate.js';
import { memberConversation } from './_lib/conversations.js';

export default handler('POST', async req => {
  const user = await requireUser(req);
  const input = body(req);
  const reason = text(input.reason, 'Reason', { min: 5, max: 1000 });
  let propertyId = null;
  let reportedUser = null;
  if (input.propertyId) {
    const rows = await query('SELECT id, landlord_id FROM properties WHERE id = $1', [textId(input.propertyId, 'Property')]);
    if (!rows.length) throw new ApiError(404, 'Property not found.');
    propertyId = rows[0].id;
    reportedUser = rows[0].landlord_id;
  } else {
    reportedUser = (await memberConversation(textId(input.conversationId, 'Conversation'), user.id)).other_id;
  }
  await query('INSERT INTO reports (reporter_id, property_id, reported_user_id, reason) VALUES ($1,$2,$3,$4)',
    [user.id, propertyId, reportedUser, reason]);
  return {};
});
