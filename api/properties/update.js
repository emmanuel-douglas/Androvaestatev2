// PATCH an owned listing (?id=). The edit form loads data from list.js?id=
import { handler, ApiError } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, property, textId, oneOf } from '../_lib/validate.js';
import { checkListingPhotos, ownPhotoKey } from '../_lib/storage.js';
import { photoInUse, deleteUnusedPhotos } from '../_lib/photos.js';

export default handler('PATCH', async req => {
  const user = await requireUser(req);
  const id = textId(req.query.id, 'Property');
  const input = body(req);
  const owned = await query('SELECT image_1, image_2 FROM properties WHERE id = $1 AND landlord_id = $2', [id, user.id]);
  if (!owned.length) throw new ApiError(403, 'You can only edit your own listings.');

  const p = property(input);
  const status = oneOf(input.status || 'active', ['active', 'rented', 'sold', 'hidden'], 'status');
  const photos = input.photoKeys?.length ? await checkListingPhotos(input.photoKeys, user.id) : null;

  for (const key of photos ? input.photoKeys : []) {
    if (await photoInUse(key, id)) throw new ApiError(409, 'These photos already belong to another listing.');
  }

  await query(
    `UPDATE properties SET title=$3, category=$4, listing_type=$5, location=$6, price=$7, description=$8,
       bedrooms=$9, bathrooms=$10, size=$11, amenities=$12::jsonb, landlord_name=$13, phone=$14, status=$15,
       image_1=COALESCE($16, image_1), image_2=COALESCE($17, image_2), updated_at=now()
     WHERE id=$1 AND landlord_id=$2`,
    [id, user.id, p.title, p.category, p.listingType, p.location, p.price, p.description, p.bedrooms,
      p.bathrooms, p.sizeSqm, JSON.stringify(p.amenities), p.landlordName, p.landlordPhone, status,
      photos?.[0] ?? null, photos?.[1] ?? null]);

  if (photos) {
    const old = [owned[0].image_1, owned[0].image_2].filter(url => !photos.includes(url));
    await deleteUnusedPhotos(old.map(url => ownPhotoKey(url, user.id)).filter(Boolean));
  }
  return { id };
});
