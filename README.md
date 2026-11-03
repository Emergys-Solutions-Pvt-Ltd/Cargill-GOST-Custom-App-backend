# Cargill GOST Custom Apps – REST API

Node.js + Express 5 + TypeScript API backing the screens in `../frontend`:
Login, Admin Portal (users) and the eight ticket modules of the "Menu Apps" sidebar.

It has its **own PostgreSQL database** (schema `app`, scripts in
[`../database/postgres`](../database/postgres/README.md)).

Screens follow the CBS GO (Grain Origination Settlement Tool) screenshots; per module they are
described in [`../frontend/src/config/modules.js`](../frontend/src/config/modules.js). Every module has a
Landing Page (list, "Filter For", "Look for"), a Detail Page and a History page.

| # | Module (code) | Detail Page sections |
|---|---|---|
| 1 | Admin Portal | Add / remove / update users and their modules |
| 2 | Daily Action Ticket (`DAT`) | Authorizations Sales Outstanding (accounts pop-up), Balance Producer, Services Pending Bill, Bill Pending Freights, Unsold Stocks, Attach File |
| 3 | Secondary School Payment Ticket (`SSPT`) | Pending Payment documents, Attach File |
| 4 | Payment Ticket Pending (`PTP`) | Pending Payment documents (Pending Payment pop-up), Attach File |
| 6 | Billing (`BILL`) | Attach File |
| 7 | LSG (`LSG`) | Loads, Pending Payment documents, Farmer Bank Accounts pop-up, Attach File |
| 8 | Adjustment (`ADJ`) | Associated document, Farmer Bank Accounts pop-up, Attach File |
| 9 | AF Payment (`AFP`) | Advances, Farmer Bank Accounts pop-up, Attach File |
| 10 | RT (`RT`) | Form only (attachment linked in the form) |

| Area | In this app |
|---|---|
| Tickets (list, detail, document rows, attachments, history) | Read only |
| Admin Portal > Users (roles, module access, status) | Editable – access control |

`test/unit/read-only.test.ts` fails if a write endpoint is added to the ticket or lookup routes.

## API documentation (Swagger)

With the server running:

| URL | What |
|---|---|
| `http://localhost:4200/api/docs` | Swagger UI. Log in with `POST /auth/login`, then click **Authorize** and paste the token |
| `http://localhost:4200/api/docs/openapi.json` | OpenAPI 3 document (JSON) |
| `http://localhost:4200/api/docs/openapi.json?download=1` | Same document, downloaded |

`npm run openapi:export` writes the document to `openapi.json` (or a path you pass after `--`).
The spec is maintained by hand in [`src/docs/openapi.ts`](src/docs/openapi.ts); update it when a route changes.

## Setup

1. Create this app's own database (see [database/postgres/README.md](../database/postgres/README.md)).
   Use a database of its own – `deploy_schema.sql` recreates every `app.usp_*` function:
   ```bash
   export PGPASSWORD='<password>'
   psql "host=<host> port=5432 dbname=<db> user=<user> sslmode=require" -f ../database/postgres/reset_schema.sql
   psql "host=<host> port=5432 dbname=<db> user=<user> sslmode=require" -f ../database/postgres/seed.sql
   ```
2. Configure: copy `.env.example` to `.env` and fill in the database connection and secrets.
   `.env` is git-ignored; never commit real credentials. Quote `DB_PASSWORD` if it contains `#`.
   `STORAGE_DIR` must hold the files referenced by `ticket_attachments.storage_path`.
3. Run:
   ```bash
   npm install
   npm run dev        # watch mode on http://localhost:4200
   npm run build && npm start
   ```

Ports 4200 (API), 5174 (frontend dev server) and 8081 (frontend container) differ from Invoice
Processing's (4000 / 5173 in dev, 4100 / 8080 in Docker), so both apps can run side by side.

**Docker**: `docker compose up -d --build` in this folder runs the API on :4200 using `.env`
(`--profile local-db` adds a seeded local PostgreSQL on :5433).

Seeded demo logins (password `password`): `admin@cargill.com` (Admin), `user@cargill.com` (all 8 modules),
`billing.user@cargill.com` (BILL, LSG, ADJ, RT), `payments.user@cargill.com` (SSPT, PTP, AFP),
`dat.user@cargill.com` (DAT). The short usernames (`admin`, `user`, `billing`, `payments`, `dat`) also work,
and logins are case-insensitive.

## Project layout

```
src/
  app.ts, server.ts         Express app + bootstrap
  config/env.ts             zod-validated environment
  db/pool.ts                pg connection pool (+ DATE / NUMERIC / BIGINT parsing)
  db/procedures.ts          callFunction() for app.usp_* functions
  docs/                     OpenAPI document + Swagger UI routes
  middleware/               JWT auth, admin / module-access guards, error handler
  modules/<feature>/        *.routes.ts (HTTP + validation) and *.repository.ts (function calls)
  utils/                    pagination, formatting, signed file URLs, validation
scripts/                    hash-password, export-openapi
test/                       node:test suites (npm test)
storage/attachments/        ticket documents referenced by ticket_attachments.storage_path
```

## Data access

All data access goes through the `app.usp_*` PostgreSQL functions in
`../database/postgres/procedures`; the only inline SQL is the `SELECT 1` health check.
`callFunction('usp_user_list', { p_search: 'x', p_page: 1 })` runs
`SELECT * FROM app.usp_user_list(p_search => $1, p_page => $2)` with bound parameters. Function and
argument names are checked against a whitelist pattern.

Function errors become HTTP responses in `middleware/errorHandler.ts`:

| SQLSTATE | HTTP |
|---|---|
| `CA400` (raised by functions) | 400 Bad Request |
| `CA404` | 404 Not Found |
| `CA409` | 409 Conflict |
| `23505` unique violation | 409 |
| `23502` / `23503` / `23514`, `22P02` … | 400 |

## Access model

- `applications` holds the eight ticket modules (`DAT`, `SSPT`, `PTP`, `BILL`, `LSG`, `ADJ`, `AFP`, `RT`);
  users are granted modules via `user_applications`. The code is also the route slug (`/modules/:moduleId`).
- Every `/modules/:moduleId/...` request is checked by `requireModuleAccess`; a ticket of another
  module answers 404.
- Admins can access every module plus Admin Portal > Users.

## Endpoints (all under `/api`)

The full contract, with request and response schemas, is in Swagger at `/api/docs`. Summary:

| Method | Path | Screen | Notes |
|---|---|---|---|
| GET | `/health` | – | DB connectivity |
| GET | `/docs`, `/docs/openapi.json` | – | Swagger UI / OpenAPI JSON (`?download=1`) |
| POST | `/auth/login` | Login | `{ username, password, isAD }` → user + `token`. Azure AD returns 501 (not configured yet) |
| GET | `/modules/:moduleId/tickets` | Landing Page | "Look for" `search`, `status` / `team` (`ALL` or a value), `date`, `page`, `limit` |
| GET | `/modules/:moduleId/tickets/:ticketId` | Detail Page and History | Header with module-specific `details`, `sections` (authorizationsSalesOutstanding, balanceProducer, servicesPendingBill, billPendingFreights, unsoldStocks, pendingPayments, loads, advances, ...; each row's own columns in `data`), `attachments`, field-level `history` |
| GET | `/files/attachments/:id?expires&sig` | Attachments preview / download | Signed, short-lived URL (works in `<iframe>`); `&download=1` forces download |
| GET | `/users` | Admin Portal > Users | `search`, `appFilter` (module code), `roleFilter`, `page`, `limit` |
| POST | `/users` | Add User modal | `{ name, email, role, assignedApps, authProvider?, password? }` (AD users by default) |
| PUT | `/users/:id` | Admin Portal > Users | `{ name?, role?, status?, assignedApps? }` |
| PATCH | `/users/:id/status` | Activate / Suspend toggle | `{ status? }`; omitting it flips the current status |
| DELETE | `/users/:id` | Admin Portal > Users "Delete" | Keeps their ticket history; you cannot delete yourself |
| GET | `/lookups` | Status filter / pills | `statuses: [{ code, name, color }]` |

## Frontend

The frontend calls `/api/...` and Vite proxies it to `http://localhost:4200`
(override with `VITE_API_PROXY_TARGET`; see `frontend/vite.config.js`).
