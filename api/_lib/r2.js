// Cloudflare R2 through its S3-compatible API (works on Vercel). Keys stay on the server.
// R2_BUCKET_NAME is public (listing photos). R2_MESSAGES_BUCKET_NAME stays private.
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { ApiError } from './http.js';

export const MAX_BYTES = 2 * 1024 * 1024;
const BUCKETS = { PHOTOS: 'R2_BUCKET_NAME', MESSAGE_FILES: 'R2_MESSAGES_BUCKET_NAME' };
let client;

// Returns the S3 client and bucket name, or a clear error if settings are missing
function storage(name) {
  const e = process.env;
  const Bucket = e[BUCKETS[name]];
  if (!e.R2_ACCOUNT_ID || !e.R2_ACCESS_KEY_ID || !e.R2_SECRET_ACCESS_KEY || !Bucket) {
    throw new ApiError(503, 'Image storage is not configured yet.');
  }
  client ??= new S3Client({
    region: 'auto',
    endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY }
  });
  return { client, Bucket };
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
  const { client, Bucket } = storage(binding);
  const key = `${folder}/${crypto.randomUUID()}.${image.ext}`;
  await client.send(new PutObjectCommand({ Bucket, Key: key, Body: image.buffer, ContentType: image.mime }));
  return key;
}

export async function getMessageFile(key) {
  const { client, Bucket } = storage('MESSAGE_FILES');
  const object = await client.send(new GetObjectCommand({ Bucket, Key: key }));
  return Buffer.from(await object.Body.transformToByteArray());
}

export async function deleteImages(binding, keys) {
  if (!keys.length) return;
  try {
    const { client, Bucket } = storage(binding);
    const results = await Promise.allSettled(keys.map(Key => client.send(new DeleteObjectCommand({ Bucket, Key }))));
    results.filter(r => r.status === 'rejected').forEach(r => console.error('R2 delete failed:', r.reason?.message));
  } catch (error) {
    console.error('R2 delete failed:', error.message);
  }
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
  const { client, Bucket } = storage('PHOTOS');
  const found = await Promise.all(keys.map(Key => client.send(new HeadObjectCommand({ Bucket, Key }))
    .then(object => ({ size: object.ContentLength }), () => null)));
  if (found.some(o => !o)) throw new ApiError(400, 'A photo upload was not found. Choose the photos again.');
  if (found[0].size + found[1].size > MAX_BYTES) throw new ApiError(413, 'The two photos together must not exceed 2 MB.');
  return keys.map(photoUrl);
}
