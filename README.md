# Vi2

Egyptian health and wellness store: Medusa v2 backend (`apps/backend`) and Next.js storefront (`apps/storefront`).

## Run locally

Needs Node 20.19+ or 22.12+, npm 11, PostgreSQL, and Redis (optional locally).

1. `npm install`
2. Copy `apps/backend/.env.template` to `apps/backend/.env` and set `DATABASE_URL`. Add `http://localhost:3000` to `STORE_CORS` and `AUTH_CORS`.
3. In `apps/backend`: `npx medusa db:migrate`, then `npx medusa user -e <email> -p <password>`.
4. Copy `apps/storefront/.env.template` to `apps/storefront/.env.local` and set the publishable key (Admin, Settings).
5. From the root: `npm run dev`.

Backend and admin: `http://localhost:9000/app`. Storefront: `http://localhost:3000`.

## Checks

`npm run check` runs tests, typecheck and lint. Backend HTTP and module tests need PostgreSQL; see `AGENTS.md`.

## More

Rules: `AGENTS.md`. Open work: `docs/WORKBOARD.md`. Deployment: `docs/DEPLOYMENT.md`.
