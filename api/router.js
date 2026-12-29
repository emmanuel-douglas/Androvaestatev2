// The only Vercel Function. It sends each /api/... address to the existing handler.
import { routes } from '../worker/index.js';
import { run } from '../worker/adapter.js';

async function dispatch(request) {
  const url = new URL(request.url);
  const name = url.searchParams.get('__route'); // added by vercel.json
  const handler = routes.get(name ? `/api/${name}` : url.pathname);
  if (!handler) return Response.json({ success: false, error: 'Not found.' }, { status: 404 });
  return run(handler, request);
}

export const GET = dispatch;
export const POST = dispatch;
export const PUT = dispatch;
export const PATCH = dispatch;
export const DELETE = dispatch;
