// PATCH ?id=  The requester cancels their own request.
import { handler, ApiError } from '../_lib/http.js';
import { query, VIEWING_STATUS } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { numberId } from '../_lib/validate.js';

export default handler('PATCH', async req => {
  const user = await requireUser(req);
  const rows = await query(
    `UPDATE viewing_requests v SET status = 'cancelled'
     WHERE v.id = $1::bigint AND v.user_id = $2 AND ${VIEWING_STATUS} IN ('pending','confirmed') RETURNING v.id`,
    [numberId(req.query.id, 'Request'), user.id]);
  if (!rows.length) throw new ApiError(404, 'This request cannot be cancelled.');
  return {};
});
