// PATCH own name, phone and bio
import { handler } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, text } from '../_lib/validate.js';

export default handler('PATCH', async req => {
  const user = await requireUser(req);
  const input = body(req);
  await query('UPDATE users SET display_name=$2, phone=$3, bio=$4, updated_at=now() WHERE id=$1', [
    user.id,
    text(input.name, 'Name', { min: 2, max: 80 }),
    String(input.phone || '').trim().slice(0, 20),
    String(input.bio || '').trim().slice(0, 500)
  ]);
  return {};
});
