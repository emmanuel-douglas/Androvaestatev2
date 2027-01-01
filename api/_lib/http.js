// Shared request wrapper: method check, JSON shape, safe errors.
export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function handler(method, fn) {
  return async function (req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method !== method) {
        res.setHeader('Allow', method);
        throw new ApiError(405, 'Method not allowed.');
      }
      const data = await fn(req, res);
      if (!res.writableEnded) res.status(method === 'POST' ? 201 : 200).json({ success: true, data: data ?? {} });
    } catch (error) {
      const known = error instanceof ApiError;
      if (!known) console.error(error); // details stay in the Vercel function logs
      res.status(known ? error.status : 500)
        .json({ success: false, error: known ? error.message : 'Something went wrong. Please try again.' });
    }
  };
}
