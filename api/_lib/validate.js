// Server-side input validation.
import { ApiError } from './http.js';

export function body(req) {
  let value = req.body;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { throw new ApiError(400, 'Invalid request.'); }
  }
  if (!value || typeof value !== 'object') throw new ApiError(400, 'Invalid request.');
  return value;
}

export function text(value, label, { min = 1, max = 200 } = {}) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length < min) throw new ApiError(400, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`);
  if (result.length > max) throw new ApiError(400, `${label} is too long.`);
  return result;
}

export function oneOf(value, list, label) {
  if (!list.includes(value)) throw new ApiError(400, `Choose a valid ${label}.`);
  return value;
}

export function wholeNumber(value, label, { optional = false, min = 0, max = 1e12 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null;
    throw new ApiError(400, `${label} is required.`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError(400, `${label} is not valid.`);
  return n;
}

// Existing ids are text
export function textId(value, label = 'Item') {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(value || '')) throw new ApiError(404, `${label} not found.`);
  return value;
}

// messages and viewing_requests use numbers
export function numberId(value, label = 'Item') {
  if (!/^[0-9]{1,18}$/.test(value || '')) throw new ApiError(404, `${label} not found.`);
  return value;
}

export function property(input) {
  const phone = text(input.landlordPhone, 'Landlord phone', { min: 7, max: 20 });
  if (!/^\+?[0-9 ()-]+$/.test(phone)) throw new ApiError(400, 'Enter a valid phone number.');
  const amenities = String(input.amenities || '').split(',').map(a => a.trim().slice(0, 40)).filter(Boolean).slice(0, 15);
  return {
    title: text(input.title, 'Title', { min: 5, max: 120 }),
    category: oneOf(input.category, ['house', 'apartment', 'land', 'shop'], 'category'),
    listingType: oneOf(input.listingType, ['rent', 'sale'], 'rent or sale option'),
    location: text(input.location, 'Location', { min: 2, max: 120 }),
    price: wholeNumber(input.price, 'Price', { min: 1 }),
    description: text(input.description, 'Description', { min: 20, max: 4000 }),
    bedrooms: wholeNumber(input.bedrooms, 'Bedrooms', { optional: true, max: 100 }),
    bathrooms: wholeNumber(input.bathrooms, 'Bathrooms', { optional: true, max: 100 }),
    sizeSqm: wholeNumber(input.sizeSqm, 'Size', { optional: true, min: 1, max: 10000000 }),
    amenities,
    landlordName: text(input.landlordName, 'Landlord name', { min: 2, max: 80 }),
    landlordPhone: phone
  };
}
