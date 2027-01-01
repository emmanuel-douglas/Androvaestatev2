// Protects listing photos that any property still uses.
import { query } from './database.js';
import { deleteImages } from './storage.js';

// Compares the end of the stored address, so a changed storage domain cannot hide a used photo
export async function photoInUse(key, exceptId = '') {
  const rows = await query(
    `SELECT 1 FROM properties WHERE id <> $2::text
       AND (right(image_1, length($1::text) + 1) = '/' || $1::text
         OR right(image_2, length($1::text) + 1) = '/' || $1::text) LIMIT 1`, [key, exceptId]);
  return rows.length > 0;
}

// Deletes only unused photos. A failure here must not undo a change already saved.
export async function deleteUnusedPhotos(keys) {
  try {
    const unused = [];
    for (const key of keys) if (!(await photoInUse(key))) unused.push(key);
    await deleteImages('PHOTOS', unused);
    return unused.length;
  } catch (error) {
    console.error('Photo cleanup failed:', error.message);
    return 0;
  }
}
