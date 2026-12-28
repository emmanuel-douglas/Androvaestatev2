// PATCH ?id= { status: 'confirmed' | 'declined' }  Property owner only.
import { handler, ApiError } from '../_lib/http.js';
import { query, VIEWING_STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, numberId, oneOf } from '../_lib/validate.js';
import { sendEmail } from '../_lib/resend.js';

export default handler('PATCH', async req => {
  const user = await requireUser(req);
  const status = oneOf(body(req).status, ['confirmed', 'declined'], 'response');
  const rows = await query(
    `UPDATE viewing_requests v SET status = $3 FROM properties p
     WHERE v.id = $1::bigint AND p.id = v.property_id AND p.landlord_id = $2 AND ${VIEWING_STATUS} = 'pending'
     RETURNING p.title, (SELECT email FROM users WHERE id = v.user_id) AS email`,
    [numberId(req.query.id, 'Request'), user.id, status]);
  if (!rows.length) throw new ApiError(404, 'This request can no longer be changed.');
  const emailSent = await sendEmail({
    to: rows[0].email,
    subject: `Viewing ${status}`,
    lines: [`Your viewing request for "${rows[0].title}" was ${status}.`]
  });
  return { status, emailSent };
});
