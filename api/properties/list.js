// GET listings (search/filter/sort) or one property with ?id=
import { handler, ApiError } from '../_lib/http.js';
import { query, PROPERTY_FIELDS, CATEGORY, DEAL, STATUS, VIEWING_STATUS } from '../_lib/database.js';
import { optionalUser } from '../_lib/clerk.js';
import { textId } from '../_lib/validate.js';

const FROM = 'FROM properties p LEFT JOIN users u ON u.id = p.landlord_id';
const SAVED = 'EXISTS(SELECT 1 FROM saved_properties s WHERE s.property_id = p.id AND s.user_id = $1::text) AS saved';

export default handler('GET', async req => {
  const user = await optionalUser(req);
  const userId = user?.id || null;
  const q = req.query;

  if (q.id) {
    const id = textId(q.id, 'Property');
    const rows = await query(
      `SELECT ${PROPERTY_FIELDS}, ${SAVED}, p.description, p.bedrooms, p.bathrooms, p.size::float8 AS size_sqm,
              CASE WHEN jsonb_typeof(p.amenities) = 'array' THEN p.amenities ELSE '[]'::jsonb END AS amenities,
              p.landlord_id, COALESCE(NULLIF(p.landlord_name,''), u.display_name, u.name, 'Landlord') AS landlord_name,
              p.phone AS landlord_phone, u.image_url AS landlord_image,
              EXISTS(SELECT 1 FROM viewing_requests v WHERE v.property_id = p.id AND v.user_id = $1::text
                     AND ${VIEWING_STATUS} = 'confirmed') AS viewing_confirmed
       ${FROM} WHERE p.id = $2 AND (${STATUS} IN ('active','rented','sold') OR p.landlord_id = $1::text)`,
      [userId, id]);
    const property = rows[0];
    if (!property) throw new ApiError(404, 'This property is no longer available.');

    property.is_owner = userId !== null && property.landlord_id === userId;
    // Phone is private: owner, or a requester whose viewing was confirmed
    if (!property.is_owner && !property.viewing_confirmed) delete property.landlord_phone;
    delete property.landlord_id;

    if (!property.is_owner) {
      await query('UPDATE properties SET views = COALESCE(views,0) + 1 WHERE id = $1', [id]);
      // The graph table arrives with migration 002; a missing count must not hide the property
      await query(`INSERT INTO property_views (property_id, views) VALUES ($1, 1)
                   ON CONFLICT (property_id, day) DO UPDATE SET views = property_views.views + 1`, [id])
        .catch(error => console.error('View count:', error.message));
    }
    property.similar = await query(
      `SELECT ${PROPERTY_FIELDS} ${FROM}
       WHERE ${STATUS} = 'active' AND ${CATEGORY} = $1 AND ${DEAL} = $2 AND p.id <> $3
       ORDER BY p.created_at DESC NULLS LAST LIMIT 4`,
      [property.category, property.listing_type, id]);
    return property;
  }

  const params = [userId];
  const where = [`${STATUS} = 'active'`];
  const add = (sql, value) => { params.push(value); where.push(sql.replaceAll('?', () => `$${params.length}`)); };
  const like = value => `%${String(value).slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`;
  const number = value => (/^\d{1,12}$/.test(value || '') ? Number(value) : null);

  if (q.q) add('(p.title ILIKE ? OR p.description ILIKE ? OR p.location ILIKE ? OR p.district ILIKE ?)', like(q.q));
  if (q.location) add('(p.location ILIKE ? OR p.district ILIKE ?)', like(q.location));
  if (['house', 'apartment', 'land', 'shop'].includes(q.category)) add(`${CATEGORY} = ?`, q.category);
  if (['rent', 'sale'].includes(q.type)) add(`${DEAL} = ?`, q.type);
  if (number(q.min) !== null) add('p.price >= ?', number(q.min));
  if (number(q.max) !== null) add('p.price <= ?', number(q.max));
  if (q.featured === '1') where.push('p.featured = TRUE');

  const order = { price_asc: 'p.price ASC', price_desc: 'p.price DESC', oldest: 'p.created_at ASC' }[q.sort] || 'p.created_at DESC';
  const offset = number(q.offset) || 0;
  const rows = await query(
    `SELECT ${PROPERTY_FIELDS}, ${SAVED} ${FROM}
     WHERE ${where.join(' AND ')} ORDER BY ${order} NULLS LAST, p.id LIMIT 25 OFFSET ${offset}`, params);
  return { items: rows.slice(0, 24), hasMore: rows.length > 24 };
});
