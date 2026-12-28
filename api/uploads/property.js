// POST multipart form with two "photos" files.
// DELETE { keys: [] } removes uploads that no listing uses.
import { handler, ApiError } from '../_lib/http.js';
import { query } from '../_lib/database.js';
import { requireUser } from '../_lib/clerk.js';
import { body } from '../_lib/validate.js';
import { readImage, putImage, deleteImages, photoUrl, MAX_BYTES } from '../_lib/r2.js';

const upload = handler('POST', async req => {
  const user = await requireUser(req);
  const files = req.form?.getAll('photos') ?? [];
  if (files.length !== 2) throw new ApiError(400, 'Exactly two photographs are required.');
  if (files[0].size + files[1].size > MAX_BYTES) throw new ApiError(413, 'The two photos together must not exceed 2 MB.');
  const images = await Promise.all(files.map(readImage));
  const keys = [];
  try {
    for (const image of images) keys.push(await putImage('PHOTOS', `listings/${user.id}`, image));
  } catch (error) {
    await deleteImages('PHOTOS', keys);
    throw error;
  }
  return { keys };
});

const discard = handler('DELETE', async req => {
  const user = await requireUser(req);
  const list = body(req).keys;
  const keys = (Array.isArray(list) ? list : [])
    .filter(k => typeof k === 'string' && k.startsWith(`listings/${user.id}/`)).slice(0, 2);
  const unused = [];
  for (const key of keys) {
    const url = photoUrl(key);
    const used = await query('SELECT 1 FROM properties WHERE image_1 = $1 OR image_2 = $1', [url]);
    if (!used.length) unused.push(key);
  }
  await deleteImages('PHOTOS', unused);
  return { removed: unused.length };
});

export default (req, res) => (req.method === 'DELETE' ? discard : upload)(req, res);
