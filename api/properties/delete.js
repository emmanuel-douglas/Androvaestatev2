// DELETE one owned listing (?id=). Runs only when its owner confirms in the app.
import { handler, ApiError } from '../_lib/http.js';
import { query, transaction } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { textId } from '../_lib/validate.js';
import { ownPhotoKey } from '../_lib/storage.js';
import { deleteUnusedPhotos } from '../_lib/photos.js';

export default handler('DELETE', async req => {
  const user = await requireUser(req);
  const id = textId(req.query.id, 'Property');
  const rows = await query('SELECT image_1, image_2 FROM properties WHERE id = $1 AND landlord_id = $2', [id, user.id]);
  if (!rows.length) throw new ApiError(403, 'You can only delete your own listings.');

  await transaction([
    ['DELETE FROM saved_properties WHERE property_id = $1', [id]],
    ['DELETE FROM viewing_requests WHERE property_id = $1', [id]],
    ['DELETE FROM property_views WHERE property_id = $1', [id]],
    ['DELETE FROM properties WHERE id = $1 AND landlord_id = $2', [id, user.id]]
  ]);
  const keys = [rows[0].image_1, rows[0].image_2].map(url => ownPhotoKey(url, user.id)).filter(Boolean);
  await deleteUnusedPhotos(keys);
  return { id };
});
