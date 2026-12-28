# Androva Estate V2 (Cloudflare edition)
Houses, apartments, land and shops in Malawi. No demo data.

## Architecture
GitHub > Cloudflare. One Worker serves the website (Static Assets) and all 20 API handlers.
Neon = database, Clerk = sign-in, R2 = photos, Resend = email.

| Path | Job |
|---|---|
| `index.html`, `css/`, `js/` | Website |
| `worker/index.js` | Routes each `/api/...` address |
| `worker/adapter.js` | Runs the `api/` handlers inside the Worker |
| `api/`, `api/_lib/` | Handlers and service connections |
| `build.mjs` | Copies only public files into `dist/` |
| `database/` | Audit queries, baseline schema, migration |

## Deploy from a phone or computer (in this order)
### 1. Database (do not skip)
1. In Neon, create a **branch** of your database as a safety copy.
2. Run each query in `database/audit.sql` (read only). Check the results against "Possible conflicts".
3. Test `database/migrations/002_cloudflare_additions.sql` on a branch, then run it on the main branch.
Do **not** run `schema.sql` on your existing database; it is for empty ones.

### 2. R2
Create buckets `androva-estate-photos` and `androva-estate-messages` (or change the names in `wrangler.jsonc`).
Turn on public access for **photos only**, preferably with a custom domain (`r2.dev` is rate limited).
The messages bucket must stay private. No R2 access keys are needed.

### 3. GitHub
Upload the contents of this folder so `wrangler.jsonc` is at the top level. Replace the old files and remove
`vercel.json`, `.vercelignore` and `.env.example`. Add photos as `images/hero1.webp` ... `hero10.webp`.
Never upload `.dev.vars`.

### 4. Cloudflare Worker
Workers & Pages > Create > import your GitHub repository. Name it `androva-estate`.
Deploy command: `npx wrangler deploy`. Build command: leave empty (`wrangler.jsonc` runs `build.mjs`).

### 5. Variables (Worker > Settings > Variables and Secrets)
| Name | Type | Value |
|---|---|---|
| `DATABASE_URL` | Secret | Neon connection string |
| `CLERK_SECRET_KEY` | Secret | Clerk |
| `RESEND_API_KEY` | Secret | Resend |
| `CLERK_JWT_KEY` | Secret, optional | Clerk JWT public key (less work per request) |
| `CLERK_PUBLISHABLE_KEY` | Text | Clerk |
| `RESEND_FROM_EMAIL` | Text | Address on your verified Resend domain |
| `R2_PUBLIC_URL` | Text | Public address of the photos bucket, no trailing slash |
| `APP_URL` | Text | Exact site address, e.g. your `https://...workers.dev`; separate several with commas |

### 6. Clerk, Resend, domain
Choose sign-in methods in Clerk. Use development keys on `workers.dev`; live keys need your own domain.
Verify your sending domain in Resend. Add your domain under Worker > Settings > Domains & Routes
(Cloudflare creates the DNS record and certificate).

### 7. Check
Open `/api/health`: every value should be `true`. Then work through the test list.

## Commands (only for work on a computer, Node 22+)
`npm install`, copy `.dev.vars.example` to `.dev.vars`, then `npm run dev`. Publish with `npm run deploy`.

## Possible conflicts with existing data
- **Required columns:** the app leaves `district`, `landmarks` and `users.role` empty. If any is required without a default, inserts fail.
- **Automatic ids:** `messages`, `saved_properties` and `viewing_requests` must number their own `id`.
- **Value rules:** the app writes `house/apartment/land/shop`, `rent/sale`, `active/rented/sold/hidden`, `pending/confirmed/declined/cancelled`.
- **Owners:** listings whose `landlord_id` is not a Clerk id cannot be edited, and their owner cannot receive messages in the app.
- **Emails:** if `users.email` must be unique, an old row with the same email would block that sign-up.
- Old blocked conversations (`blocked = true`) stay blocked.
- Old message attachments appear only if stored as `https://` addresses.
- Old non-MWK prices show their currency, but price filters compare numbers only.
- `extras`, `landmarks` and `property_type` of old records are kept but not edited.
- Deleting a listing (by its owner) also removes its saves, viewing requests and view counts.

## Test list after deployment
1. Sign up; publish with two photos; try one, three and over 2 MB.
2. With a second account: save, message with a photo, request a viewing; confirm it from the first account.
3. Confirm the second account cannot edit your listing. Block, clear and report. Delete a test listing you made.

## Free-tier limits (checked December 2026; confirm current values)
- Workers: 100,000 requests a day, 10 ms CPU each. Watch CPU errors (1102) in the Worker logs.
- Neon: 100 compute-hours and 1 GB per project monthly. Chat polling keeps the database awake.
- R2: 10 GB, 1 million writes, 10 million reads monthly.
- Resend: 100 emails a day, 3,000 a month. Clerk: 50,000 retained users; MFA is paid.
- A custom domain costs money.

## Known limitations
Polling, not realtime. No rate limiting or spam control yet. Latest 100 messages per chat.
No photo compression. No admin screen (review `reports` in Neon; set `properties.featured` and `users.verified` there).
Privacy and Terms are drafts.
