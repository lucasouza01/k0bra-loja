# K0bra

A premium, original **football-jersey e-commerce store** — Next.js 16 (App Router,
TypeScript), Tailwind v4, next-intl (en/pt/es/fr), PostgreSQL + Prisma.

Storefront (catalog with instant filters, product pages, cart, checkout) **plus a
real admin dashboard** at `/admin` to manage products and orders. All teams,
jerseys and imagery are invented/original — no real clubs, crests or brands. No
payment integration: orders are recorded as PENDING/unpaid and no payment is
simulated.

## Run locally

Requires **Node 20+** and a **PostgreSQL** database.

```bash
npm install
cp .env.example .env        # then edit DATABASE_URL + the admin vars
npx prisma migrate deploy   # create tables
npm run db:seed             # load the 17 demo jerseys
npm run dev                 # http://localhost:3000
```

- Store: `http://localhost:3000`
- Admin: `http://localhost:3000/admin` (sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`)

## Deploy (Vercel + Neon)

The live site needs a hosted Postgres.

1. Create a free **Neon** (or Supabase) Postgres; copy the pooled connection string.
2. In Vercel → Project → Settings → **Environment Variables**, set:
   - `DATABASE_URL` — the Neon pooled URL (with `sslmode=require`)
   - `AUTH_SECRET` — a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — your admin login
3. Run migrations + seed once against the hosted DB:
   ```bash
   DATABASE_URL="<neon-url>" npx prisma migrate deploy
   DATABASE_URL="<neon-url>" npm run db:seed
   ```
4. Redeploy. The admin is at `https://your-domain/admin`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | Seed the 17 demo jerseys |
| `npm run db:studio` | Prisma Studio (DB GUI) |

See [`CLAUDE.md`](./CLAUDE.md) for architecture and conventions.
