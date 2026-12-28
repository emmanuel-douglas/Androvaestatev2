// General interface: shared helpers, routing, menu, modals, hero, header.

export const $ = id => document.getElementById(id);

// Builds elements safely: user text is never treated as HTML
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

// Older records may use another currency; new listings are always MWK
export const money = (value, currency) =>
  `${!currency || currency === 'MWK' ? 'MK' : currency} ${Number(value).toLocaleString('en-GB')}`;
export const dateTime = value => new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
export const emptyState = (message, action) => el('div', { class: 'empty' }, el('p', {}, message), action);
export const errorState = (error, retry) => el('div', { class: 'empty', role: 'alert' },
  el('p', {}, error.message), retry && el('button', { type: 'button', class: 'btn btn-outline', onclick: retry }, 'Try again'));
export const skeletons = (count = 4) => Array.from({ length: count }, () => el('div', { class: 'skeleton', 'aria-hidden': 'true' }));

let toastTimer;
export function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4000);
}

// Runs a button action once at a time and reports failures
export async function busy(button, task) {
  if (button.disabled) return;
  button.disabled = true;
  try { await task(); } catch (error) { toast(error.message); }
  finally { button.disabled = false; }
}

export function openModal(title, content) {
  $('modal-title').textContent = title;
  $('modal-body').replaceChildren(content);
  if (!$('modal').open) $('modal').showModal();
}
export const closeModal = () => { if ($('modal').open) $('modal').close(); };

// ---------- Session and routing ----------
export const session = { ready: false, user: null };
const routes = new Map();
export const register = (name, options) => routes.set(name, options);
export const go = hash => { location.hash = hash; };

const VIEW_FOR = { '': 'home', property: 'property', messages: 'messages', profile: 'account', saved: 'account',
  viewings: 'account', dashboard: 'dashboard', publish: 'publish', edit: 'publish', settings: 'settings',
  verify: 'verify', about: 'about', contact: 'contact', privacy: 'privacy', terms: 'terms', 'sign-in': 'auth', 'sign-up': 'auth' };
const PROTECTED = ['messages', 'profile', 'saved', 'viewings', 'dashboard', 'publish', 'edit', 'settings'];
let leave = null;
let previousPath = null;

export function renderRoute() {
  const path = location.hash.replace(/^#\/?/, '');
  const [name, id] = path.split('/');
  const gated = PROTECTED.includes(name) && !session.user;
  const view = gated ? 'auth' : VIEW_FOR[name] || 'home';

  leave?.();
  leave = null;
  closeMenu();
  closeModal();
  document.querySelectorAll('[data-view]').forEach(s => { s.hidden = s.dataset.view !== view; });
  document.body.dataset.page = view;
  document.querySelectorAll('[data-nav]').forEach(a => {
    if (a.dataset.nav === (name || 'home')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (path !== previousPath) window.scrollTo(0, 0);
  previousPath = path;

  if (view === 'auth') {
    $('auth-note').textContent = session.ready
      ? 'You need an account to save, publish, message and request viewings.'
      : 'Checking your session…';
    return;
  }
  const route = routes.get(VIEW_FOR[name] ? name : '');
  const cleanup = route?.(id);
  leave = typeof cleanup === 'function' ? cleanup : null; // async views return a promise
}

// ---------- Side menu ----------
function openMenu() {
  $('drawer').inert = false;
  $('drawer').classList.add('open');
  $('drawer').setAttribute('aria-hidden', 'false');
  $('overlay').hidden = false;
  $('menu-open').setAttribute('aria-expanded', 'true');
  $('main').inert = true;
  $('menu-close').focus();
}
function closeMenu() {
  if (!$('drawer').classList.contains('open')) return;
  $('drawer').classList.remove('open');
  $('drawer').setAttribute('aria-hidden', 'true');
  $('drawer').inert = true;
  $('overlay').hidden = true;
  $('menu-open').setAttribute('aria-expanded', 'false');
  $('main').inert = false;
  $('menu-open').focus();
}

// ---------- Hero rotation ----------
function startHero() {
  const layers = [$('hero-a'), $('hero-b')];
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, front = 0, misses = 0;
  function show() {
    if (misses >= 10) return; // no photos supplied: keep the fallback
    const next = new Image();
    const src = `images/hero${(index % 10) + 1}.webp`;
    index += 1;
    next.onload = () => {
      misses = 0;
      const back = 1 - front;
      layers[back].src = src;
      layers[back].hidden = false;
      layers[back].classList.add('active');
      layers[front].classList.remove('active');
      front = back;
    };
    next.onerror = () => { misses += 1; show(); };
    next.src = src;
  }
  show();
  setInterval(() => { if (!still.matches && !document.hidden && document.body.dataset.page === 'home') show(); }, 5000);
}

function init() {
  $('year').textContent = new Date().getFullYear();
  $('menu-open').addEventListener('click', openMenu);
  $('menu-close').addEventListener('click', closeMenu);
  $('overlay').addEventListener('click', closeMenu);
  $('drawer').addEventListener('click', e => { if (e.target.closest('a, button')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  $('modal-close').addEventListener('click', closeModal);
  $('skip-link').addEventListener('click', e => { e.preventDefault(); $('main').focus(); });
  $('to-top').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => go('#/')));

  $('header-search').addEventListener('click', () => {
    go('#/');
    setTimeout(() => { $('f-q').focus(); $('search').scrollIntoView({ behavior: 'smooth' }); }, 50);
  });

  $('buy-sell').addEventListener('click', () => openModal('Buy/Sell', el('div', { class: 'actions' },
    el('button', { type: 'button', class: 'btn', onclick: () => { closeModal(); go('#/'); setTimeout(() => $('listings').scrollIntoView(), 50); } }, 'Find a property'),
    el('button', { type: 'button', class: 'btn btn-outline', onclick: () => { closeModal(); go('#/publish'); } }, 'List a property'))));

  window.addEventListener('scroll', () => {
    $('header').classList.toggle('small', window.scrollY > 24);
    $('search').classList.toggle('stuck', window.scrollY > $('hero').offsetHeight - 80);
  }, { passive: true });

  window.addEventListener('hashchange', renderRoute);
  startHero();
  renderRoute();
}

document.addEventListener('DOMContentLoaded', init);
