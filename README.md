# Registrar Service Management System (RSMS)

Digital Visitor Logbook Queue Management and Document Request Tracking for the Registrar's Office of Sorsogon State University – Bulan Campus.

RSMS replaces the Registrar's Office's paper logbook and manual request follow-ups with one web platform. Walk-in visitors sign in and get a queue number at a kiosk, students request documents and track them with a code, and registrar staff manage the queue, requests, announcements and FAQs from a dashboard. Everything shares one API and one PostgreSQL database.

[![Tests](https://github.com/dvmrkuzz/capstone-rsms/actions/workflows/tests.yml/badge.svg)](https://github.com/dvmrkuzz/capstone-rsms/actions/workflows/tests.yml)

---

## Live system

| App | URL | Who uses it |
|-----|-----|-------------|
| Registrar Dashboard | <https://rsms-dashboard.vercel.app> | Registrar staff and administrators |
| Kiosk | <https://rsms-kiosk.vercel.app> | Walk-in visitors at the Registrar's Office |
| Public Portal (AskSorSU) | <https://rsms-public-portal.vercel.app> | Students and the public |
| API | <https://rsms-dfwv.onrender.com/api/v1> | All three apps |

The API runs on a free Render instance that sleeps when idle, so the first request after a quiet period can take about 50 seconds. `GET /api/v1/health` is a lightweight uptime check that does not touch the database.

---

## Applications

The repository is an npm workspaces monorepo:

| Folder | App | Local port |
|--------|-----|-----------|
| `backend/` | REST API (NestJS) | 3000 |
| `apps/dashboard/` | Registrar Dashboard | 5173 |
| `apps/kiosk/` | Kiosk | 5174 |
| `apps/asksorsu/` | Public Portal (AskSorSU) | 5175 |

### Registrar Dashboard

- Overview of today's visitors, queue and requests
- Counter view for calling and serving the visitor queue
- Visitor logbook (digital replacement for the paper logbook)
- Service request management: status updates from New to Released, fee assessment
- Announcements (with images) and FAQ management
- User and staff account management (admin only)
- Audit trail of system actions (admin only)
- Analytics with an AI-generated summary report (admin only)

Roles: `admin` sees everything; `staff` sees the daily operations pages.

### Kiosk

- Walk-in visitor sign-in with queue number
- Document request with fee display and tracking code
- Pick-up queue for claiming documents that are ready

### Public Portal (AskSorSU)

- Registrar announcements and advisories
- FAQs
- Request tracking by tracking code
- Google sign-in and "My Requests" for students
- AskSorSU chat assistant that answers questions about Registrar services and request status

### AI features

Both the Dashboard's AI analytics report and the AskSorSU chat assistant use **Anthropic Claude** through the `@anthropic-ai/sdk` package (default model `claude-haiku-4-5`, configurable with `ANTHROPIC_MODEL`). The assistant retrieves context from the Registrar's Citizen's Charter (`backend/knowledge-base/`), the FAQs and the announcements, using local embeddings (`@xenova/transformers`) and LangChain documents. Without `ANTHROPIC_API_KEY` the rest of the system still works: the chat assistant shows the matching knowledge-base excerpts instead of a written answer, and the AI report returns an error.

---

## Technology stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, Zustand, TanStack Query, React Hook Form + Zod, Recharts, PWA (vite-plugin-pwa) |
| Backend | NestJS 11, TypeScript, TypeORM, class-validator, Helmet, rate limiting (@nestjs/throttler; Dashboard login: 5 attempts per minute per client, then blocked for 1 minute) |
| Authentication | JWT + bcrypt (staff), Google OAuth 2.0 (students on the Portal) |
| AI | Anthropic Claude API, LangChain, @xenova/transformers embeddings |
| Database | PostgreSQL (Neon in production) |
| Testing | Jest, Supertest, GitHub Actions |
| Hosting | Vercel (frontends), Render (API), Neon (database) |

---

## Getting started (local development)

### Requirements

- Node.js 22 and npm
- PostgreSQL 14 or later (local, or a Neon database)

### 1. Install

```bash
git clone https://github.com/dvmrkuzz/capstone-rsms.git
cd capstone-rsms
npm install
```

### 2. Configure the API

Create `backend/.env` (it is git-ignored; never commit it). Use your own values:

```env
NODE_ENV=development
PORT=3000

# Either a single connection string (used in production, SSL on)...
# DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require
# ...or separate local settings (no SSL)
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=<your-db-user>
DB_PASSWORD=<your-db-password>
DB_NAME=rsms_db

JWT_SECRET=<a-long-random-string>
JWT_EXPIRES_IN=8h
BCRYPT_ROUNDS=12

# AI report and chat assistant (optional; AI features are off without a key)
ANTHROPIC_API_KEY=<your-anthropic-api-key>
ANTHROPIC_MODEL=claude-haiku-4-5

# Google sign-in for the Portal (optional)
GOOGLE_CLIENT_ID=<client-id>
GOOGLE_CLIENT_SECRET=<client-secret>
GOOGLE_CALLBACK_URL=http://localhost:3000/api/v1/auth/google/callback
ASKSORSU_URL=http://localhost:5175

# Production only: comma-separated frontend URLs allowed by CORS
# CORS_ORIGINS=https://rsms-dashboard.vercel.app,https://rsms-kiosk.vercel.app,https://rsms-public-portal.vercel.app
```

In development, CORS allows `localhost:5173`, `5174` and `5175` automatically.

### 3. Configure the frontends

Each app reads one variable. Create `apps/dashboard/.env`, `apps/kiosk/.env` and `apps/asksorsu/.env` with:

```env
VITE_API_URL=http://localhost:3000/api/v1
```

### 4. Create the database tables

Schema changes are TypeORM migrations in `backend/src/database/migrations/`. `synchronize` is off and migrations do **not** run when the API starts, so run them yourself. On a new database, enable the UUID extension first:

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

```bash
npm run migration:run -w backend
```

### 5. Create the first admin account

```bash
DATABASE_URL=<your-connection-string> ADMIN_PASSWORD=<choose-a-password> node create-admin.mjs
```

This creates (or resets) the `superadmin@sorsu.edu.ph` admin account. Always set `ADMIN_PASSWORD`. Document types and their fees are added in the database; they should follow the Registrar's official schedule of fees.

### 6. Run

Each command in its own terminal, from the repository root:

```bash
npm run backend     # API on http://localhost:3000/api/v1
npm run dashboard   # http://localhost:5173
npm run kiosk       # http://localhost:5174
npm run asksorsu    # http://localhost:5175
```

---

## Testing

The backend has automated tests that need no database: services and repositories are mocked.

| Suite | Command | Tests |
|-------|---------|-------|
| Unit tests (services, fee assessment, role guard) | `npm test -w backend` | 66 tests in 9 suites |
| HTTP integration tests (controllers, validation, auth guards through real HTTP requests) | `npm run test:e2e -w backend` | 33 tests in 2 suites |
| Coverage report | `npm run test:cov -w backend` | |

### Continuous integration

`.github/workflows/tests.yml` runs on every push to `master` and on every pull request. It installs with `npm ci` on Node 22, runs the unit tests, runs the HTTP integration tests, builds the API, and builds the Dashboard, Kiosk and Portal. This works as a regression gate: a change in one module that breaks another fails the check before it is merged.

---

## Deployment

| Part | Host | Notes |
|------|------|-------|
| Database | Neon (PostgreSQL, Singapore region) | Use the **pooled** connection string with `sslmode=require` |
| API | Render web service (Singapore region) | For example, build `npm install && npm run build -w backend`, start `npm run start:prod -w backend` |
| Dashboard, Kiosk, Portal | Vercel, one project per app | Root directory `apps/dashboard`, `apps/kiosk` or `apps/asksorsu` (each has its own `vercel.json`) |

**Render environment variables:** `DATABASE_URL`, `NODE_ENV=production`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS` (the three Vercel URLs, comma-separated, no trailing slash), `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` (`https://<render-app>.onrender.com/api/v1/auth/google/callback`) and `ASKSORSU_URL` (the Portal URL). `DB_HOST` and the other `DB_*` variables are ignored when `DATABASE_URL` is set.

**Vercel environment variables:** `VITE_API_URL=https://<render-app>.onrender.com/api/v1` in each of the three projects. Vite bakes it in at build time, so redeploy after changing it.

**Fresh database:** enable `uuid-ossp`, apply all migrations, then create the admin account (steps 4 and 5 above) before pointing Render at it.

**Smoke test after a deploy:** open `/api/v1/health`, log in to the Dashboard, check in and request a document at the Kiosk, see it appear in the Dashboard, then track its code on the Portal. A CORS error in the browser console means `CORS_ORIGINS` does not exactly match the Vercel URL.

Never commit `.env` files, passwords, API keys or connection strings. Set them only in Render, Vercel and Neon.

---

## Project structure

```text
capstone-rsms/
├── .github/workflows/tests.yml   CI: tests + builds
├── backend/
│   ├── knowledge-base/           Citizen's Charter used by the chat assistant
│   ├── src/
│   │   ├── common/               guards, decorators, audit interceptor
│   │   ├── config/               environment configuration
│   │   ├── database/             entities and migrations
│   │   └── modules/              auth, users, visitors, services, announcements,
│   │                             faq, inquiry, audit, analytics, assistant
│   └── test/                     HTTP integration tests
├── apps/
│   ├── dashboard/                Registrar Dashboard
│   ├── kiosk/                    Kiosk
│   └── asksorsu/                 Public Portal (AskSorSU)
└── create-admin.mjs              creates the first admin account
```

---

## Researchers

Bachelor of Science in Information Technology, Sorsogon State University – Bulan Campus

| Name | Role |
|------|------|
| Scott Denver H. Habla | Project Leader |
| Mark Julius P. Bongalbal | Software Engineer |
| Samantha Bianca G. Germina | System Analyst |
| Hugh C. Vale | Technical Writer |

**Adviser:** Racel Mae G. Maldo  
**Capstone Professor:** Kevin C. Astillero
