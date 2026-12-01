# Noor Banu

The store is two apps in one repository:

| Folder | What | Local URL |
|---|---|---|
| `frontend/` | Storefront and admin panel (`/admin`), Next.js. Has no database access; all data comes from the API. | http://localhost:3000 |
| `backend/` | API (`/api/*`), PostgreSQL through Prisma, image uploads, tests. | http://localhost:4000 |

The frontend forwards `/api/*` and `/uploads/*` to the backend (`rewrites` in `frontend/next.config.js`),
so the browser only ever talks to the frontend's domain and the admin sign-in cookie stays there.
Server-rendered pages call the backend directly at `BACKEND_URL`.

Payment is Cash on Delivery. The API has the same endpoints and JSON as the earlier Laravel backend
(in the `lily_crown` repository), which this replaces.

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

`npm run db:seed-demo` (in `backend/`) runs once per database; demo customers sign in with password `demo1234`.

`npm run db:import-laravel` (in `backend/`) copies data and images from the old Laravel store. It reads
`../../backend_lily_crown/database/database.sqlite` and `../../backend_lily_crown/storage/app/public`
by default (pass other paths as arguments: `node scripts/import-laravel.mjs <database.sqlite> <storage/app/public>`).
It empties the tables first, so only run it on a fresh database. Old Laravel passwords keep working.

There is no sign-up for staff. Accounts with `is_admin = true` in the `users` table can use `/admin`.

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

Point the shop's domain at the frontend project and sign in at `https://<your-site>/admin`.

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
| `backend/src/lib/server` | Server logic: checkout pricing, stock, coupons, auth, rate limits |
| `backend/scripts/` | Laravel import, demo seed, move images to Blob |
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
- Rate limits (login, orders and so on) are stored in Postgres, so they hold across Vercel's serverless instances.
- Dashboard "today" and "this month" use Dhaka time.
