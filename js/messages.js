// Private conversations. Updates by polling, not realtime.
import { api } from './api.js';
import { $, el, toast, busy, go, register, session, emptyState, errorState, skeletons, openModal, closeModal, dateTime } from './script.js';

let current = null;
let signature = '';
const photoCache = new Map();

export const avatar = (name, src) => (src
  ? el('img', { class: 'avatar', src, alt: '' })
  : el('span', { class: 'avatar', 'aria-hidden': 'true' }, (name || '?').slice(0, 1).toUpperCase()));

export function contactOwner(property) {
  const text = el('textarea', { rows: 4, maxlength: 2000 });
  const send = el('button', { type: 'button', class: 'btn' }, 'Send message');
  send.addEventListener('click', () => busy(send, async () => {
    const result = await api('messages/send', { method: 'POST', body: { propertyId: property.id, body: text.value } });
    closeModal();
    go(`#/messages/${result.conversationId}`);
  }));
  openModal('Contact owner', el('div', { class: 'form' }, el('label', {}, `Message about ${property.title}`, text), send));
}

function setUnread(items) {
  const total = items.reduce((sum, c) => sum + c.unread, 0);
  document.querySelectorAll('[data-unread]').forEach(b => { b.hidden = !total; b.textContent = total > 99 ? '99+' : total; });
}

async function loadInbox(quiet = false) {
  const list = $('conversation-list');
  const q = $('conversation-search').value.trim();
  if (!quiet) list.replaceChildren(...skeletons(3));
  try {
    const { items } = await api(`messages/conversations?q=${encodeURIComponent(q)}`);
    if (!q) setUnread(items);
    list.replaceChildren(...items.map(c => el('a', { class: 'conversation', href: `#/messages/${c.id}`, 'aria-current': c.id === current ? 'true' : null },
      avatar(c.other_name, c.other_image),
      el('span', { class: 'grow' }, el('strong', {}, c.other_name),
        c.property_title && el('small', {}, c.property_title),
        el('span', { class: 'preview' }, c.last_body || 'Photo')),
      el('span', { class: 'meta' }, el('small', {}, dateTime(c.last_at)), c.unread > 0 && el('span', { class: 'badge' }, String(c.unread))))));
    if (!items.length) list.replaceChildren(emptyState(q ? 'No conversations match your search.' : 'No conversations yet.'));
  } catch (error) {
    if (!quiet) list.replaceChildren(errorState(error, () => loadInbox()));
  }
}

// Photos need the sign-in token, so they are fetched and shown from memory
function attachment(id) {
  const image = el('img', { alt: 'Attached photo', class: 'attached' });
  if (!photoCache.has(id)) photoCache.set(id, api(`messages/attachment?id=${id}`, { blob: true }).then(b => URL.createObjectURL(b)));
  photoCache.get(id).then(url => { image.src = url; }).catch(() => { photoCache.delete(id); image.alt = 'Photo could not be loaded'; });
  return image;
}

async function action(name) {
  await api('messages/actions', { method: 'POST', body: { conversationId: current, action: name } });
  closeModal();
  toast({ clear: 'Conversation cleared', block: 'User blocked', unblock: 'User unblocked' }[name]);
  if (name === 'clear') go('#/messages');
  else { signature = ''; loadThread(current); }
}

function options(conversation) {
  const button = (label, run) => el('button', { type: 'button', class: 'btn btn-outline', onclick: e => busy(e.currentTarget, run) }, label);
  openModal('Conversation options', el('div', { class: 'actions' },
    button('Clear conversation', () => action('clear')),
    button(conversation.blocked ? 'Unblock user' : 'Block user', () => action(conversation.blocked ? 'unblock' : 'block')),
    button('Report user', async () => reportUser())));
}

function reportUser() {
  const reason = el('textarea', { rows: 4, maxlength: 1000 });
  const send = el('button', { type: 'button', class: 'btn', onclick: e => busy(e.currentTarget, async () => {
    await api('reports', { method: 'POST', body: { conversationId: current, reason: reason.value } });
    closeModal();
    toast('Report sent');
  }) }, 'Send report');
  openModal('Report user', el('div', { class: 'form' }, el('label', {}, 'What happened?', reason), send));
}

async function loadThread(id, quiet = false) {
  const box = $('bubbles');
  if (!quiet) { signature = ''; $('thread-head').replaceChildren(); box.replaceChildren(...skeletons(3)); }
  try {
    const { conversation: c, messages } = await api(`messages/list?conversationId=${encodeURIComponent(id)}`);
    if (current !== id) return;
    const next = JSON.stringify([c.blocked, messages.map(m => m.id)]);
    if (next === signature) return; // nothing new
    signature = next;
    $('thread-head').replaceChildren(
      el('a', { class: 'back', href: '#/messages' }, 'Back'),
      avatar(c.other_name, c.other_image),
      el('span', { class: 'grow' }, el('strong', {}, c.other_name),
        c.property_id && el('a', { href: `#/property/${c.property_id}` }, c.property_title)),
      el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Conversation options', onclick: () => options(c) }, '⋯'));
    box.replaceChildren(...messages.map(m => el('div', { class: m.mine ? 'bubble mine' : 'bubble' },
      m.attachment_id && attachment(m.attachment_id),
      m.attachment_url && el('img', { src: m.attachment_url, alt: 'Attached photo', class: 'attached' }), m.body && el('p', {}, m.body), el('small', {}, dateTime(m.created_at)))));
    if (!messages.length) box.replaceChildren(emptyState('Start the conversation.'));
    box.scrollTop = box.scrollHeight;
  } catch (error) {
    if (!quiet && current === id) box.replaceChildren(errorState(error, () => loadThread(id)));
  }
}

function clearAttachment() {
  $('attach').value = '';
  $('attach-name').hidden = true;
}

async function send() {
  const file = $('attach').files[0];
  const text = $('message-input').value.trim();
  const id = current;
  if (!id || (!text && !file)) return;
  if (file && file.size > 2 * 1024 * 1024) return toast('The photo is larger than 2 MB.');
  await busy($('message-send'), async () => {
    let body = { conversationId: id, body: text };
    if (file) {
      body = new FormData();
      body.append('conversationId', id);
      body.append('body', text);
      body.append('image', file);
    }
    await api('messages/send', { method: 'POST', body });
    $('message-input').value = '';
    clearAttachment();
    await loadThread(id, true);
    loadInbox(true);
  });
}

register('messages', id => {
  current = id || null;
  $('message-input').value = '';
  clearAttachment();
  $('thread').hidden = !id;
  $('inbox').classList.toggle('has-thread', Boolean(id));
  loadInbox();
  if (id) loadThread(id);
  const timer = setInterval(() => {
    if (document.hidden) return;
    if (current) loadThread(current, true);
    loadInbox(true);
  }, 10000);
  return () => { clearInterval(timer); current = null; };
});

async function checkUnread() {
  if (!session.user || document.hidden) return;
  try { setUnread((await api('messages/conversations')).items); } catch { /* badge is optional */ }
}

document.addEventListener('androva:auth', () => { if (session.user) checkUnread(); else setUnread([]); });
setInterval(checkUnread, 60000);

document.addEventListener('DOMContentLoaded', () => {
  let timer;
  $('conversation-search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => loadInbox(true), 300); });
  $('message-send').addEventListener('click', send);
  $('message-input').addEventListener('keydown', e => { if (e.key === 'Enter' && e.ctrlKey) send(); });
  $('attach').addEventListener('change', () => {
    const file = $('attach').files[0];
    $('attach-name').hidden = !file;
    $('attach-name').textContent = file ? `Photo ready: ${file.name}` : '';
  });
});
