// Lets the handler files in api/ (req, res) run inside a Cloudflare Worker.
const MAX_REQUEST = 3 * 1024 * 1024;
const json = (status, error) => Response.json({ success: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function run(handler, request) {
  const req = {
    method: request.method,
    headers: Object.fromEntries(request.headers),
    query: Object.fromEntries(new URL(request.url).searchParams),
    body: undefined,
    form: undefined
  };
  if (Number(req.headers['content-length'] || 0) > MAX_REQUEST) return json(413, 'The upload is too large.');
  if (request.body) {
    try {
      if (req.headers['content-type']?.startsWith('multipart/form-data')) req.form = await request.formData();
      else req.body = await request.text();
    } catch {
      return json(400, 'Invalid request.');
    }
  }

  const headers = new Headers({ 'X-Content-Type-Options': 'nosniff' });
  let status = 200;
  let payload = null;
  const res = {
    writableEnded: false,
    setHeader(name, value) { headers.set(name, value); },
    status(code) { status = code; return res; },
    json(data) { headers.set('Content-Type', 'application/json'); return res.end(JSON.stringify(data)); },
    end(data) { payload = data ?? null; res.writableEnded = true; return res; }
  };
  await handler(req, res);
  return new Response(payload, { status, headers });
}
