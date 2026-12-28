// Clerk in the browser: loading, sign in/up/out and session changes.
import { api, setTokenProvider } from './api.js';
import { $, session, renderRoute, toast, go } from './script.js';

let clerk = null;
let problem = 'Sign-in is still loading. Try again in a moment.';

const loadScript = (src, attributes = {}) => new Promise((resolve, reject) => {
  const script = document.createElement('script');
  Object.entries(attributes).forEach(([k, v]) => script.setAttribute(k, v));
  script.crossOrigin = 'anonymous';
  script.src = src;
  script.onload = resolve;
  script.onerror = () => reject(new Error('Sign-in could not load. Check your connection.'));
  document.head.append(script);
});

function update() {
  const user = clerk?.user || null;
  const changed = !session.ready || session.user?.id !== user?.id;
  session.ready = true;
  session.user = user;
  document.querySelectorAll('[data-when="signed-in"]').forEach(n => { n.hidden = !user; });
  document.querySelectorAll('[data-when="signed-out"]').forEach(n => { n.hidden = Boolean(user); });
  if (changed) {
    renderRoute();
    document.dispatchEvent(new CustomEvent('androva:auth'));
  }
}

export function requireSignIn() {
  if (session.user) return true;
  if (clerk) clerk.openSignIn(); else toast(problem);
  return false;
}

async function start() {
  try {
    const { clerkPublishableKey: key } = await api('config');
    if (!key) throw new Error('Sign-in is not configured yet.');
    const domain = atob(key.split('_')[2]).slice(0, -1); // Clerk Frontend API host
    await loadScript(`https://${domain}/npm/@clerk/ui@1/dist/ui.browser.js`);
    await loadScript(`https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, { 'data-clerk-publishable-key': key });
    await window.Clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
    clerk = window.Clerk;
    setTokenProvider(async () => (await clerk.session?.getToken()) || null);
    clerk.addListener(update);
  } catch (error) {
    problem = error.message;
    console.warn(error.message);
  }
  update();
}

document.addEventListener('click', async event => {
  const action = event.target.closest('[data-auth]')?.dataset.auth;
  if (!action) return;
  if (!clerk) return toast(problem);
  if (action === 'sign-in') clerk.openSignIn();
  if (action === 'sign-up') clerk.openSignUp();
  if (action === 'account') clerk.openUserProfile();
  if (action === 'sign-out') { await clerk.signOut(); go('#/'); toast('Signed out'); }
});

document.addEventListener('DOMContentLoaded', start);
