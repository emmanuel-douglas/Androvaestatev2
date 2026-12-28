// Every request to our backend goes through here. No secrets belong in this file.
let getToken = async () => null;
export const setTokenProvider = provider => { getToken = provider; };

export async function api(path, { method = 'GET', body, blob = false } = {}) {
  const headers = {};
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const form = body instanceof FormData; // the browser sets the type for file uploads
  if (body && !form) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`/api/${path}`, { method, headers, body: form ? body : body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  if (blob && response.ok) return response.blob();

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    const error = new Error(result?.error || `The service is unavailable (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result.data;
}
