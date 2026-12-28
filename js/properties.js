// Browsing, search, cards, details, saving, sharing, reporting and publishing.
import { api } from './api.js';
import { $, el, money, toast, busy, go, register, emptyState, errorState, skeletons, openModal, closeModal } from './script.js';
import { requireSignIn } from './auth.js';
import { contactOwner } from './messages.js';
import { openViewingForm } from './viewings.js';

const LABEL = { house: 'House', apartment: 'Apartment', land: 'Land', shop: 'Shop' };
const DEAL = { rent: 'For rent', sale: 'For sale' };
let offset = 0;
let request = 0; // ignores slow, out-of-date responses

export async function toggleSave(property, button) {
  if (!requireSignIn()) return;
  await busy(button, async () => {
    const result = await api('properties/saved', { method: 'POST', body: { propertyId: property.id, saved: !property.saved } });
    property.saved = result.saved;
    button.setAttribute('aria-pressed', String(result.saved));
    toast(result.saved ? 'Property saved' : 'Removed from saved');
  });
}

const photo = (src, alt) => (src ? el('img', { src, alt, loading: 'lazy' }) : el('div', { class: 'no-photo' }, 'No photo'));

export function propertyCard(p) {
  const heart = el('button', { type: 'button', class: 'heart', 'aria-label': `Save ${p.title}`, 'aria-pressed': String(Boolean(p.saved)) }, '♥');
  heart.addEventListener('click', () => toggleSave(p, heart));
  return el('article', { class: 'card' },
    el('a', { href: `#/property/${p.id}` },
      photo(p.images[0], p.title),
      el('div', { class: 'card-body' },
        el('p', { class: 'price' }, money(p.price, p.currency)),
        el('h3', {}, p.title),
        el('p', {}, p.location),
        el('p', { class: 'chips' },
          el('span', {}, LABEL[p.category]), el('span', {}, DEAL[p.listing_type]),
          p.is_featured && el('span', { class: 'featured' }, 'Featured'),
          p.is_verified && el('span', { class: 'verified' }, '✓ Verified'),
          p.status !== 'active' && el('span', {}, p.status)))),
    heart);
}

// ---------- Search and listings ----------
function filters() {
  const params = new URLSearchParams();
  const fields = { q: 'f-q', location: 'f-location', category: 'f-category', type: 'f-type', min: 'f-min', max: 'f-max', sort: 'f-sort' };
  for (const [key, id] of Object.entries(fields)) {
    const value = $(id).value.trim();
    if (value) params.set(key, value);
  }
  return params;
}

async function loadListings(append = false) {
  const mine = ++request;
  const grid = $('listing-grid');
  const params = filters();
  if (!append) offset = 0;
  params.set('offset', offset);
  $('load-more').hidden = true;
  if (!append) grid.replaceChildren(...skeletons(6));
  try {
    const { items, hasMore } = await api(`properties/list?${params}`);
    if (mine !== request) return;
    if (!append) grid.replaceChildren();
    grid.append(...items.map(propertyCard));
    offset += items.length;
    if (!offset) {
      const searching = ['q', 'location', 'category', 'type', 'min', 'max'].some(k => params.has(k));
      grid.append(searching ? emptyState('No properties match your search.') : el('div', { class: 'empty' },
        el('p', {}, 'No properties available yet.'),
        el('p', {}, 'Be among the first to discover or publish a property on Androva Estate.'),
        el('a', { class: 'btn', href: '#/publish' }, 'Publish a property')));
    }
    $('load-more').hidden = !hasMore;
  } catch (error) {
    if (mine !== request) return;
    if (append) { toast(error.message); $('load-more').hidden = false; }
    else grid.replaceChildren(errorState(error, () => loadListings()));
  }
}

async function loadFeatured() {
  try {
    const { items } = await api('properties/list?featured=1');
    $('top-list').replaceChildren(...items.slice(0, 6).map(propertyCard));
    $('top-house').hidden = !items.length;
  } catch {
    $('top-house').hidden = true; // the main list shows the error
  }
}

function setCategory(value) {
  $('f-category').value = value;
  document.querySelectorAll('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.category === value)));
  loadListings();
}

// ---------- Details ----------
async function share(property) {
  const data = { title: property.title, text: `${property.title}, ${money(property.price, property.currency)}`, url: location.href };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(data.url); toast('Link copied'); }
  } catch (error) {
    if (error.name !== 'AbortError') toast('Could not share. Copy the address from your browser.');
  }
}

function reportForm(propertyId) {
  const reason = el('textarea', { rows: 4, maxlength: 1000 });
  const send = el('button', { type: 'button', class: 'btn' }, 'Send report');
  send.addEventListener('click', () => busy(send, async () => {
    await api('reports', { method: 'POST', body: { propertyId, reason: reason.value } });
    closeModal();
    toast('Report sent');
  }));
  openModal('Report listing', el('div', { class: 'form' }, el('label', {}, 'What is wrong with this listing?', reason), send));
}

function gallery(p) {
  let index = 0;
  const image = el('img', { src: p.images[0], alt: `${p.title}, photo 1` });
  const counter = el('span', { class: 'counter' }, `1/${p.images.length}`);
  const step = change => {
    index = (index + change + p.images.length) % p.images.length;
    image.src = p.images[index];
    image.alt = `${p.title}, photo ${index + 1}`;
    counter.textContent = `${index + 1}/${p.images.length}`;
  };
  return el('div', { class: 'gallery' }, p.images.length ? image : el('div', { class: 'no-photo' }, 'No photo'),
    p.images.length > 1 && [
      el('button', { type: 'button', class: 'prev', 'aria-label': 'Previous photo', onclick: () => step(-1) }, '‹'),
      el('button', { type: 'button', class: 'next', 'aria-label': 'Next photo', onclick: () => step(1) }, '›'),
      counter]);
}

function detail(p) {
  const specs = [['Bedrooms', p.bedrooms], ['Bathrooms', p.bathrooms], ['Size', p.size_sqm && `${p.size_sqm} m²`]].filter(s => s[1] !== null);
  const save = el('button', { type: 'button', class: 'btn btn-outline save-toggle', 'aria-pressed': String(p.saved) }, '♥ Save');
  save.addEventListener('click', () => toggleSave(p, save));
  return el('div', { class: 'detail' },
    el('button', { type: 'button', class: 'back', onclick: () => (history.length > 1 ? history.back() : go('#/')) }, 'Back'),
    gallery(p),
    el('div', { class: 'detail-body' },
      el('p', { class: 'price big' }, money(p.price, p.currency)),
      el('h1', {}, p.title),
      el('p', {}, p.location),
      el('p', { class: 'chips' }, el('span', {}, LABEL[p.category]), el('span', {}, DEAL[p.listing_type]),
        p.status !== 'active' && el('span', {}, p.status)),
      el('p', { class: 'hint' }, `Published ${new Date(p.created_at).toLocaleDateString('en-GB', { dateStyle: 'long' })}`),
      specs.length > 0 && el('dl', { class: 'specs' }, specs.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v))))),
      el('h2', {}, 'Description'), el('p', { class: 'pre' }, p.description),
      p.amenities.length > 0 && [el('h2', {}, 'Amenities'), el('p', { class: 'chips' }, p.amenities.map(a => el('span', {}, a)))],
      el('h2', {}, 'Landlord'),
      el('p', {}, p.landlord_name, p.is_verified && el('span', { class: 'verified' }, ' ✓ Verified by Androva Estate')),
      p.landlord_phone && el('p', {}, el('a', { href: `tel:${p.landlord_phone}` }, p.landlord_phone)),
      el('div', { class: 'actions' },
        p.is_owner
          ? el('a', { class: 'btn', href: `#/edit/${p.id}` }, 'Edit listing')
          : [el('button', { type: 'button', class: 'btn', onclick: () => requireSignIn() && contactOwner(p) }, 'Contact owner'),
             p.status === 'active' && el('button', { type: 'button', class: 'btn btn-dark', onclick: () => requireSignIn() && openViewingForm(p) }, 'Request viewing')],
        !p.is_owner && save,
        el('button', { type: 'button', class: 'btn btn-outline', onclick: () => share(p) }, 'Share'),
        !p.is_owner && el('button', { type: 'button', class: 'link', onclick: () => requireSignIn() && reportForm(p.id) }, 'Report listing'))),
    p.similar.length > 0 && el('div', { class: 'similar' }, el('h2', {}, 'Similar properties'), el('div', { class: 'bento' }, p.similar.map(propertyCard))));
}

async function showProperty(id) {
  const box = $('property-detail');
  box.replaceChildren(...skeletons(2));
  try {
    const property = await api(`properties/list?id=${encodeURIComponent(id)}`);
    if (location.hash === `#/property/${id}`) box.replaceChildren(detail(property));
  } catch (error) {
    box.replaceChildren(errorState(error, () => showProperty(id)));
  }
}

// ---------- Publish and edit ----------
const FORM = { title: 'p-title', category: 'p-category', listingType: 'p-type', location: 'p-location', price: 'p-price',
  description: 'p-description', bedrooms: 'p-bedrooms', bathrooms: 'p-bathrooms', sizeSqm: 'p-size', amenities: 'p-amenities',
  landlordName: 'p-name', landlordPhone: 'p-phone', status: 'p-status' };
let editing = null;

function photoProblem(files) {
  if (files.length !== 2) return 'Choose exactly two photographs.';
  if (files.some(f => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) return 'Photos must be JPG, PNG or WebP.';
  const total = files[0].size + files[1].size;
  if (total > 2 * 1024 * 1024) return `Your photos are ${(total / 1048576).toFixed(2)} MB together. The limit is 2 MB.`;
  return '';
}

function resetForm() {
  Object.values(FORM).forEach(id => { const f = $(id); if (f.tagName === 'SELECT') f.selectedIndex = 0; else f.value = ''; });
  $('p-photos').value = '';
  $('p-previews').replaceChildren();
  $('p-error').textContent = '';
}

async function showForm(id) {
  resetForm();
  editing = id || null;
  $('publish-title').textContent = id ? 'Edit property' : 'Publish a property';
  $('p-submit').textContent = id ? 'Save changes' : 'Publish property';
  $('p-status-field').hidden = !id;
  $('p-photo-note').textContent = id ? 'Leave empty to keep your photos, or select two new ones together.' : 'Select both photos together.';
  $('p-submit').disabled = Boolean(id);
  if (!id) return;
  try {
    const p = await api(`properties/list?id=${encodeURIComponent(id)}`);
    if (editing !== id) return;
    if (!p.is_owner) throw new Error('You can only edit your own listings.');
    const values = { ...p, listingType: p.listing_type, sizeSqm: p.size_sqm, amenities: p.amenities.join(', '),
      landlordName: p.landlord_name, landlordPhone: p.landlord_phone };
    Object.entries(FORM).forEach(([key, field]) => { $(field).value = values[key] ?? ''; });
    $('p-submit').disabled = false;
  } catch (error) {
    $('p-error').textContent = error.message;
  }
}

async function submit() {
  const button = $('p-submit');
  const files = [...$('p-photos').files];
  const body = Object.fromEntries(Object.entries(FORM).map(([key, id]) => [key, $(id).value]));
  const problem = (!editing || files.length) ? photoProblem(files) : '';
  const missing = ['title', 'location', 'price', 'description', 'landlordName', 'landlordPhone'].some(k => !body[k].trim());
  $('p-error').textContent = problem || (missing ? 'Fill in every field that is not marked optional.' : '');
  if ($('p-error').textContent) return;

  button.disabled = true;
  const label = button.textContent;
  let keys = [];
  try {
    if (files.length) {
      button.textContent = 'Uploading photos…';
      const form = new FormData();
      files.forEach(file => form.append('photos', file));
      ({ keys } = await api('uploads/property', { method: 'POST', body: form }));
      body.photoKeys = keys;
    }
    button.textContent = 'Saving…';
    const result = editing
      ? await api(`properties/update?id=${encodeURIComponent(editing)}`, { method: 'PATCH', body })
      : await api('properties/create', { method: 'POST', body });
    toast(editing ? 'Changes saved' : result.emailSent ? 'Published. Confirmation email sent.' : 'Published. No email was sent.');
    go(`#/property/${result.id}`);
  } catch (error) {
    $('p-error').textContent = error.message;
    if (keys.length) api('uploads/property', { method: 'DELETE', body: { keys } }).catch(() => {});
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

register('', () => { loadListings(); loadFeatured(); });
register('property', showProperty);
register('publish', () => showForm());
register('edit', showForm);

document.addEventListener('DOMContentLoaded', () => {
  $('search-go').addEventListener('click', () => { setCategory($('f-category').value); $('listings').scrollIntoView({ behavior: 'smooth' }); });
  $('f-q').addEventListener('keydown', e => { if (e.key === 'Enter') $('search-go').click(); });
  $('f-sort').addEventListener('change', () => loadListings());
  $('load-more').addEventListener('click', () => loadListings(true));
  $('filters-toggle').addEventListener('click', () => {
    $('filters').hidden = !$('filters').hidden;
    $('filters-toggle').setAttribute('aria-expanded', String(!$('filters').hidden));
  });
  $('search-reset').addEventListener('click', () => {
    ['f-q', 'f-location', 'f-type', 'f-min', 'f-max'].forEach(id => { $(id).value = ''; });
    $('f-sort').value = 'newest';
    setCategory('');
  });
  document.querySelectorAll('[data-category]').forEach(b => b.addEventListener('click', () =>
    setCategory($('f-category').value === b.dataset.category ? '' : b.dataset.category)));
  document.querySelectorAll('[data-explore]').forEach(b => b.addEventListener('click', () => {
    go('#/');
    setTimeout(() => { setCategory(b.dataset.explore); $('listings').scrollIntoView({ behavior: 'smooth' }); }, 50);
  }));
  $('p-submit').addEventListener('click', submit);
  $('p-photos').addEventListener('change', () => {
    const files = [...$('p-photos').files];
    $('p-error').textContent = files.length ? photoProblem(files) : '';
    $('p-previews').replaceChildren(...files.slice(0, 2).map((file, i) => {
      const url = URL.createObjectURL(file);
      return el('img', { src: url, alt: `Selected photo ${i + 1}`, onload: () => URL.revokeObjectURL(url) });
    }));
  });
});

