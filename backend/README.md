# RSMS API (backend)

NestJS API for the Registrar Service Management System. It serves the
Registrar Dashboard, the Kiosk and the Public Portal from one PostgreSQL
database. See the [root README](../README.md) for the full setup guide,
environment variables and deployment notes.

## Scripts

Run these from the repository root (npm workspaces):

```bash
npm install
npm run start:dev -w backend      # development, watch mode
npm run build -w backend          # compile to dist/
npm run start:prod -w backend     # run the compiled build
```

## Tests

```bash
npm test -w backend               # unit tests
npm run test:e2e -w backend       # HTTP integration tests (services mocked)
```

## Database migrations

TypeORM migrations do not run on boot. Apply them with:

```bash
npm run migration:run -w backend
```

## Knowledge base

The chat assistant reads `knowledge-base/` (the Registrar's Citizen's
Charter) at startup and splits Markdown files by section headings.
