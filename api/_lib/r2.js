// Cloudflare R2 through Worker bindings: no storage keys exist anywhere.
// PHOTOS is public (listing photos). MESSAGE_FILES stays private.
import { env } from 'cloudflare:workers';
import { ApiError } from './http.js';

export const MAX_BYTES = 2 * 1024 * 1024;

function bucket(name) {
  if (!env[name]) throw new ApiError(503, 'Image storage is not configured yet.');
  return env[name];
}
function publicBase() {
  if (!process.env.R2_PUBLIC_URL) throw new ApiError(503, 'Image storage is not configured yet.');
  return process.env.R2_PUBLIC_URL.replace(/\/$/, '');
}

// Detect the real type from the file's first bytes, not the name
function detectType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ['image/png', 'png'];
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return ['image/webp', 'webp'];
  return null;
}

export async function readImage(file) {
  if (!file || typeof file.arrayBuffer !== 'function') throw new ApiError(400, 'A photo is missing.');
  if (file.size > MAX_BYTES) throw new ApiError(413, 'The photo is larger than 2 MB.');
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = detectType(buffer);
  if (!type) throw new ApiError(400, 'Photos must be JPG, PNG or WebP.');
  return { buffer, mime: type[0], ext: type[1] };
}

export async function putImage(binding, folder, image) {
  const key = `${folder}/${crypto.randomUUID()}.${image.ext}`;
  await bucket(binding).put(key, image.buffer, { httpMetadata: { contentType: image.mime } });
  return key;
}

export async function getMessageFile(key) {
  const object = await bucket('MESSAGE_FILES').get(key);
  if (!object) throw new ApiError(404, 'Photo not found.');
  return new Uint8Array(await object.arrayBuffer());
}

export async function deleteImages(binding, keys) {
  if (!keys.length) return;
  try { await bucket(binding).delete(keys); }
  catch (error) { console.error('R2 delete failed:', error.message); }
}

// The R2 key of one of this user's own listing photos, or null for any other address
export function ownPhotoKey(url, userId) {
  const base = process.env.R2_PUBLIC_URL?.replace(/\/$/, '');
  return base && url?.startsWith(`${base}/listings/${userId}/`) ? url.slice(base.length + 1) : null;
}
export const photoUrl = key => `${publicBase()}/${key}`;

// Checks that two uploaded keys belong to this user and fit the 2 MB rule
export async function checkListingPhotos(keys, userId) {
  if (!Array.isArray(keys) || keys.length !== 2 || keys[0] === keys[1] ||
      !keys.every(k => typeof k === 'string' && k.startsWith(`listings/${userId}/`))) {
    throw new ApiError(400, 'Exactly two photographs are required.');
  }
  const found = await Promise.all(keys.map(k => bucket('PHOTOS').head(k)));
  if (found.some(o => !o)) throw new ApiError(400, 'A photo upload was not found. Choose the photos again.');
  if (found[0].size + found[1].size > MAX_BYTES) throw new ApiError(413, 'The two photos together must not exceed 2 MB.');
  return keys.map(photoUrl);
}
