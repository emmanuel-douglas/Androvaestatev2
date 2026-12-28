// Viewing requests: create, list, cancel and respond.
import { api } from './api.js';
import { el, toast, busy, emptyState, errorState, skeletons, openModal, closeModal, dateTime } from './script.js';

export function openViewingForm(property) {
  const day = el('input', { type: 'date' });
  const time = el('input', { type: 'time' });
  const note = el('textarea', { rows: 3, maxlength: 500 });
  const send = el('button', { type: 'button', class: 'btn' }, 'Request viewing');
  send.addEventListener('click', () => busy(send, async () => {
    if (!day.value || !time.value) throw new Error('Choose a date and time.');
    const scheduledFor = new Date(`${day.value}T${time.value}`).toISOString();
    const result = await api('viewings/create', { method: 'POST', body: { propertyId: property.id, scheduledFor, note: note.value } });
    closeModal();
    toast(result.emailSent ? 'Requested. The owner was emailed.' : 'Request saved. No email was sent.');
  }));
  openModal('Request viewing', el('div', { class: 'form' },
    el('label', {}, 'Date', day), el('label', {}, 'Time', time), el('label', {}, 'Note (optional)', note), send));
}

// role: "mine" for requests I made, "owner" for requests on my listings
export async function renderViewings(box, role = 'mine') {
  box.replaceChildren(...skeletons(2));
  const reload = () => renderViewings(box, role);
  const act = (label, path, body) => el('button', { type: 'button', class: 'btn btn-outline', onclick: e => busy(e.currentTarget, async () => {
    await api(path, { method: 'PATCH', body });
    toast('Viewing updated');
    await reload();
  }) }, label);
  try {
    const { items } = await api(`viewings/list?role=${role}`);
    box.replaceChildren(...items.map(v => el('article', { class: 'row-card' },
      el('div', {},
        el('a', { href: `#/property/${v.property_id}` }, v.title),
        el('p', {}, `${dateTime(v.scheduled_for)}, ${v.location}`),
        role === 'owner' && el('p', {}, `Requested by ${v.requester_name}`),
        v.note && el('p', { class: 'hint' }, v.note),
        el('span', { class: `status ${v.status}` }, v.status)),
      el('div', { class: 'actions' },
        role === 'mine' && ['pending', 'confirmed'].includes(v.status) && act('Cancel request', `viewings/cancel?id=${v.id}`),
        role === 'owner' && v.status === 'pending' && [
          act('Confirm', `viewings/respond?id=${v.id}`, { status: 'confirmed' }),
          act('Decline', `viewings/respond?id=${v.id}`, { status: 'declined' })]))));
    if (!items.length) box.replaceChildren(emptyState('No viewing requests yet.'));
  } catch (error) {
    box.replaceChildren(errorState(error, reload));
  }
}
