# Androva Estate V2
Houses, apartments, land and shops in Malawi. No demo data.

## Architecture
GitHub > Vercel (website and one API function). Neon (Frankfurt) = PostgreSQL and photo storage.
Clerk = sign-in. Resend = email.

| Path | Job |
|---|---|
| `index.html`, `css/`, `js/` | Website, built into `dist/` by `build.mjs` |
| `api/router.js` | The only Vercel Function |
| `worker/index.js`, `worker/adapter.js` | Route table and request adapter used by the router. Keep them |
| `api/`, `api/_lib/` | Handlers and service connections (`_lib/storage.js` is Neon storage, `_lib/photos.js` protects used photos) |
| `database/` | Audit queries, baseline schema, migration |

## Environment variables
See `.env.example`. Do not use `AWS_...` names for storage on Vercel; use the `NEON_STORAGE_...` names.

## Neon storage setup (per branch)
1. Object storage > Create bucket: `property-photos` (Public) and `message-photos` (Private).
2. Settings > Credentials > Create credential with `storage:read` and `storage:write`.
3. Connect > Storage > Parameters only: the endpoint.

## Database
Publishing needs `database/migrations/002_cloudflare_additions.sql` (additive; old file name).
Run it on a test branch first. `/api/health` shows `migrationApplied`.

## Photo rules
Exactly two per listing, 2 MB combined, JPG/PNG/WebP. Chat photos are served only to conversation members.
Photo addresses belong to one Neon branch; do not copy preview listings into production.

## Limits (checked December 2026; confirm current values)
Neon Free: 5 GB object storage and 5 GB public transfer per project monthly. Exceeding transfer suspends the database.
Vercel Hobby is for non-commercial use.

## Known limitations
Polling, not realtime. No rate limiting. No photo compression. Privacy and Terms are drafts.

## Deployment checklist
1. Neon: create a branch named `preview`; run the migration there; create both buckets and a credential there.
2. Vercel: add the variables for **Preview** only, using the preview branch's values.
3. GitHub: upload to a branch named `neon-storage` (not `main`). Open its Vercel preview.
4. `/api/health`: every value `true`. Then test upload, view, edit, delete and chat photos with two accounts.
5. Only if all pass: migrate and set up the production Neon branch, add Production variables, merge yourself.
