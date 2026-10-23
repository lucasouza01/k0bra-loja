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

The live site needs a hosted Postgres. **No manual DB commands are required** —
the build applies migrations automatically and the app seeds the 17 demo jerseys
on first load if the database is empty.

1. Create a free **Neon** Postgres. In its dashboard copy both the **Pooled** and
   **Direct** connection strings.
2. In Vercel → Project → Settings → **Environment Variables**, set:
   - `DATABASE_URL` — the Neon **pooled** URL (host ends in `-pooler`)
   - `DIRECT_URL` — the Neon **direct** URL
   - `AUTH_SECRET` — a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — your admin login
3. **Redeploy.** The build runs `prisma migrate deploy` (creates the tables), and
   the first page view seeds the catalogue. Admin is at `https://your-domain/admin`.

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
