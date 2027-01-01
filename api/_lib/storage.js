// Neon Object Storage through its S3-compatible API.
// Keys stay on the server. The photos bucket is public-read; the messages bucket is private.
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { ApiError } from './http.js';

export const MAX_BYTES = 2 * 1024 * 1024;
const BUCKETS = { PHOTOS: 'NEON_PHOTOS_BUCKET', MESSAGE_FILES: 'NEON_MESSAGES_BUCKET' };
let client;

const endpoint = () => (process.env.NEON_STORAGE_ENDPOINT || '').trim().replace(/\/$/, '');
const notConfigured = () => new ApiError(503, 'Image storage is not configured yet.');
// Only "file does not exist" is expected; other storage errors stay errors
const isMissing = e => e?.name === 'NotFound' || e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404;

// Returns the S3 client and bucket name, or a clear error if settings are missing
function storage(name) {
  const e = process.env;
  const Bucket = e[BUCKETS[name]];
  if (!endpoint() || !e.NEON_STORAGE_REGION || !e.NEON_STORAGE_ACCESS_KEY_ID || !e.NEON_STORAGE_SECRET_ACCESS_KEY || !Bucket) {
    throw notConfigured();
  }
  client ??= new S3Client({
    region: e.NEON_STORAGE_REGION,
    endpoint: endpoint(),
    forcePathStyle: true, // required by Neon
    requestChecksumCalculation: 'WHEN_REQUIRED', // as in Neon's quickstart
    credentials: { accessKeyId: e.NEON_STORAGE_ACCESS_KEY_ID, secretAccessKey: e.NEON_STORAGE_SECRET_ACCESS_KEY }
  });
  return { client, Bucket };
}

// Public address of the photos bucket, or null when not configured
function publicBase() {
  const bucket = process.env.NEON_PHOTOS_BUCKET;
  return endpoint() && bucket ? `${endpoint()}/${bucket}` : null;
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
  const { client, Bucket } = storage(binding);
  const key = `${folder}/${crypto.randomUUID()}.${image.ext}`;
  // Listing photos never change under the same name, so browsers may keep them (saves downloads)
  const CacheControl = binding === 'PHOTOS' ? 'public, max-age=86400' : 'private, no-store';
  await client.send(new PutObjectCommand({ Bucket, Key: key, Body: image.buffer, ContentType: image.mime, CacheControl }));
  return key;
}

export async function getMessageFile(key) {
  const { client, Bucket } = storage('MESSAGE_FILES');
  try {
    const object = await client.send(new GetObjectCommand({ Bucket, Key: key }));
    return Buffer.from(await object.Body.transformToByteArray());
  } catch (error) {
    if (isMissing(error)) throw new ApiError(404, 'Photo not found.');
    throw error;
  }
}

export async function deleteImages(binding, keys) {
  if (!keys.length) return;
  try {
    const { client, Bucket } = storage(binding);
    const results = await Promise.allSettled(keys.map(Key => client.send(new DeleteObjectCommand({ Bucket, Key }))));
    results.filter(r => r.status === 'rejected').forEach(r => console.error('Storage delete failed:', r.reason?.message));
  } catch (error) {
    console.error('Storage delete failed:', error.message);
  }
}

// True only for the exact key shape this app creates: listings/<user>/<uuid>.<type>
// (stops tricks such as "../" pointing at another user's folder)
export function isOwnKey(key, userId) {
  const prefix = `listings/${userId}/`;
  return typeof key === 'string' && key.startsWith(prefix) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(key.slice(prefix.length));
}

// The storage key of one of this user's own listing photos, or null for any other address
export function ownPhotoKey(url, userId) {
  const base = publicBase();
  const key = base && url?.startsWith(`${base}/`) ? url.slice(base.length + 1) : null;
  return isOwnKey(key, userId) ? key : null;
}
export function photoUrl(key) {
  const base = publicBase();
  if (!base) throw notConfigured();
  return `${base}/${key}`;
}

// Checks that two uploaded keys belong to this user and fit the 2 MB rule
export async function checkListingPhotos(keys, userId) {
  if (!Array.isArray(keys) || keys.length !== 2 || keys[0] === keys[1] ||
      !keys.every(k => isOwnKey(k, userId))) {
    throw new ApiError(400, 'Exactly two photographs are required.');
  }
  const { client, Bucket } = storage('PHOTOS');
  const found = await Promise.all(keys.map(Key => client.send(new HeadObjectCommand({ Bucket, Key }))
    .then(object => ({ size: object.ContentLength }), error => {
      if (isMissing(error)) return null;
      throw error;
    })));
  if (found.some(o => !o)) throw new ApiError(400, 'A photo upload was not found. Choose the photos again.');
  if (found[0].size + found[1].size > MAX_BYTES) throw new ApiError(413, 'The two photos together must not exceed 2 MB.');
  return keys.map(photoUrl);
}
