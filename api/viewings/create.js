// POST { propertyId, scheduledFor, note }
import { handler, ApiError } from '../_lib/http.js';
import { query, STATUS, VIEWING_STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, textId } from '../_lib/validate.js';
import { sendEmail } from '../_lib/resend.js';

export default handler('POST', async req => {
  const user = await requireUser(req);
  const input = body(req);
  const propertyId = textId(input.propertyId, 'Property');
  const when = new Date(input.scheduledFor);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() || when.getTime() > Date.now() + 180 * 86400000) {
    throw new ApiError(400, 'Choose a date and time within the next six months.');
  }
  const note = String(input.note || '').trim().slice(0, 500);
  const rows = await query(
    `SELECT p.title, p.landlord_id, u.email FROM properties p LEFT JOIN users u ON u.id = p.landlord_id
     WHERE p.id = $1 AND ${STATUS} = 'active'`, [propertyId]);
  if (!rows.length) throw new ApiError(404, 'This property is not available for viewing.');
  if (rows[0].landlord_id === user.id) throw new ApiError(400, 'This is your own listing.');

  // Stored as Malawi date and time (UTC+2 all year)
  const local = new Date(when.getTime() + 2 * 3600000).toISOString();
  const made = await query(
    `INSERT INTO viewing_requests (property_id, user_id, landlord_id, requested_date, requested_time, note, status, created_at)
     SELECT $1::text, $2::text, $3::text, $4::date, $5::time, $6::text, 'pending', now()
     WHERE NOT EXISTS (SELECT 1 FROM viewing_requests v WHERE v.property_id = $1::text AND v.user_id = $2::text
                       AND ${VIEWING_STATUS} = 'pending')
     RETURNING id::text AS id`,
    [propertyId, user.id, rows[0].landlord_id, local.slice(0, 10), local.slice(11, 19), note]);
  if (!made.length) throw new ApiError(409, 'You already have a pending request for this property.');

  const emailSent = await sendEmail({
    to: rows[0].email,
    subject: 'New viewing request',
    lines: [`Someone asked to view "${rows[0].title}".`,
      `Requested time: ${local.slice(0, 10)} at ${local.slice(11, 16)} (Malawi time).`,
      'Open your Androva Estate dashboard to confirm or decline.']
  });
  return { id: made[0].id, emailSent };
});
