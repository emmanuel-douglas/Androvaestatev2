// Profile, saved properties, my viewings and the landlord dashboard.
import { api } from './api.js';
import { $, el, toast, busy, register, emptyState, errorState, skeletons, money, openModal, closeModal } from './script.js';
import { propertyCard } from './properties.js';
import { renderViewings } from './viewings.js';
import { avatar } from './messages.js';

async function load(box, task, render) {
  box.replaceChildren(...skeletons(2));
  try { render(await task()); }
  catch (error) { box.replaceChildren(errorState(error, () => load(box, task, render))); }
}

function showAccount() {
  const box = $('account-content');
  const view = el('div');
  box.replaceChildren(view);
  load(view, () => api('profile/get'), ({ profile: p }) => {
    const name = el('input', { value: p.name, maxlength: 80 });
    const phone = el('input', { value: p.phone, type: 'tel', maxlength: 20 });
    const bio = el('textarea', { rows: 3, maxlength: 500 }, p.bio);
    const save = el('button', { type: 'button', class: 'btn' }, 'Save profile');
    save.addEventListener('click', () => busy(save, async () => {
      await api('profile/update', { method: 'PATCH', body: { name: name.value, phone: phone.value, bio: bio.value } });
      toast('Profile saved');
      showAccount();
    }));
    view.replaceChildren(
      el('div', { class: 'profile-head' }, avatar(p.name, p.imageUrl),
        el('div', {}, el('h1', {}, p.name), el('p', {}, p.email || ''),
          el('p', {}, p.isVerified ? '✓ Verified account' : 'Not verified'))),
      el('div', { class: 'form' }, el('label', {}, 'Name', name), el('label', {}, 'Phone', phone), el('label', {}, 'About you', bio), save),
      el('div', { class: 'actions' },
        el('a', { class: 'btn btn-outline', href: '#/settings' }, 'Settings'),
        el('button', { type: 'button', class: 'btn btn-outline', 'data-auth': 'sign-out' }, 'Sign out')));
  });
}

function showSaved() {
  const box = el('div', { class: 'bento' });
  $('account-content').replaceChildren(el('h1', {}, 'Saved properties'), box);
  load(box, () => api('properties/saved'), ({ items }) => {
    box.replaceChildren(...items.map(propertyCard));
    if (!items.length) box.replaceChildren(emptyState("You haven't saved any properties yet."));
  });
}

function showViewings() {
  const box = el('div');
  $('account-content').replaceChildren(el('h1', {}, 'My viewings'), box);
  renderViewings(box, 'mine');
}

// Performance graph drawn from real daily view counts
function graph(daily) {
  if (!daily.some(d => d.views)) return emptyState('No views recorded in the last 14 days.');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 280 100');
  svg.setAttribute('class', 'graph');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Daily views: ${daily.map(d => `${d.day}: ${d.views}`).join(', ')}`);
  const max = Math.max(...daily.map(d => d.views));
  daily.forEach((d, i) => {
    const bar = document.createElementNS(ns, 'rect');
    const height = (d.views / max) * 95;
    Object.entries({ x: i * 20 + 3, y: 100 - height, width: 14, height, rx: 2 }).forEach(([k, v]) => bar.setAttribute(k, v));
    const title = document.createElementNS(ns, 'title');
    title.textContent = `${d.day}: ${d.views}`;
    bar.append(title);
    svg.append(bar);
  });
  return el('figure', {}, svg, el('figcaption', { class: 'hint' }, `Views per day, last 14 days. Highest: ${max}.`));
}

function confirmDelete(p) {
  const yes = el('button', { type: 'button', class: 'btn' }, 'Delete property');
  yes.addEventListener('click', () => busy(yes, async () => {
    await api(`properties/delete?id=${p.id}`, { method: 'DELETE' });
    closeModal();
    toast('Property deleted');
    showDashboard();
  }));
  openModal('Delete this property?', el('div', { class: 'form' },
    el('p', {}, `"${p.title}" and its photos will be permanently removed.`), yes));
}

function showDashboard() {
  const box = $('dashboard-content');
  load(box, () => api('profile/get?view=dashboard'), ({ profile, stats, daily, listings }) => {
    const requests = el('div');
    box.replaceChildren(
      el('p', {}, `${profile.name}. ${profile.isVerified ? '✓ Verified' : 'Not verified'}`),
      el('h2', {}, 'Overview'),
      el('dl', { class: 'stats' }, [['Listings', stats.listings], ['Active', stats.active], ['Views', stats.views],
        ['Saves', stats.saves], ['Pending viewings', stats.pending]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, String(v))))),
      el('h2', {}, 'Performance'), graph(daily),
      el('h2', {}, 'My Listings'),
      listings.length
        ? el('div', {}, listings.map(p => el('article', { class: 'row-card' },
            p.images[0] && el('img', { src: p.images[0], alt: '' }),
            el('div', { class: 'grow' }, el('a', { href: `#/property/${p.id}` }, p.title),
              el('p', {}, `${money(p.price, p.currency)}, ${p.view_count} views`), el('span', { class: `status ${p.status}` }, p.status)),
            el('div', { class: 'actions' },
              el('a', { class: 'btn btn-outline', href: `#/edit/${p.id}` }, 'Edit'),
              el('button', { type: 'button', class: 'link', onclick: () => confirmDelete(p) }, 'Delete')))))
        : emptyState("You haven't published any properties yet."),
      el('h2', {}, 'Viewing requests'), requests);
    renderViewings(requests, 'owner');
  });
}

register('profile', showAccount);
register('saved', showSaved);
register('viewings', showViewings);
register('dashboard', showDashboard);
