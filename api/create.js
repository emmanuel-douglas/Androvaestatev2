// POST a new listing. Publishes immediately after all checks pass.
import { handler, ApiError } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body, property } from '../_lib/validate.js';
import { checkListingPhotos } from '../_lib/r2.js';
import { sendEmail } from '../_lib/resend.js';

export default handler('POST', async req => {
  const user = await requireUser(req);
  const input = body(req);
  const p = property(input);
  const [first, second] = await checkListingPhotos(input.photoKeys, user.id);

  const used = await query('SELECT 1 FROM properties WHERE image_1 IN ($1,$2) OR image_2 IN ($1,$2)', [first, second]);
  if (used.length) throw new ApiError(409, 'These photos already belong to a listing.');

  // One row holds the listing and both photos, so they are saved together or not at all
  const id = crypto.randomUUID();
  await query(
    `INSERT INTO properties (id, landlord_id, title, category, property_type, listing_type, price, currency,
       location, description, bedrooms, bathrooms, size, phone, landlord_name, image_1, image_2, amenities,
       extras, featured, status, views, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'MWK',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,
       '{}'::jsonb, FALSE, 'active', 0, now(), now())`,
    [id, user.id, p.title, p.category, p.category, p.listingType, p.price, p.location, p.description,
      p.bedrooms, p.bathrooms, p.sizeSqm, p.landlordPhone, p.landlordName, first, second, JSON.stringify(p.amenities)]);

  const emailSent = await sendEmail({
    to: user.email,
    subject: 'Your property is published',
    lines: [`"${p.title}" is now live on Androva Estate.`]
  });
  return { id, emailSent };
});
