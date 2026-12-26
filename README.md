# Noor Banu

The store is two apps in one repository:

| Folder | What | Local URL |
|---|---|---|
| `frontend/` | Storefront and admin panel (`/admin`), Next.js. Has no database access; all data comes from the API. | http://localhost:3000 |
| `backend/` | API (`/api/*`), PostgreSQL through Prisma, image uploads, tests. | http://localhost:4000 |

The frontend forwards `/api/*` and `/uploads/*` to the backend (`rewrites` in `frontend/next.config.js`),
so the browser only ever talks to the frontend's domain and the admin sign-in cookie stays there.
Server-rendered pages call the backend directly at `BACKEND_URL`.

Payment is Cash on Delivery, or by card once Stripe is set up (see below). The API has the same
endpoints and JSON as the earlier Laravel backend (in the `lily_crown` repository), which this replaces.

## Run it locally

Needs Node 20+ and PostgreSQL (e.g. Postgres.app).

```bash
# backend
cd backend
cp .env.example .env              # then set DATABASE_URL and SESSION_SECRET
npm install
npx prisma migrate deploy         # create the tables
npm run db:seed-demo              # optional: demo products, customers and orders
npm run dev                       # http://localhost:4000

# frontend (second terminal)
cd frontend
cp .env.example .env              # BACKEND_URL=http://localhost:4000
npm install
npm run dev                       # http://localhost:3000  (admin: /admin)
```

From the repository root, `npm run install:all` installs both and `npm run dev` starts both.

`npm run db:seed-demo` (in `backend/`) runs once per database. In a local database, demo customers sign in
with password `demo1234`. In an online database they get a random password and the demo coupons start
switched off, because both are written in this repository.

`npm run db:import-laravel` (in `backend/`) copies data and images from the old Laravel store. It reads
`../../backend_lily_crown/database/database.sqlite` and `../../backend_lily_crown/storage/app/public`
by default (pass other paths as arguments: `node scripts/import-laravel.mjs <database.sqlite> <storage/app/public>`).
It empties the tables first, so only run it on a fresh database. Old Laravel passwords keep working.

There is no sign-up for staff. Accounts with `is_admin = true` in the `users` table can use `/admin`.
To create one, or to change its password (12 characters or more):

```bash
cd backend
ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="<new password>" node scripts/set-admin-password.mjs
```

This also signs out everyone who was using that account.

## Tests

The tests (in `backend/`) call a running backend and reset its database, so they use a separate
database whose name must contain `test`:

```bash
cd backend
createdb noor_banu_test           # once
npm run test:db                   # migrate it
npm run test:server               # terminal 1: backend on :3002 using noor_banu_test
npm test                          # terminal 2
```

## Deploy to Vercel

Create **two Vercel projects** from this repository, one per folder.

**Backend project** (Root Directory: `backend`)

1. **Database:** create a PostgreSQL database, for example Neon (Vercel → Storage → Neon) or Supabase.
2. **Images:** in Vercel → Storage, create a **Blob** store and connect it to this project. This adds
   `BLOB_READ_WRITE_TOKEN`. Admin uploads go there, because Vercel's own disk is read-only.
3. **Environment variables:**
   - `DATABASE_URL`: the connection string from step 1
   - `SESSION_SECRET`: any long random string
   - `FRONTEND_URL`: the shop's address, e.g. `https://noorbanu.com` (comma-separate several)
   - `BLOB_READ_WRITE_TOKEN`: added by step 2
   - `PROXY_SECRET`: a long random string (`openssl rand -base64 32`), the same value as in the frontend project
4. **Create the tables** once, from your computer, against the online database:
   ```bash
   cd backend
   DATABASE_URL="<online url>" npx prisma migrate deploy
   DATABASE_URL="<online url>" npm run db:import-laravel   # optional: copy the current data
   ```
   Run `migrate deploy` again after any future schema change.

**Frontend project** (Root Directory: `frontend`)

- `BACKEND_URL`: the backend project's address, e.g. `https://noor-banu-api.vercel.app`
- `NEXT_PUBLIC_SITE_URL`: the shop's address, e.g. `https://noorbanu.com`
- `PROXY_SECRET`: the same value as in the backend project
- `BLOB_IMAGE_HOST`: the host of your Blob store, e.g. `abc123.public.blob.vercel-storage.com` (it is in the
  address of any uploaded photo). Without it the site also resizes images from other people's Blob stores.

Point the shop's domain at the frontend project and sign in at `https://<your-site>/admin`.
Vercel only uses a new or changed variable after a redeploy.

**Check `PROXY_SECRET`.** It lets the backend see each visitor's own address, so the limits on logins and
orders count per visitor. Without it, all visitors can share one limit, and the hourly order limit is off.
To check it on the live site, sign in once with a wrong password, then look at the newest keys in the
`rate_limits` table: `login:` should be followed by your own public IP address.

**Card payments (Stripe).** Card payment stays off until these are set:

- backend: `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET` from a webhook endpoint in Stripe that sends
  `payment_intent.succeeded` to `https://<backend address>/api/webhooks/stripe`
- frontend: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`

The webhook is what marks an order as paid, so test it with Stripe's test keys before using live ones.

**Demo data online.** If the online database was filled by an older version of `db:seed-demo`, its demo
password and coupons still work for anyone who has read this repository. Switch them off:
```bash
cd backend
DATABASE_URL="<online url>" npm run db:lock-demo
```

**Images from the import.** The import copies old images into `backend/public/uploads`, which is not in git.
Move them to Blob and point the online database at them:
```bash
cd backend
DATABASE_URL="<online url>" BLOB_READ_WRITE_TOKEN="<token>" npm run db:images-to-blob
```

Both projects run in Singapore (`vercel.json`), next to the Neon database, which is close to
both Bangladesh and Australia.

## Where things are

| Path | What |
|---|---|
| `backend/prisma/schema.prisma` | Database tables |
| `backend/src/app/api` | Public API (products, checkout, orders, accounts) |
| `backend/src/app/api/admin` | Admin API (login, dashboard, lists, editors, order updates, uploads) |
| `backend/src/lib/server` | Server logic: checkout pricing, stock, coupons, card orders, auth, rate limits |
| `backend/scripts/` | Laravel import, demo seed, lock demo data, admin password, move images to Blob |
| `frontend/src/app/(store)` | Storefront pages |
| `frontend/src/app/admin` | Admin panel pages |
| `frontend/src/lib/api.js` | Storefront API client |
| `frontend/src/lib/adminApi.js` | Admin pages' server-side API client (passes the admin cookie on) |
| `*/src/lib/admin/resources.js` | Fields and columns of each admin editor |
| `*/src/lib/orderStatus.js` | Order and payment statuses |

`resources.js`, `orderStatus.js` and `admin/format.js` exist in both apps. **Change both copies together.**

## Notes

- Prices, stock and coupons are always re-checked on the server; the checkout ignores prices sent by the browser.
- Cancelling or returning an order puts its items back in stock; reopening takes them again.
- A card order holds its items for 30 minutes (`HOLD_MINUTES` in `backend/src/lib/server/cardOrders.js`). If it isn't
  paid by then, or the customer closes the card form, it is cancelled and its items go back on sale. There is no
  scheduler: unpaid orders are cleared after the backend answers a request for products or for a bag's prices.
- Reopening a cancelled card order makes it Cash on Delivery, because its payment was closed at Stripe.
- An order can have 20 pieces at most (`MAX_UNITS` in `backend/src/lib/server/validate.js`).
- Rate limits (login, orders and so on) are stored in Postgres, so they hold across Vercel's serverless instances.
  One visitor can place 10 orders a minute and 15 an hour.
- Order numbers end in random letters and digits (`NB000123-7K4QX`), so they can't be guessed by counting. Tracking an
  older number, without them, shows the status and items but not the name and address.
- Customers stay signed in for 30 days. New passwords need 8 characters or more.
- `/api/settings` is public and only returns the settings listed in `PUBLIC_SETTINGS` (`backend/src/lib/server/settings.js`).
  Add a new setting there if the storefront needs it.
- Pages can only load scripts, fonts and frames from the hosts in the Content-Security-Policy in
  `frontend/next.config.js`. Add a new service (analytics, chat, a map) there first. A new image host also goes in
  `images.remotePatterns` in the same file.
- `overrides` in both `package.json` files keep a few indirect packages on versions without known security problems.
  Run `npm audit` after changing dependencies.
- Dashboard "today" and "this month" use Dhaka time.
