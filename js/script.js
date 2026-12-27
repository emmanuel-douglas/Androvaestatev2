'use strict';
/* Androva Estate V2: accounts use Clerk. Property, message and viewing data is still DEMO data held in memory. */

// 1. Application state
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const DEMO_OWNER = 'user-demo'; // owner of the built-in sample data
let ME = ''; // Clerk user ID of the signed-in user, empty when signed out
const EMPTY_FILTERS = { q: '', category: '', listing: '', district: '', ptype: '', min: '', max: '', beds: '', baths: '', sort: 'new' };
const state = {
  signedIn: false,
  authReady: false, // true once Clerk has finished loading
  authError: false,
  user: { id: '', name: '', email: '' },
  filters: { ...EMPTY_FILTERS },
  editingId: null,
  nextId: 21,
  photos: [null, null],
  saved: new Set(['AE-002', 'AE-006'])
};

// 2. Demo property data
const CATEGORIES = [
  ['Houses', 'Family homes and villas', 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6'],
  ['Apartments', 'Flats and studios', 'M5 21V3h14v18M3 21h18M9 7h2m3 0h1M9 11h2m3 0h1M9 15h2m3 0h1'],
  ['Land', 'Plots and farm land', 'M3 19 9 9l4 6 3-4 5 8zM17 4v4'],
  ['Shops', 'Commercial space', 'M4 9l2-5h12l2 5M4 9v11h16V9M4 9h16M9 20v-6h6v6']
];
const AMENITIES = ['Water', 'Electricity', 'Parking', 'Garden', 'Security', 'Internet availability', 'Perimeter wall', 'Balcony', 'Accessible entrance'];
const LANDLORDS = {
  [DEMO_OWNER]: { id: DEMO_OWNER, name: 'Demo User', bio: 'Sample landlord profile.', since: '2026' },
  'L-1': { id: 'L-1', name: 'Demo Landlord A', bio: 'Sample profile for residential listings.', since: '2025' },
  'L-2': { id: 'L-2', name: 'Demo Landlord B', bio: 'Sample profile for land and commercial listings.', since: '2026' },
  'L-3': { id: 'L-3', name: 'Demo Landlord C', bio: 'Sample profile for apartment listings.', since: '2026' }
};
const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5).toISOString();

// [title, category, type, Rent|Buy, price, district, area, beds, baths, size m², landlord, age in days, featured]
const ROWS = [
  ['Family house with garden', 'Houses', 'Family house', 'Rent', 850000, 'Lilongwe', 'Area 43', 3, 2, 180, DEMO_OWNER, 2, 1],
  ['Hillside villa with wide veranda', 'Houses', 'Villa', 'Buy', 245000000, 'Blantyre', 'Nyambadwe', 4, 3, 320, 'L-1', 5, 1],
  ['Compact two-bedroom home', 'Houses', 'Family house', 'Rent', 280000, 'Kasungu', 'Town area', 2, 1, 90, 'L-1', 1, 0],
  ['Lakeview-road family home', 'Houses', 'Family house', 'Buy', 98000000, 'Mzuzu', 'Chimaliro', 3, 2, 170, 'L-1', 12, 0],
  ['Quiet house near the plateau', 'Houses', 'Family house', 'Rent', 450000, 'Zomba', 'Chikanda', 3, 1, 130, 'L-1', 8, 1],
  ['Modern two-bedroom flat', 'Apartments', 'Flat', 'Rent', 520000, 'Lilongwe', 'Area 47', 2, 2, 85, DEMO_OWNER, 3, 1],
  ['Bright studio near town', 'Apartments', 'Studio', 'Rent', 190000, 'Blantyre', 'Namiwawa', 1, 1, 38, 'L-3', 0, 0],
  ['Three-bedroom upper-floor apartment', 'Apartments', 'Flat', 'Buy', 115000000, 'Lilongwe', 'Area 10', 3, 2, 125, 'L-3', 16, 0],
  ['One-bedroom flat with balcony', 'Apartments', 'Flat', 'Rent', 240000, 'Mzuzu', 'Katoto', 1, 1, 52, 'L-3', 6, 0],
  ['Garden-block apartment', 'Apartments', 'Flat', 'Rent', 310000, 'Zomba', 'Matawale', 2, 1, 70, 'L-3', 21, 0],
  ['Residential plot on a gentle slope', 'Land', 'Residential plot', 'Buy', 18500000, 'Lilongwe', 'Area 49', 0, 0, 800, DEMO_OWNER, 4, 0],
  ['Farm land with road frontage', 'Land', 'Farm land', 'Buy', 32000000, 'Kasungu', 'Outskirts', 0, 0, 20000, 'L-2', 9, 1],
  ['Corner commercial plot', 'Land', 'Commercial plot', 'Buy', 45000000, 'Mzuzu', 'Luwinga', 0, 0, 1100, 'L-2', 30, 0],
  ['Leasable garden plot', 'Land', 'Farm land', 'Rent', 75000, 'Zomba', 'Domasi', 0, 0, 4000, 'L-2', 14, 0],
  ['Serviced housing plot', 'Land', 'Residential plot', 'Buy', 27000000, 'Blantyre', 'Chigumula', 0, 0, 900, 'L-2', 2, 0],
  ['Street-facing retail shop', 'Shops', 'Retail shop', 'Rent', 400000, 'Lilongwe', 'Area 3', 0, 0, 60, DEMO_OWNER, 7, 0],
  ['Corner shop with storeroom', 'Shops', 'Retail shop', 'Rent', 650000, 'Blantyre', 'Limbe', 0, 0, 95, 'L-2', 11, 0],
  ['Market-side trading space', 'Shops', 'Retail shop', 'Rent', 150000, 'Kasungu', 'Trading centre', 0, 0, 24, 'L-2', 18, 0],
  ['Shop unit for sale', 'Shops', 'Retail shop', 'Buy', 52000000, 'Mzuzu', 'City centre', 0, 0, 72, 'L-2', 25, 0],
  ['Small shop near the bus stage', 'Shops', 'Retail shop', 'Rent', 180000, 'Zomba', 'Town centre', 0, 0, 30, 'L-2', 1, 0]
];

function extrasFor(category, i) {
  if (category === 'Houses') return { 'Land size': `${400 + i * 60} m²`, Parking: '2 vehicles', Furnishing: 'Unfurnished' };
  if (category === 'Apartments') return { Floor: String(1 + i % 3), Furnishing: 'Part furnished', Parking: '1 vehicle', 'Building amenities': 'Shared yard' };
  if (category === 'Land') return { 'Land use': i === 12 ? 'Commercial' : i % 2 ? 'Agricultural' : 'Residential', 'Road access': 'Yes, confirm on site', 'Water access': 'Confirm with owner', 'Electricity availability': 'Nearby, not connected', 'Documentation status': 'Not verified' };
  return { 'Commercial use': 'Retail or office', Parking: 'Street parking', Electricity: 'Yes', Water: 'Yes', Accessibility: 'Ground floor' };
}

const properties = ROWS.map((r, i) => {
  const [title, category, type, listingType, price, district, area, bedrooms, bathrooms, size, owner, age, featured] = r;
  return {
    id: 'AE-' + String(i + 1).padStart(3, '0'), title, category, type, listingType, price, currency: 'MWK',
    location: area, district, bedrooms, bathrooms, size, featured: !!featured, status: 'Available',
    description: `Demo listing: ${title.toLowerCase()} in ${area}, ${district}.\n\nSurroundings: a sample neighbourhood description with local services within reach.\n\nIntended use: ${category === 'Shops' ? 'small business trading' : category === 'Land' ? 'building or cultivation, subject to permission' : 'residential living'}.\n\nCondition: illustrative only. Inspect in person and confirm every detail, including ownership, before making any decision.`,
    landmarks: 'Nearby landmarks have not been supplied.',
    images: [], amenities: category === 'Land' ? [] : AMENITIES.filter((a, n) => (n + i) % 3 !== 0).slice(0, 5),
    extras: extrasFor(category, i), landlord: LANDLORDS[owner], phone: '', views: 12 + (i * 17) % 90,
    createdAt: daysAgo(age, 2), updatedAt: daysAgo(Math.max(0, age - 1), 1)
  };
});

// 3. Hero slideshow data
// Put a local path or image URL in "url". While it is empty, a drawn placeholder is shown.
const HERO_IMAGES = [
  { url: '', alt: 'Modern luxury house exterior', position: 'center', sky: '#8fa9b8', kind: 'villa' },
  { url: '', alt: 'Contemporary African family home', position: 'center', sky: '#c9b79c', kind: 'home' },
  { url: '', alt: 'Modern apartment building', position: 'center', sky: '#9bb0c1', kind: 'block' },
  { url: '', alt: 'Architectural villa with a garden', position: 'center bottom', sky: '#a9bfa9', kind: 'villa' },
  { url: '', alt: 'Bright contemporary living room', position: 'center', sky: '#d8cfbf', kind: 'room' },
  { url: '', alt: 'Modern house at sunset', position: 'center', sky: '#d98e6a', kind: 'home' },
  { url: '', alt: 'Landscaped residential property', position: 'center bottom', sky: '#9fc0c4', kind: 'home' },
  { url: '', alt: 'Modern apartment interior', position: 'center', sky: '#bfc3bd', kind: 'room' },
  { url: '', alt: 'Contemporary African residential architecture', position: 'center', sky: '#c7a98b', kind: 'block' },
  { url: '', alt: 'Elegant house with a swimming pool', position: 'center bottom', sky: '#86aebf', kind: 'pool' }
];

/* Architectural fallback drawing, used wherever no photograph is supplied. */
function art(kind, sky = '#b8c4b0') {
  const win = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#31424a"/>`;
  const shapes = {
    villa: `<path fill="#f4f1ea" d="M560 300h560v80h-80v240H620V380h-60z"/>${win(660, 420, 180, 200)}${win(880, 420, 120, 110)}<path fill="#8d6e55" d="M430 450h210v170H430z"/>${win(465, 480, 140, 90)}`,
    home: `<path fill="#8a4b38" d="M540 390 790 240l250 150z"/><path fill="#efe6d8" d="M580 390h420v230H580z"/>${win(630, 440, 90, 90)}${win(860, 440, 90, 90)}${win(750, 470, 70, 150)}`,
    block: `<path fill="#e9e4da" d="M620 150h420v470H620z"/>${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => win(660 + c * 125, 190 + r * 105, 85, 65)).join('')).join('')}`,
    room: `<path fill="#ece6da" d="M0 0h1200v620H0z"/>${win(620, 110, 430, 360)}<path fill="${sky}" d="M640 130h185v320H640zm205 0h185v320H845z"/><path fill="#7d8c66" d="M180 440h520v140H180z"/><path fill="#6c7a58" d="M210 370h460v80H210z"/>`,
    land: `<path fill="#8c9c6c" d="M0 520 350 380l300 120 250-90 300 110v100H0z"/><path stroke="#f4f1ea" stroke-width="10" d="M250 600V500m250 100V500m250 100V500m250 100V500M250 530h750"/>`,
    shop: `<path fill="#efe6d8" d="M350 270h600v350H350z"/><path fill="#8a4b38" d="M320 270h660v80H320z"/>${win(390, 390, 300, 230)}${win(740, 390, 150, 230)}`
  };
  shapes.pool = shapes.villa + '<path fill="#57b4c4" d="M150 660h760l60 90H90z"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice"><rect width="1200" height="800" fill="${sky}"/>${kind === 'room' ? '' : '<circle cx="980" cy="140" r="55" fill="#fff3d6"/>'}<path fill="#6f7f5c" d="M0 620h1200v180H0z"/>${shapes[kind] || shapes.home}${kind === 'room' ? '' : '<circle cx="230" cy="500" r="85" fill="#4f6b45"/><path fill="#5b4636" d="M218 540h24v90h-24z"/>'}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
const KIND = { Houses: 'home', Apartments: 'block', Land: 'land', Shops: 'shop' };
const SKIES = ['#b8c4b0', '#a9bccb', '#d3bfa4', '#c4ccbf'];
function photo(p, n = 0) {
  if (p.images[n]) return p.images[n];
  const sky = SKIES[(Number(p.id.slice(3)) + n) % SKIES.length];
  return art(n ? (p.category === 'Land' ? 'land' : 'room') : KIND[p.category], sky);
}

// 4. DOM references
const slidesEl = $('#slides'), dotsEl = $('#dots'), hero = $('#hero');
const drawer = $('#drawer'), modal = $('#modal'), filtersForm = $('#filters');

// 5. Navigation (hash routes, so the Android back button works)
const VIEWS = $$('.view').map(v => v.id.replace('view-', ''));
const PROTECTED = ['dashboard', 'add', 'edit', 'messages', 'viewings'];

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

function showView(name) {
  VIEWS.forEach(v => { $('#view-' + v).hidden = v !== name; });
  $$('.topnav a, .bottomnav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#/' + name));
}

let lastView = '';
function route() {
  if (location.hash && !location.hash.startsWith('#/')) return; // in-page anchors such as the skip link
  const [path, query] = location.hash.slice(2).split('?');
  const [name = 'home', id] = path.split('/');
  const params = new URLSearchParams(query);
  let view = name === 'edit' ? 'add' : (VIEWS.includes(name || 'home') ? name || 'home' : 'home');
  if (drawer.open) drawer.close();
  if (modal.open) modal.close();
  if ($('#welcome').open) $('#welcome').close();
  if (!state.signedIn && PROTECTED.includes(name)) {
    if (state.authReady || state.authError) {
      showView('signin');
      toast(state.authError ? AUTH_ERROR : 'Sign in to continue.');
    } else {
      showView('profile');
      $('#profile').innerHTML = AUTH_LOADING;
    }
    window.scrollTo(0, 0);
    return;
  }
  if (state.signedIn && authViews().includes(view)) {
    location.replace('#/profile');
    return;
  }
  if (view === 'explore') {
    if (params.has('category')) state.filters = { ...EMPTY_FILTERS, category: params.get('category') };
    syncFilterForm();
    renderProperties();
  }
  if (view === 'property') renderPropertyDetails(id);
  if (view === 'add') preparePropertyForm(name === 'edit' ? id : null);
  if (view === 'profile') renderProfile();
  if (view === 'dashboard') renderDashboard();
  if (view === 'home') renderHome();
  if (view === 'messages') showMessages(id);
  if (view === 'saved') renderSaved();
  if (view === 'categories') renderCategories();
  if (view === 'viewings') renderViewings();
  showView(view);
  document.body.dataset.view = view;
  updateSlideTimer();
  const target = params.get('to') && document.getElementById(params.get('to'));
  if (target) target.scrollIntoView();
  else if (view !== 'messages' || lastView !== 'messages') window.scrollTo(0, 0);
  if (lastView) $('#main').focus({ preventScroll: true });
  lastView = view;
}

// 6. Hero slideshow
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let slide = 0, timer = null, resumeAt = 0, held = false;

function loadSlide(i) {
  const img = slidesEl.children[i];
  if (img.getAttribute('src')) return;
  const data = HERO_IMAGES[i];
  img.onerror = () => { img.onerror = null; img.src = art(data.kind, data.sky); img.dataset.drawn = '1'; };
  if (!data.url) img.dataset.drawn = '1';
  img.src = data.url || art(data.kind, data.sky);
}
function showSlide(i) {
  slide = (i + HERO_IMAGES.length) % HERO_IMAGES.length;
  loadSlide(slide);
  [...slidesEl.children].forEach((img, n) => {
    img.classList.toggle('active', n === slide);
    img.alt = n === slide ? HERO_IMAGES[n].alt : '';
  });
  [...dotsEl.children].forEach((d, n) => d.setAttribute('aria-current', String(n === slide)));
  $('#art-note').hidden = !slidesEl.children[slide].dataset.drawn;
}
function updateSlideTimer() {
  clearTimeout(timer);
  if (motion.matches || document.hidden || held || $('#view-home').hidden && lastView) return;
  timer = setTimeout(() => {
    loadSlide((slide + 1) % HERO_IMAGES.length);
    showSlide(slide + 1);
    updateSlideTimer();
  }, Math.max(5000, resumeAt - Date.now()));
}
function initHero() {
  HERO_IMAGES.forEach((data, i) => {
    const img = document.createElement('img');
    img.alt = ''; img.width = 1600; img.height = 1000; img.decoding = 'async';
    img.style.objectPosition = data.position;
    if (i === 0) img.fetchPriority = 'high';
    slidesEl.append(img);
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show image ${i + 1} of ${HERO_IMAGES.length}`);
    dot.addEventListener('click', () => manual(i));
    dotsEl.append(dot);
  });
  const manual = i => { showSlide(i); resumeAt = Date.now() + 8000; updateSlideTimer(); };
  $('#prev').addEventListener('click', () => manual(slide - 1));
  $('#next').addEventListener('click', () => manual(slide + 1));
  const controls = $('.hero-controls');
  const hold = value => { held = value; updateSlideTimer(); };
  [controls, $('#hero-search')].forEach(el => {
    el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hold(true); });
    el.addEventListener('focusout', () => hold(false));
  });
  controls.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold(true); });
  controls.addEventListener('pointerleave', () => hold(false));
  document.addEventListener('visibilitychange', updateSlideTimer);
  motion.addEventListener('change', updateSlideTimer);
  showSlide(0);
  updateSlideTimer();
}

// 7. Property rendering
const money = n => 'K' + Number(n).toLocaleString('en-US');
const priceText = p => money(p.price) + (p.listingType === 'Rent' ? ' / month' : '');
const find = id => properties.find(p => p.id === id);

const ICONS = {
  heart: 'M12 20S4 15 4 9.5C4 5 10 4 12 8c2-4 8-3 8 1.5C20 15 12 20 12 20z',
  bed: 'M3 18V7m0 7h18v4M7 11h.01M11 14v-4h7a3 3 0 0 1 3 3v1',
  bath: 'M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM7 12V6a2 2 0 0 1 4 0',
  size: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
};
ICONS.share = 'M16 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zM3 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zM16 18a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zM8 11l8-4M8 13l8 4';
Object.assign(ICONS, {
  home: 'M3 11 12 4l9 7M5 10v10h14V10',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  chat: 'M4 5h16v11H9l-5 4z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-8 15-8 16 0',
  plus: 'M12 5v14M5 12h14',
  shield: 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM9 12l2 2 4-4',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-1 .5-1 1-1 2M12 17h.01',
  page: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6'
});
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
function saveButton(id) {
  const on = state.saved.has(id);
  return `<button type="button" class="save" data-save="${id}" aria-pressed="${on}" aria-label="${on ? 'Remove from saved' : 'Save property'}">${icon('heart')}</button>`;
}
function specPills(p) {
  const rooms = p.category === 'Houses' || p.category === 'Apartments';
  const items = [...(rooms ? [['bed', p.bedrooms + ' bed'], ['bath', p.bathrooms + ' bath']] : []), ['size', p.size.toLocaleString() + ' m²']];
  return `<div class="pills">${items.map(([i, t]) => `<span>${icon(i)}${t}</span>`).join('')}</div>`;
}
function renderPropertyCard(p) {
  return `<article class="card">
    ${saveButton(p.id)}
    <img class="card-img" src="${esc(photo(p))}" alt="${esc(p.title)}" loading="lazy" width="600" height="450">
    <div class="card-body">
      <div class="tags">${p.featured ? '<span class="tag feat">Featured</span>' : ''}<span class="tag">${esc(p.category)}</span><span class="tag">${p.listingType}</span></div>
      <h3>${esc(p.title)}</h3><p class="price">${priceText(p)}</p>
      <p>${esc(p.location)}, ${esc(p.district)}</p>${specPills(p)}
      <p class="muted">Published ${updateRelativeTime(p.createdAt)}</p>
      <a class="cover" href="#/property/${p.id}">View details</a>
    </div></article>`;
}
function renderCategories() {
  $$('[data-cats]').forEach(box => {
    box.innerHTML = CATEGORIES.map(([name, text, icon]) => {
      const count = properties.filter(p => p.category === name).length;
      return `<a class="cat" href="#/explore?category=${name}" aria-current="${state.filters.category === name}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><strong>${name}</strong><span>${text}</span><small>${count} listings</small></a>`;
    }).join('');
  });
}
function renderHome() {
  $('#hello-name').textContent = state.signedIn ? state.user.name.split(' ')[0] : 'there';
  renderCategories();
  const newest = sortProperties(properties, 'new');
  $('#featured').innerHTML = newest.filter(p => p.featured).slice(0, 3).map(renderPropertyCard).join('');
  $('#recent').innerHTML = newest.filter(p => !p.featured).slice(0, 6).map(renderPropertyCard).join('');
}

// 8. Search and filters
function filterProperties(list, f) {
  const q = f.q.trim().toLowerCase();
  return list.filter(p =>
    (!q || [p.title, p.location, p.district, p.description].join(' ').toLowerCase().includes(q)) &&
    (!f.category || p.category === f.category) &&
    (!f.listing || p.listingType === f.listing) &&
    (!f.district || p.district === f.district) &&
    (!f.ptype || p.type === f.ptype) &&
    (!f.min || p.price >= Number(f.min)) &&
    (!f.max || p.price <= Number(f.max)) &&
    (!f.beds || p.bedrooms >= Number(f.beds)) &&
    (!f.baths || p.bathrooms >= Number(f.baths)));
}
function sortProperties(list, order) {
  const by = {
    new: (a, b) => b.createdAt.localeCompare(a.createdAt),
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price
  };
  return [...list].sort(by[order] || by.new);
}
function syncFilterForm() {
  Object.entries(state.filters).forEach(([k, v]) => { if (filtersForm.elements[k]) filtersForm.elements[k].value = v; });
}
function renderProperties() {
  const list = sortProperties(filterProperties(properties, state.filters), state.filters.sort);
  $('#count').textContent = `${list.length} ${list.length === 1 ? 'property' : 'properties'} found (demo data)`;
  $('#results').innerHTML = list.length ? list.map(renderPropertyCard).join('')
    : '<div class="empty"><h2>No properties match</h2><p>Widen the price range or select “Clear filters”.</p></div>';
  renderCategories();
  $$('[data-chip]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.chip === state.filters.category)));
}

// 9. Property details
function openPropertyDetails(id) { go('#/property/' + id); }

function box(title, body) { return `<section class="panel"><h2>${title}</h2>${body}</section>`; }
function dlist(pairs) {
  return '<dl>' + pairs.filter(([, v]) => v !== '' && v != null).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('') + '</dl>';
}
function similarTo(p) {
  const score = o => (o.category === p.category ? 3 : 0) + (o.district === p.district ? 2 : 0) +
    (o.listingType === p.listingType && o.price > p.price * .5 && o.price < p.price * 1.5 ? 1 : 0);
  return properties.filter(o => o.id !== p.id && score(o) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3);
}
function renderPropertyDetails(id) {
  const p = find(id), el = $('#detail');
  if (!p) { el.innerHTML = '<div class="empty"><h1>Property not found</h1><p><a href="#/explore">Browse listings</a></p></div>'; return; }
  const l = p.landlord, rooms = p.category === 'Houses' || p.category === 'Apartments';
  const specs = [
    ...(rooms ? [['Bedrooms', p.bedrooms], ['Bathrooms', p.bathrooms]] : []),
    [{ Land: 'Plot size', Shops: 'Floor area' }[p.category] || 'Building size', p.size.toLocaleString() + ' m²'],
    ...Object.entries(p.extras)
  ];
  const own = l.id === ME;
  const contact = own ? `<a class="btn btn-line" href="#/edit/${p.id}">Edit your listing</a>`
    : `<div class="actions"><button type="button" class="btn btn-primary" data-message="${p.id}">Contact landlord</button><button type="button" class="btn btn-dark" data-view="${p.id}">Request viewing</button></div>`;
  el.innerHTML = `
    <div class="stage">
      <button type="button" class="zoom" id="zoom" aria-label="Enlarge image"><img class="main" id="g-main" src="${esc(photo(p))}" alt="${esc(p.title)}, image 1"></button>
      <button type="button" class="circle back-btn" data-back aria-label="Back">&#8249;</button>
      <div class="stage-actions">${saveButton(p.id)}<button type="button" class="circle" data-share="${p.id}" aria-label="Share property">${icon('share')}</button></div>
      ${p.featured ? '<span class="flag">Featured</span>' : ''}
      <span class="counter" id="g-pos">1/2</span>
    </div>
    <div class="sheet">
      <div class="thumbs"><button type="button" data-step aria-label="Previous image">&#8249;</button>
        ${[0, 1].map(n => `<button type="button" data-img="${n}" aria-current="${n === 0}" aria-label="Show image ${n + 1}"><img src="${esc(photo(p, n))}" alt="" loading="lazy"></button>`).join('')}
        <button type="button" data-step aria-label="Next image">&#8250;</button>${p.images.length ? '' : '<span class="muted">Illustrations</span>'}</div>
      <h1>${esc(p.title)}</h1>
      <p>${esc(p.location)}, ${esc(p.district)}. Reference ${p.id}</p>
      <p class="price">${priceText(p)}</p>
      <div class="tags"><span class="tag">${esc(p.category)}</span><span class="tag">For ${p.listingType === 'Rent' ? 'rent' : 'sale'}</span><span class="tag">Demo listing</span></div>
      ${specPills(p)}
    </div>
    <div class="detail"><div class="col">
      ${box('About this property', `<p class="clamp" id="bio" style="white-space:pre-line">${esc(p.description)}</p><button type="button" class="link" id="more" aria-expanded="false">Read more</button>`)}
      ${box('Specifications', dlist(specs))}
      ${p.amenities.length ? box('Amenities', `<ul class="amen">${p.amenities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`) : ''}
      ${box('Location', dlist([['District', p.district], ['Area', p.location]]) + `<p>${esc(p.landmarks)}</p><div class="map">Map placeholder. No interactive map is connected.</div>`)}
    </div><div class="col">
      ${box('Price', `<p class="price">${priceText(p)}</p>${dlist([['Currency', p.currency], ['Offer', p.listingType === 'Rent' ? 'Rent' : 'Sale'], ['Payment', p.listingType === 'Rent' ? 'Monthly' : 'To be agreed'], ['Availability', p.status]])}<p>${contact}</p>`)}
      ${box('Listing record', dlist([['Published', fmtDate(p.createdAt)], ['Age', updateRelativeTime(p.createdAt)], ['Last updated', fmtDate(p.updatedAt)], ['Reference', p.id], ['Status', p.status]]))}
      ${box('Landlord', `<div class="person"><span class="avatar">${initials(l.name)}</span><div><strong>${esc(l.name)}</strong><br>Unverified, demo profile</div></div><p>${esc(l.bio)}</p>${dlist([['Member since', l.since], ['Listings', properties.filter(o => o.landlord.id === l.id).length], ['Contact', 'In-app messages (demo)']])}`)}
      ${box('Contact', `<p>${p.phone ? `Number entered for this demo: ${esc(p.phone)}. Calling is disabled.` : 'No telephone number is published for this demo listing.'}</p><p>Never send money before verifying the property.</p>${contact}`)}
      ${box('Stay safe', '<ul><li>Confirm details independently.</li><li>Arrange a safe viewing.</li><li>Do not pay before verification.</li><li>Report suspicious listings.</li></ul><p>Listing information should be accurate and transparent.</p><button type="button" class="btn btn-line" data-report="listing">Report listing</button>')}
    </div></div>
    ${own ? '' : `<div class="contact-bar"><button type="button" class="btn btn-primary" data-message="${p.id}">Contact landlord</button><button type="button" class="btn btn-dark" data-view="${p.id}">Request viewing</button></div>`}
    <section class="block"><h2>Similar properties</h2><div class="grid">${similarTo(p).map(renderPropertyCard).join('') || '<p>No similar demo listings yet.</p>'}</div></section>`;

  let current = 0;
  const showImage = n => {
    current = (n + 2) % 2;
    const main = $('#g-main', el);
    main.src = photo(p, current); main.alt = `${p.title}, image ${current + 1}`;
    $('#g-pos', el).textContent = `${current + 1}/2`;
    $$('[data-img]', el).forEach((b, i) => b.setAttribute('aria-current', String(i === current)));
  };
  $$('[data-img]', el).forEach(b => b.addEventListener('click', () => showImage(Number(b.dataset.img))));
  $$('[data-step]', el).forEach((b, i) => b.addEventListener('click', () => showImage(current + (i ? 1 : -1))));
  $('#zoom', el).addEventListener('click', () => openModal(`<img src="${esc(photo(p, current))}" alt="${esc(p.title)}"><p><button type="button" class="btn btn-line" data-close>Close</button></p>`));
  $('#more', el).addEventListener('click', e => {
    const clamped = $('#bio', el).classList.toggle('clamp');
    e.target.textContent = clamped ? 'Read more' : 'Show less';
    e.target.setAttribute('aria-expanded', String(!clamped));
  });
}

// 10. Community
const ARTICLES = [
  ['Renting', 'Before you rent', 'Questions to ask about deposits, repairs and notice.', 'Write down the rent, deposit, notice period and who pays for water and electricity. Note existing damage before moving in.', 3],
  ['Safety', 'Spotting a suspicious listing', 'Warning signs worth taking seriously.', 'Be careful when someone asks for money before a viewing, refuses to show documents or pushes you to decide at once.', 9],
  ['Guides', 'Reading a property listing', 'What the details do and do not tell you.', 'Size, price and photos are a starting point. Visit, measure and confirm what is included.', 15],
  ['Buying', 'Preparing to buy', 'Budget, documents and professional help.', 'Set a full budget including fees. Ask a qualified professional to check ownership before paying.', 22],
  ['Announcement', 'Androva Estate V2 preview', 'A new frontend is being shaped.', 'This preview uses demo data. Accounts, storage and real messaging will come later.', 1]
].map(([cat, title, summary, body, age], i) => ({ cat, title, summary, body, date: daysAgo(age), kind: ['home', 'shop', 'block', 'land', 'room'][i] }));

function articleCard(a) {
  return `<article class="card article"><img class="card-img" src="${art(a.kind)}" alt="" loading="lazy">
    <div class="card-body"><span class="muted">${a.cat}, ${fmtDate(a.date)}</span><h3>${a.title}</h3><p>${a.summary}</p>
    <details><summary>Read more</summary><p>${a.body}</p></details></div></article>`;
}
function renderCommunity() {
  $('#articles').innerHTML = ARTICLES.map(articleCard).join('');
  $('#community-preview').innerHTML = ARTICLES.slice(0, 3).map(articleCard).join('');
}

// 11. Profile and dashboard
const myProperties = () => properties.filter(p => p.landlord.id === ME);
function listingRows(list) {
  return list.map(p => `<div class="row"><div><strong><a href="#/property/${p.id}">${esc(p.title)}</a></strong><br>${p.id}, ${priceText(p)}, ${p.status}</div>
    <div class="actions"><a class="btn btn-line" href="#/edit/${p.id}">Edit</a><button type="button" class="btn btn-line" data-remove="${p.id}">Remove</button></div></div>`).join('')
    || '<p>No listings yet. <a href="#/add">Add your first property</a>.</p>';
}
function renderProfile() {
  const el = $('#profile');
  if (!state.authReady && !state.authError) { el.innerHTML = AUTH_LOADING; return; }
  if (!state.signedIn) {
    el.innerHTML = '<div class="empty"><h1>You are signed out</h1><p><a class="btn btn-primary" href="#/signin">Sign in</a></p></div>';
    return;
  }
  const quick = [['dashboard', 'My listings', 'home'], ['saved', 'Saved', 'heart'], ['viewings', 'Viewings', 'calendar'], ['messages', 'Messages', 'chat']];
  const menu = [['add', 'Add property', 'plus'], ['dashboard', 'Landlord dashboard', 'home'], ['saved', 'Saved properties', 'heart'], ['viewings', 'My viewings', 'calendar'], ['messages', 'Messages', 'chat'], ['safety', 'Property safety', 'shield'], ['contact', 'Help and support', 'help'], ['privacy', 'Privacy policy', 'shield'], ['terms', 'Terms and conditions', 'page']];
  el.innerHTML = `<div class="profile">
    <div class="profile-head">
      <div class="head-actions"><button type="button" class="circle" data-jump="settings" aria-label="Account settings">${icon('gear')}</button><a class="circle" href="#/messages" aria-label="Messages">${icon('chat')}<span class="badge" data-unread hidden></span></a></div>
      <span class="avatar">${initials(state.user.name)}</span><div><h1>${esc(state.user.name)}</h1><p>${esc(state.user.email)}</p><span class="pill">Signed in</span></div></div>
    <div class="profile-body">
      <div class="quicklinks">${quick.map(([h, t, i]) => `<a href="#/${h}">${icon(i)}${t}</a>`).join('')}</div>
      <ul class="menulist"><li><button type="button" data-jump="personal">${icon('user')}<span>Personal information</span><b aria-hidden="true">&#8250;</b></button></li>
        ${menu.map(([h, t, i]) => `<li><a href="#/${h}">${icon(i)}<span>${t}</span><b aria-hidden="true">&#8250;</b></a></li>`).join('')}</ul>
      <div id="personal">${box('Personal information', dlist([['Display name', state.user.name], ['Email', state.user.email], ['Status', 'Signed in']]))}</div>
      ${box('My listings', listingRows(myProperties()))}
      <div id="settings-box">${box('Account settings', '<form id="settings" class="form-grid"><div class="field"><label for="p-name">Display name</label><input id="p-name" maxlength="50"></div><button class="btn btn-line" type="submit">Update name</button></form>')}</div>
      <button type="button" class="btn btn-line" id="signout">Sign out</button></div></div>`;
  $$('[data-jump]', el).forEach(b => b.addEventListener('click', () => $(b.dataset.jump === 'settings' ? '#settings-box' : '#personal').scrollIntoView()));
  $('#p-name').value = state.user.name;
  $('#settings').addEventListener('submit', updateName);
  $('#signout').addEventListener('click', signOut);
  updateUnreadCount();
}
function renderDashboard() {
  const mine = myProperties(), max = Math.max(1, ...mine.map(p => p.views));
  const enquiries = myConversations().filter(c => !c.blocked && find(c.propertyId)?.landlord.id === ME);
  const stats = [['Total listings', mine.length], ['Active', mine.filter(p => p.status === 'Available').length], ['Featured', mine.filter(p => p.featured).length], ['Demo views', mine.reduce((n, p) => n + p.views, 0)]];
  $('#dashboard').innerHTML = `<div class="stack"><h1>Landlord dashboard</h1><p class="notice">All figures are sample values, not real analytics.</p>
    <div class="actions"><a class="btn btn-primary" href="#/add">Add property</a><a class="btn btn-line" href="#/messages">Messages <span class="badge" data-unread hidden></span></a></div>
    <div class="stats">${stats.map(([k, v]) => `<div class="panel">${k}<strong>${v}</strong></div>`).join('')}</div>
    ${box('Listing performance (demo views)', mine.map(p => `<div class="bar"><span>${p.id}</span><span><i style="width:${p.views / max * 100}%"></i></span><span>${p.views}</span></div>`).join('') || '<p>No data yet.</p>')}
    ${box('Viewing requests', viewings.filter(v => find(v.propertyId)?.landlord.id === ME).map(v => `<div class="row"><div><strong>${esc(v.name)}</strong><br>${esc(find(v.propertyId).title)}: ${esc(v.date)}, ${esc(v.time)}</div></div>`).join('') || '<p>No viewing requests yet.</p>')}
    ${box('Customer enquiries', enquiries.map(c => `<div class="row"><div><strong>${esc(c.participantName)}</strong>${c.unreadCount ? ` <span class="badge">${c.unreadCount}</span>` : ''}<br>${esc(find(c.propertyId)?.title)}: ${esc(c.lastMessage)}</div><a class="btn btn-line" href="#/messages/${c.id}">Open conversation</a></div>`).join('') || '<p>No enquiries yet.</p>')}
    ${box('My properties', listingRows(sortProperties(mine, 'new')))}
    ${box('Account information', dlist([['Name', state.user.name], ['Email', state.user.email], ['Verification', 'Not verified']]))}</div>`;
  updateUnreadCount();
}
function removeProperty(id) {
  if (!requireAuth('Sign in to manage your listings.') || find(id)?.landlord.id !== ME) return;
  askConfirm('Remove this listing from the demo session?', 'Remove listing', () => {
    const i = properties.findIndex(p => p.id === id);
    if (i > -1) properties.splice(i, 1);
    for (let n = conversations.length - 1; n >= 0; n--) if (conversations[n].propertyId === id) conversations.splice(n, 1);
    state.saved.delete(id);
    for (let n = viewings.length - 1; n >= 0; n--) if (viewings[n].propertyId === id) viewings.splice(n, 1);
    updateUnreadCount(); renderCategories(); route(); toast('Listing removed.');
  });
}

// Saved properties, viewing requests and empty states
const EMPTY_ART = {
  heart: ICONS.heart,
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2'
};
const drawing = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${EMPTY_ART[name]}"/></svg>`;
const emptyState = (name, title, text) => `<div class="empty"><div class="art">${drawing(name)}</div><h2>${title}</h2><p>${text}</p><a class="btn btn-primary" href="#/explore">Explore properties</a></div>`;

const viewings = [
  { id: 'v1', userId: DEMO_OWNER, name: 'Demo User', propertyId: 'AE-002', date: '2027-01-09', time: '10:00', note: '', createdAt: daysAgo(1) },
  { id: 'v2', userId: 'C-1', name: 'Demo Customer One', propertyId: 'AE-001', date: '2027-01-12', time: '14:00', note: '', createdAt: daysAgo(0, 4) }
];

function renderSaved() {
  const list = properties.filter(p => state.saved.has(p.id));
  $('#saved').innerHTML = list.length ? `<p class="banner">${icon('heart')}<span><strong>You have ${list.length} saved ${list.length === 1 ? 'property' : 'properties'}</strong><br>Saved for this session only.</span></p>
    <div class="stack">${list.map(p => `<article class="saved-row"><img src="${esc(photo(p))}" alt="">
      <div><h3><a href="#/property/${p.id}">${esc(p.title)}</a></h3><span class="muted">${esc(p.location)}, ${esc(p.district)}</span><p class="price">${priceText(p)}</p></div><div>${saveButton(p.id)}<button type="button" class="circle" data-save="${p.id}" aria-label="Delete from saved">${icon('trash')}</button></div></article>`).join('')}</div>`
    : emptyState('heart', 'No saved properties', 'Tap the heart on a property to keep it here.');
}
function toggleSave(id) {
  state.saved.has(id) ? state.saved.delete(id) : state.saved.add(id);
  const on = state.saved.has(id);
  $$(`.save[data-save="${id}"]`).forEach(b => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Remove from saved' : 'Save property'); });
  if (!$('#view-saved').hidden) renderSaved();
  toast(on ? 'Property saved for this session.' : 'Removed from saved.');
}
function renderViewings() {
  const mine = viewings.filter(v => v.userId === ME);
  $('#viewings').innerHTML = mine.map(v => {
    const p = find(v.propertyId);
    const steps = [['Request saved', fmtDate(v.createdAt) + ' (demo, not sent)'], ['Landlord confirms', 'Waiting'], ['View the property', `Requested: ${v.date}, ${v.time}`], ['Make your decision', 'Verify before paying anything']];
    return `<section class="panel"><p class="track-head"><strong>${esc(p.title)}</strong><br>Reference ${p.id}, ${priceText(p)} <button type="button" class="copy" data-copy="${p.id}">Copy</button></p>
      <ol class="steps">${steps.map(([t, d], i) => `<li class="${i ? '' : 'done'}"><strong>${t}</strong><span>${esc(d)}</span></li>`).join('')}</ol>
      <div class="actions"><a class="btn btn-line" href="#/property/${p.id}">View property</a><button type="button" class="btn btn-line" data-cancel="${v.id}">Cancel request</button></div></section>`;
  }).join('') || emptyState('calendar', 'No viewings yet', 'Open a property and choose “Request viewing”.');
}
function viewingForm(id) {
  if (!requireAuth('Sign in to request a viewing.')) return;
  const today = new Date().toLocaleDateString('en-CA');
  openModal(`<h2>Request a viewing</h2><p>${esc(find(id).title)}. Demo only, nothing is sent.</p>
    <div class="field"><label for="v-date">Date</label><input id="v-date" type="date" min="${today}"><p class="error" id="err-v-date"></p></div>
    <div class="field"><label for="v-time">Time</label><input id="v-time" type="time"><p class="error" id="err-v-time"></p></div>
    <div class="field"><label for="v-note">Note (optional)</label><textarea id="v-note" rows="3" maxlength="300"></textarea></div>
    <div class="actions"><button type="button" class="btn btn-primary" data-send-view="${id}">Save request</button><button type="button" class="btn btn-line" data-close>Cancel</button></div>`);
}
function saveViewing(id) {
  if (!requireAuth('Sign in to request a viewing.')) return;
  const today = new Date().toLocaleDateString('en-CA');
  if (!check([['v-date', val('v-date') >= today, 'Choose today or a later date.'], ['v-time', val('v-time'), 'Choose a time.']])) return;
  viewings.push({ id: 'v' + Date.now(), userId: ME, name: state.user.name, propertyId: id, date: val('v-date'), time: val('v-time'), note: val('v-note'), createdAt: new Date().toISOString() });
  modal.close(); toast('Viewing request saved (demo).'); go('#/viewings');
}
function shareProperty(id) {
  const data = { title: find(id).title, url: location.href };
  if (navigator.share) navigator.share(data).catch(() => {});
  else openModal(`<h2>Share this property</h2><p>Reference ${id}</p><input readonly value="${esc(data.url)}" aria-label="Page link"><p><button type="button" class="btn btn-line" data-close>Close</button></p>`);
}
function initExtras() {
  $$('input[type=password]').forEach(input => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'link'; b.textContent = 'Show password';
    b.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide password' : 'Show password';
    });
    input.after(b);
  });
  $$('[data-offer]').forEach(img => { img.src = art('home', '#d9dfcc'); });
  $$('[data-art]').forEach(el => {
    if (el.dataset.art === 'lock') el.innerHTML = drawing('lock');
    else el.style.backgroundImage = `url("${art('villa', '#9bb0a0')}")`;
  });
  $$('[data-chip]').forEach(b => b.addEventListener('click', () => {
    state.filters.category = b.dataset.chip; syncFilterForm(); renderProperties();
  }));
  // Password resets are handled inside Clerk's sign-in window
  $('#reset-form').addEventListener('submit', e => {
    e.preventDefault();
    openAuth('signIn');
  });
}
/* First screen on phones. It runs after route(), which closes any open dialog. */
function showWelcome() {
  if (location.hash || !window.matchMedia('(max-width: 768px)').matches) return;
  $('#w-art').src = art('home', '#c9b79c');
  $('#welcome').showModal();
}

// 12. Property submission
const propertyForm = $('#property-form');
const val = id => $('#' + id).value.trim();

function preparePropertyForm(id) {
  const p = id ? find(id) : null;
  const editing = p && p.landlord.id === ME ? p : null;
  if (!editing && !state.editingId) { // keep a half-written new listing
    if (!val('f-landlord')) $('#f-landlord').value = state.user.name;
    toggleRooms();
    return;
  }
  propertyForm.reset();
  clearErrors(propertyForm);
  state.editingId = editing?.id || null;
  state.photos = [null, null];
  [1, 2].forEach(n => { const img = $('#prev' + n); img.hidden = !editing; if (editing) img.src = photo(editing, n - 1); });
  $('#form-title').textContent = editing ? 'Edit property' : 'Add property';
  $('#publish').textContent = editing ? 'Save changes' : 'Publish listing';
  $('#f-landlord').value = state.user.name;
  if (editing) {
    const map = { title: editing.title, category: editing.category, listing: editing.listingType, price: editing.price, district: editing.district, location: editing.location, description: editing.description, beds: editing.bedrooms, baths: editing.bathrooms, size: editing.size, landlord: editing.landlord.name, phone: editing.phone };
    Object.entries(map).forEach(([k, v]) => { $('#f-' + k).value = v; });
    $$('#f-amenities input').forEach(c => { c.checked = editing.amenities.includes(c.value); });
  }
  toggleRooms();
}
function toggleRooms() {
  const hide = ['Land', 'Shops'].includes(val('f-category'));
  $$('.rooms', propertyForm).forEach(el => { el.hidden = hide; });
}
function choosePhoto(n, file) {
  const img = $('#prev' + (n + 1));
  if (state.photos[n]) URL.revokeObjectURL(state.photos[n].url);
  state.photos[n] = null;
  setError('photo' + (n + 1), '');
  if (!file) { img.hidden = !state.editingId; if (state.editingId) img.src = photo(find(state.editingId), n); return; }
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    $('#photo' + (n + 1)).value = ''; img.hidden = true;
    return setError('photo' + (n + 1), 'Choose a JPEG or PNG image.');
  }
  state.photos[n] = { file, url: URL.createObjectURL(file) };
  img.src = state.photos[n].url; img.hidden = false;
  const error = photoSizeError();
  if (error) setError('photo' + (n + 1), error);
}
function photoSizeError() {
  const total = state.photos.reduce((sum, ph) => sum + (ph ? ph.file.size : 0), 0);
  return total > 2 * 1024 * 1024 ? `The two photos total ${(total / 1048576).toFixed(2)} MB. The limit is 2 MB combined.` : '';
}

// 13. Form validation
function setError(id, message) {
  const el = $('#err-' + id), input = $('#' + id);
  if (el) el.textContent = message;
  if (input) input.setAttribute('aria-invalid', String(!!message));
}
function clearErrors(form) {
  $$('.error', form).forEach(e => { e.textContent = ''; });
  $$('[aria-invalid]', form).forEach(e => e.removeAttribute('aria-invalid'));
}
function check(rules) {
  let first = null;
  rules.forEach(([id, ok, message]) => {
    setError(id, ok ? '' : message);
    if (!ok && !first) first = id;
  });
  if (first) $('#' + first).focus();
  return !first;
}
const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function validatePropertyForm() {
  const editing = !!state.editingId;
  const rooms = ['Houses', 'Apartments'].includes(val('f-category'));
  const whole = s => /^\d+$/.test(s);
  return check([
    ['f-title', val('f-title').length >= 5, 'Enter a title of at least 5 characters.'],
    ['f-category', val('f-category'), 'Choose a category.'],
    ['f-listing', val('f-listing'), 'Choose Rent or Buy.'],
    ['f-price', Number(val('f-price')) > 0, 'Enter a price above zero.'],
    ['f-district', val('f-district'), 'Choose a district.'],
    ['f-location', val('f-location'), 'Enter the area.'],
    ['f-description', val('f-description').length >= 20, 'Describe the property in at least 20 characters.'],
    ['f-beds', !rooms || whole(val('f-beds')), 'Enter the number of bedrooms.'],
    ['f-baths', !rooms || whole(val('f-baths')), 'Enter the number of bathrooms.'],
    ['f-size', Number(val('f-size')) > 0, 'Enter the size.'],
    ['f-landlord', val('f-landlord'), 'Enter your display name.'],
    ['f-phone', /^\+?[\d\s-]{7,20}$/.test(val('f-phone')), 'Enter a phone number, digits only.'],
    ['photo1', editing || state.photos[0], 'Add the first photograph.'],
    ['photo2', (editing || state.photos[1]) && !photoSizeError(), photoSizeError() || 'Add the second photograph.']
  ]);
}
function submitProperty(e) {
  e.preventDefault();
  if (!requireAuth('Sign in to publish a property.')) return;
  if (!validatePropertyForm()) { $('#form-status').textContent = 'Not published. Fix the fields marked above.'; return; }
  const old = state.editingId ? find(state.editingId) : null;
  const category = val('f-category'), now = new Date().toISOString();
  const rooms = ['Houses', 'Apartments'].includes(category);
  LANDLORDS[ME].name = val('f-landlord');
  const data = {
    title: val('f-title'), category, listingType: val('f-listing'), price: Number(val('f-price')), currency: 'MWK',
    district: val('f-district'), location: val('f-location'), description: val('f-description'),
    bedrooms: rooms ? Number(val('f-beds')) : 0, bathrooms: rooms ? Number(val('f-baths')) : 0, size: Number(val('f-size')),
    amenities: $$('#f-amenities input:checked').map(c => c.value), phone: val('f-phone'),
    images: [0, 1].map(n => state.photos[n]?.url || old?.images[n] || ''), updatedAt: now
  };
  let id;
  if (old) {
    if (old.category !== category) Object.assign(data, { extras: {}, type: '' });
    Object.assign(old, data); id = old.id;
  } else {
    id = 'AE-' + String(state.nextId++).padStart(3, '0');
    properties.push({ ...data, id, type: '', extras: {}, landlord: LANDLORDS[ME], createdAt: now, featured: false, status: 'Available', views: 0, landmarks: 'Nearby landmarks have not been supplied.' });
  }
  state.editingId = null; state.photos = [null, null];
  propertyForm.reset(); clearErrors(propertyForm);
  [1, 2].forEach(n => { $('#prev' + n).hidden = true; });
  toast(old ? `Saved for this session: ${id}` : `Published in this demo session: ${id}`);
  openPropertyDetails(id);
}

// 14. Utility functions
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function updateRelativeTime(iso) {
  const secs = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [name, size] of units) {
    const n = Math.floor(secs / size);
    if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}
const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const initials = name => esc(String(name).split(/\s+/).map(w => w[0] || '').slice(-2).join('').toUpperCase());

let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 3500);
}
function openModal(html) {
  $('#modal-body').innerHTML = html;
  if (!modal.open) modal.showModal();
}
let confirmAction = null;
function askConfirm(question, label, action) {
  confirmAction = action;
  openModal(`<h2>${esc(question)}</h2><div class="actions"><button type="button" class="btn btn-primary" data-confirm>${esc(label)}</button><button type="button" class="btn btn-line" data-close autofocus>Cancel</button></div>`);
}
function reportForm(what) {
  openModal(`<h2>Report ${esc(what)}</h2><p>Demonstration only. Nothing is sent.</p><div class="field"><label for="report-text">What is wrong?</label><textarea id="report-text" rows="4"></textarea><p class="error" id="err-report-text"></p></div>
    <div class="actions"><button type="button" class="btn btn-primary" data-send-report>Submit demo report</button><button type="button" class="btn btn-line" data-close>Cancel</button></div>`);
}

// Messaging state
const chat = { active: null, tab: 'all', query: '', attachment: null };

// Demo conversations
const msg = (senderId, text, createdAt, read = true) => ({ id: 'm' + Math.random().toString(36).slice(2), senderId, text, createdAt, read });
function conversation(id, propertyId, participantId, participantName, messages = [], ownerId = DEMO_OWNER) {
  const last = messages[messages.length - 1];
  return { id, ownerId, propertyId, participantId, participantName, participantAvatar: '', blocked: false, messages,
    lastMessage: last?.text || '', lastMessageAt: last?.createdAt || new Date().toISOString(),
    unreadCount: messages.filter(m => m.senderId !== ownerId && !m.read).length };
}
const conversations = [
  conversation('c1', 'AE-002', 'L-1', 'Demo Landlord A', [msg(DEMO_OWNER, 'Hello, is this villa still available?', daysAgo(1, 3)), msg('L-1', 'Sample reply: yes, viewing can be arranged.', daysAgo(0, 5), false)]),
  conversation('c2', 'AE-001', 'C-1', 'Demo Customer One', [msg('C-1', 'Sample enquiry: is the deposit negotiable?', daysAgo(0, 2), false)]),
  conversation('c3', 'AE-016', 'C-2', 'Demo Customer Two', [msg('C-2', 'Sample enquiry about the shop floor area.', daysAgo(3)), msg(DEMO_OWNER, 'It is about 60 square metres.', daysAgo(2))])
];
let nextConversation = 4;
const myConversations = () => conversations.filter(c => c.ownerId === ME);
const findConversation = id => myConversations().find(c => c.id === id);

// Unread message management
function updateUnreadCount() {
  const total = state.signedIn ? myConversations().filter(c => !c.blocked).reduce((n, c) => n + c.unreadCount, 0) : 0;
  $$('[data-unread]').forEach(b => { b.textContent = total; b.hidden = !total; b.setAttribute('aria-label', `${total} unread`); });
}

// Conversation rendering
function filterConversations() {
  const q = chat.query.toLowerCase();
  return myConversations()
    .filter(c => (chat.tab === 'all' || c.unreadCount) && (!q || `${c.participantName} ${find(c.propertyId)?.title} ${c.lastMessage}`.toLowerCase().includes(q)))
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}
function renderConversations() {
  const list = filterConversations();
  $('#conv-list').innerHTML = list.map(c => `<li><a class="conv ${c.unreadCount ? 'unread' : ''}" href="#/messages/${c.id}" aria-current="${c.id === chat.active}">
    <span class="avatar">${initials(c.participantName)}</span><div>
    <span class="line">${esc(c.participantName)} ${c.unreadCount ? `<span class="badge">${c.unreadCount}</span>` : ''}</span>
    <span class="line">${esc(find(c.propertyId)?.title)}</span>
    <span class="line muted">${c.blocked ? 'Blocked' : esc(c.lastMessage || 'No messages yet')}</span>
    <span class="line muted">${updateRelativeTime(c.lastMessageAt)}</span></div></a></li>`).join('')
    || '<li class="empty">No conversations here. Message a landlord from a property page.</li>';
}

// Message rendering
function renderMessages(c) {
  let day = '';
  $('#bubbles').innerHTML = c.messages.map(m => {
    const d = fmtDate(m.createdAt), out = m.senderId === ME;
    const sep = d !== day ? `<div class="date">${day = d}</div>` : '';
    let extra = '';
    if (m.attachment?.type === 'image') extra = `<img src="${esc(m.attachment.url)}" alt="Attached image preview"><em>Local preview, not uploaded</em>`;
    if (m.attachment?.type === 'property') { const p = find(m.attachment.id); extra = p ? `<a href="#/property/${p.id}">Property ${p.id}: ${esc(p.title)}</a>` : ''; }
    return `${sep}<div class="bubble ${out ? 'out' : ''}">${extra}${extra && m.text ? '<br>' : ''}${esc(m.text)}<small>${fmtTime(m.createdAt)}${out ? ', saved locally (demo)' : ''}</small></div>`;
  }).join('') || '<p class="empty">No messages yet. Write your enquiry below.</p>';
  $('#bubbles').scrollTop = $('#bubbles').scrollHeight;
  $$('#bubbles img').forEach(i => i.addEventListener('load', () => { $('#bubbles').scrollTop = $('#bubbles').scrollHeight; }));
}
function openConversation(id) {
  const c = findConversation(id);
  if (chat.active !== c?.id) { clearAttachment(); $('#msg-text').value = ''; }
  chat.active = c?.id || null;
  $('#msg').classList.toggle('open', !!c);
  $('#chat').hidden = !c; $('#no-chat').hidden = !!c; $('#msg-error').textContent = '';
  if (!c) return;
  c.messages.forEach(m => { m.read = true; });
  c.unreadCount = 0;
  const p = find(c.propertyId);
  $('#chat-head').innerHTML = `<a class="icon-btn back" href="#/messages" aria-label="Back to conversations">&#8249;</a><span class="avatar">${initials(c.participantName)}</span><strong>${esc(c.participantName)}</strong>
    <details class="options"><summary aria-label="Conversation options">&#8942;</summary><div class="menu">
    <a class="menu-item" href="#/property/${c.propertyId}">View property</a>
    <button type="button" class="menu-item" data-chat="profile">View profile</button>
    <button type="button" class="menu-item" data-chat="clear">Clear conversation</button>
    <button type="button" class="menu-item" data-chat="report">Report conversation</button>
    <button type="button" class="menu-item" data-chat="block">${c.blocked ? 'Unblock' : 'Block'} conversation</button></div></details>`;
  $('#chat-property').href = '#/property/' + c.propertyId;
  $('#chat-property').innerHTML = p ? `<img src="${esc(photo(p))}" alt=""><span><strong>${esc(p.title)}</strong><br>${priceText(p)}</span>` : 'Listing removed';
  $('#composer').hidden = c.blocked;
  if (c.blocked) $('#msg-error').textContent = 'You blocked this conversation. Unblock it from the options menu to write.';
  renderMessages(c);
}
function showMessages(id) {
  openConversation(id);
  renderConversations();
  updateUnreadCount();
}

// Sending messages
function clearAttachment() {
  chat.attachment = null;
  $('#attach-preview').innerHTML = '';
  $('#attach-file').value = '';
}
function setAttachment(a) {
  chat.attachment = a;
  $('.attach').open = false;
  $('#attach-preview').innerHTML = `${a.type === 'image' ? `<img src="${esc(a.url)}" alt="Selected attachment">` : 'Property reference ' + esc(a.id)} <button type="button" class="link" id="drop-attach">Remove</button> (not uploaded)`;
  $('#drop-attach').addEventListener('click', clearAttachment);
}
function sendMessage(e) {
  e?.preventDefault();
  const c = findConversation(chat.active);
  if (!c || c.blocked) return;
  const text = $('#msg-text').value.trim();
  if (!text && !chat.attachment) { $('#msg-error').textContent = 'Write a message before sending.'; return; }
  const m = msg(ME, text, new Date().toISOString());
  if (chat.attachment) m.attachment = chat.attachment;
  c.messages.push(m);
  c.lastMessage = text || (m.attachment.type === 'image' ? 'Image preview' : 'Property reference');
  c.lastMessageAt = m.createdAt;
  $('#msg-text').value = ''; $('#msg-error').textContent = '';
  clearAttachment(); renderMessages(c); renderConversations();
}
function chatAction(action) {
  const c = findConversation(chat.active);
  if (!c) return;
  $('.options').open = false;
  if (action === 'profile') openModal(`<h2>${esc(c.participantName)}</h2><p>Demo profile, unverified. Private contact details are not shown.</p><button type="button" class="btn btn-line" data-close>Close</button>`);
  if (action === 'report') reportForm('conversation');
  if (action === 'clear') askConfirm('Clear all messages in this conversation?', 'Clear messages', () => {
    Object.assign(c, { messages: [], lastMessage: '', unreadCount: 0 }); showMessages(c.id);
  });
  if (action === 'block') {
    const toggle = () => { c.blocked = !c.blocked; showMessages(c.id); };
    c.blocked ? toggle() : askConfirm('Block this conversation on this device?', 'Block', toggle);
  }
}

// Property enquiry integration
function createPropertyConversation(propertyId) {
  const p = find(propertyId);
  if (!p) return;
  if (!requireAuth('Sign in to message a landlord.')) return;
  if (p.landlord.id === ME) return;
  let c = myConversations().find(x => x.propertyId === p.id && x.participantId === p.landlord.id);
  if (!c) {
    c = conversation('c' + nextConversation++, p.id, p.landlord.id, p.landlord.name, [], ME);
    conversations.push(c);
  }
  go('#/messages/' + c.id);
}

// Messaging event listeners
function initMessaging() {
  $('#composer').addEventListener('submit', sendMessage);
  $('#conv-q').addEventListener('input', e => { chat.query = e.target.value; renderConversations(); });
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => {
    chat.tab = b.dataset.tab;
    $$('[data-tab]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    renderConversations();
  }));
  $('#attach-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      $('#msg-error').textContent = 'Choose a JPEG or PNG of 2 MB or less.'; return;
    }
    setAttachment({ type: 'image', url: URL.createObjectURL(file) });
  });
  const current = () => find(findConversation(chat.active)?.propertyId);
  $('#attach-photo').addEventListener('click', () => { const p = current(); if (p) setAttachment({ type: 'image', url: photo(p) }); });
  $('#attach-ref').addEventListener('click', () => { const p = current(); if (p) setAttachment({ type: 'property', id: p.id }); });
}

// 15. Event listeners
function initEvents() {
  window.addEventListener('hashchange', route);
  const header = $('#header');
  window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 8), { passive: true });
  $('#menu-btn').addEventListener('click', () => { drawer.showModal(); $('#menu-btn').setAttribute('aria-expanded', 'true'); });
  drawer.addEventListener('close', () => $('#menu-btn').setAttribute('aria-expanded', 'false'));
  [drawer, modal].forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  $('#search-btn').addEventListener('click', () => { go('#/explore'); setTimeout(() => $('#q').focus(), 50); });

  // One delegated listener for buttons that are rendered dynamically
  document.addEventListener('click', e => {
    const t = e.target.closest('a,button');
    if (!t) return;
    if (t.matches('[data-close]')) t.closest('dialog').close();
    if (t.closest('.drawer') && t.matches('a')) drawer.close();
    if (t.matches('[data-back]')) history.length > 1 ? history.back() : go('#/explore');
    if (t.dataset.copy) (navigator.clipboard?.writeText(t.dataset.copy) || Promise.reject()).then(() => toast('Reference copied.'), () => toast('Reference: ' + t.dataset.copy));
    if (t.dataset.save) toggleSave(t.dataset.save);
    if (t.dataset.view) viewingForm(t.dataset.view);
    if (t.dataset.sendView) saveViewing(t.dataset.sendView);
    if (t.dataset.share) shareProperty(t.dataset.share);
    if (t.dataset.cancel && requireAuth('Sign in to manage viewings.')) askConfirm('Cancel this viewing request?', 'Cancel request', () => {
      viewings.splice(viewings.findIndex(v => v.id === t.dataset.cancel), 1); renderViewings();
    });
    if (t.dataset.message) createPropertyConversation(t.dataset.message);
    if (t.dataset.remove) removeProperty(t.dataset.remove);
    if (t.dataset.report) reportForm(t.dataset.report);
    if (t.dataset.chat) chatAction(t.dataset.chat);
    if (t.matches('[data-confirm]')) { modal.close(); confirmAction?.(); }
    if (t.matches('[data-send-report]')) {
      if (!$('#report-text').value.trim()) setError('report-text', 'Describe the problem.');
      else { modal.close(); toast('Demo only: your report was not sent.'); }
    }
    if (t.matches('[data-demo-login]')) { e.preventDefault(); openAuth('signIn'); } // no demo bypass
  });

  $('#hero-search').addEventListener('submit', e => {
    e.preventDefault();
    state.filters = { ...EMPTY_FILTERS, ...Object.fromEntries(new FormData(e.target)) };
    go('#/explore');
  });
  filtersForm.addEventListener('input', () => {
    state.filters = { ...EMPTY_FILTERS, ...Object.fromEntries(new FormData(filtersForm)) };
    renderProperties();
  });
  filtersForm.addEventListener('submit', e => e.preventDefault());
  $('#clear').addEventListener('click', () => {
    state.filters = { ...EMPTY_FILTERS };
    history.replaceState(null, '', '#/explore');
    syncFilterForm(); renderProperties();
  });

  $('#f-amenities').innerHTML = AMENITIES.map(a => `<label class="check"><input type="checkbox" value="${a}"> ${a}</label>`).join('');
  $('#f-category').addEventListener('change', toggleRooms);
  [0, 1].forEach(n => $('#photo' + (n + 1)).addEventListener('change', e => choosePhoto(n, e.target.files[0])));
  propertyForm.addEventListener('submit', submitProperty);

  $('#signin-form').addEventListener('submit', e => {
    e.preventDefault();
    openAuth('signIn');
  });
  $('#register-form').addEventListener('submit', e => {
    e.preventDefault();
    const terms = $('#r-terms');
    if (terms && !check([['r-terms', terms.checked, 'Accept the terms to continue.']])) return;
    openAuth('signUp');
  });
}

// Authentication (Clerk)
const AUTH_ERROR = 'Sign-in could not load. Check your connection and refresh the page.';
const AUTH_LOADING = '<div class="empty"><h1>Checking your account</h1><p>Please wait a moment.</p></div>';

const viewOf = selector => $(selector)?.closest('.view')?.id.replace('view-', '');
const authViews = () => [viewOf('#signin-form'), viewOf('#register-form'), viewOf('#reset-form')].filter(Boolean);

/* Clerk replaces the demo email and password boxes. This hides them without editing the HTML. */
function prepareAuthForms() {
  $$('#signin-form input, #register-form input, #reset-form input').forEach(input => {
    if (input.id === 'r-terms' || ['submit', 'button', 'hidden'].includes(input.type)) return;
    let box = input.closest('.field') || input.closest('label') || input;
    if (box.querySelector('button[type="submit"], button:not([type]), input[type="submit"]')) box = input;
    box.style.display = 'none';
    input.disabled = true;
    const label = input.id && $(`label[for="${input.id}"]`);
    if (label) label.style.display = 'none';
    const toggle = input.nextElementSibling; // the "Show password" button
    if (toggle?.matches('button.link')) toggle.style.display = 'none';
  });
  $$('[data-demo-login]').forEach(b => { if (/demo/i.test(b.textContent)) b.style.display = 'none'; });
}

function requireAuth(message) {
  if (state.signedIn) return true;
  if (!state.authReady) { toast(state.authError ? AUTH_ERROR : 'Still checking your sign-in. Try again in a moment.'); return false; }
  toast(message);
  openAuth('signIn');
  return false;
}

function openAuth(mode) {
  if (!state.authReady) return toast(state.authError ? AUTH_ERROR : 'Sign-in is still loading. Try again in a moment.');
  if (state.signedIn) return go('#/profile');
  // Open dialogs sit above everything else, so close them before Clerk's window opens
  [drawer, modal, $('#welcome')].forEach(d => { if (d?.open) d.close(); });
  const name = location.hash.slice(2).split(/[/?]/)[0];
  const stay = location.hash.startsWith('#/') && name && !authViews().includes(name);
  const url = location.origin + location.pathname + (stay ? location.hash : '#/profile');
  const options = { forceRedirectUrl: url, signUpForceRedirectUrl: url, signInForceRedirectUrl: url };
  try {
    if (mode === 'signUp') window.Clerk.openSignUp(options);
    else window.Clerk.openSignIn(options);
  } catch (error) {
    console.error('Clerk could not open:', error);
    toast('Could not open the sign-in window. Refresh and try again.');
  }
}

async function signOut() {
  if (!state.authReady) return toast(AUTH_ERROR);
  const button = $('#signout');
  if (button) button.disabled = true;
  try {
    await window.Clerk.signOut({ redirectUrl: location.origin + location.pathname + '#/home' });
    syncUser(window.Clerk.user);
    toast('You are signed out.');
  } catch (error) {
    console.error('Sign-out failed:', error);
    if (button) button.disabled = false;
    toast('Sign-out failed. Check your connection and try again.');
  }
}

async function updateName(e) {
  e.preventDefault();
  const name = $('#p-name').value.trim();
  if (!name) return toast('Enter a display name.');
  if (!requireAuth('Sign in to update your name.')) return;
  const [firstName, ...rest] = name.split(/\s+/);
  try {
    await window.Clerk.user.update({ firstName, lastName: rest.join(' ') });
    syncUser(window.Clerk.user);
    toast('Name updated.');
  } catch (error) {
    console.error('Name update failed:', error);
    toast(error?.errors?.[0]?.longMessage || 'Name could not be updated.');
  }
}

/* Removes one account's private screen content before another person uses this tab. */
function clearAccountScreens() {
  state.saved = new Set();
  state.editingId = null; state.photos = [null, null];
  propertyForm.reset(); clearErrors(propertyForm);
  [1, 2].forEach(n => { $('#prev' + n).hidden = true; });
  $('#form-title').textContent = 'Add property';
  $('#publish').textContent = 'Publish listing';
  $('#form-status').textContent = '';
  chat.active = null; chat.query = ''; clearAttachment();
  $('#conv-q').value = ''; $('#msg-text').value = '';
  ['#profile', '#dashboard', '#viewings', '#saved', '#conv-list', '#bubbles', '#chat-head'].forEach(id => { $(id).innerHTML = ''; });
  confirmAction = null;
  if (modal.open) modal.close();
}

/* Copies the Clerk user into the app state. Safe to call many times. */
function syncUser(user) {
  const firstLoad = !state.authReady;
  const email = user?.primaryEmailAddress?.emailAddress || '';
  const next = user
    ? { id: user.id, name: user.fullName || user.username || email.split('@')[0] || 'Androva user', email }
    : { id: '', name: '', email: '' };
  if (!firstLoad && next.id === state.user.id && next.name === state.user.name && next.email === state.user.email) return;

  if (state.user.id && state.user.id !== next.id) clearAccountScreens();
  state.authReady = true;
  state.authError = false;
  state.signedIn = !!user;
  state.user = next;
  ME = next.id;
  if (user) {
    const since = String(new Date(user.createdAt || Date.now()).getFullYear());
    LANDLORDS[ME] = Object.assign(LANDLORDS[ME] || { id: ME, bio: 'Landlord profile.', since }, { name: next.name });
    if ($('#welcome').open) $('#welcome').close();
  }
  refreshAuthUI();
}

function refreshAuthUI() {
  updateUnreadCount();
  if (location.hash && !location.hash.startsWith('#/')) return;
  const [name, id] = location.hash.slice(2).split('?')[0].split('/');
  // Public pages are updated in place, so scrolling and open dialogs are not disturbed
  if (!name || name === 'home') renderHome();
  else if (name === 'property') renderPropertyDetails(id);
  else if (name !== 'explore') route();
}

async function initAuth() {
  // The Clerk scripts use "defer", so wait until the page has finished loading
  if (document.readyState !== 'complete') await new Promise(done => window.addEventListener('load', done, { once: true }));
  const fail = error => {
    console.error('Clerk failed to load:', error);
    state.authError = true;
    refreshAuthUI();
    toast(AUTH_ERROR);
  };
  const slow = setTimeout(() => fail(new Error('Timed out')), 20000);
  try {
    if (!window.Clerk || !window.__internal_ClerkUICtor) throw new Error('Clerk scripts are missing or blocked');
    await window.Clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
    clearTimeout(slow);
    window.Clerk.addListener(({ user }) => { if (user !== undefined) syncUser(user); });
    syncUser(window.Clerk.user);
  } catch (error) {
    clearTimeout(slow);
    fail(error);
  }
}

// 16. Application initialization
function init() {
  initEvents();
  initMessaging();
  initExtras();
  prepareAuthForms(); // after initExtras, which adds the "Show password" buttons
  renderCommunity();
  renderCategories();
  initHero();
  updateUnreadCount();
  route();
  showWelcome();
  initAuth();
}
init();
