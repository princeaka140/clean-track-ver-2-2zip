# CleanTrack Admin Portal

The platform Admin Portal is a separate application and API:

- `clean-track/admin` — independently built and served Admin frontend.
- `clean-track/admin/api-server` — independently built and served Admin API.
- `clean-track/business` and `clean-track/business/api-server` — business-user application and API. The business API does not mount `/api/admin`.

The Admin API shares the PostgreSQL database and schema package with the business API. It uses the existing `JWT_SECRET` to issue admin tokens and short-lived, audited tenant-impersonation tokens.

## Local development

Set these in the root `.env` file (never commit the values):

- `DATABASE_URL` or `EXTERNAL_DATABASE_URL`
- `JWT_SECRET`
- `GOOGLE_CLIENT_ID` — Google OAuth web client ID

Then run the business app and Admin app in separate terminals:

```powershell
npm run dev
npm run dev:admin
```

The business app is at `http://localhost:5000`; Admin is at `http://localhost:5001`. `dev:admin` runs the dedicated Admin API on port 3002 and proxies Admin API calls to it.

## Google OAuth configuration

Configure the Google OAuth web client with `http://localhost:5001` as an authorized JavaScript origin, plus the deployed Admin frontend origin. No OAuth client secret is used in the browser. Set the same client ID as `GOOGLE_CLIENT_ID` for the Admin API and `VITE_GOOGLE_CLIENT_ID` when building the Admin frontend.

Provision access by adding an active `platform_admins` entry. Google sign-in only succeeds when Google's verified email matches that allowlist entry; a first successful sign-in binds that row to the Google subject. OAuth does not create Admin accounts.

The Admin API requires:

- `DATABASE_URL` or `EXTERNAL_DATABASE_URL`
- `JWT_SECRET` (same value as the business API, for impersonation verification)
- `GOOGLE_CLIENT_ID`
- `ADMIN_ALLOWED_ORIGINS` in production, set to the Admin frontend origin(s)
- `BUSINESS_API_URL` in production so the Server Health panel can probe the Business API. Set it to the Business API origin, with or without the `/api` path. Local development defaults to `http://127.0.0.1:3001`.

The Admin dashboard's **Server Health** section polls the Admin API, Business API, and shared database every 30 seconds. Request totals are in-memory rolling 60-second metrics; the activity feed shows persisted errors and audited actions from the previous 24 hours.

When deployed separately, configure `VITE_ADMIN_API_URL` in the Admin frontend build to the Admin API URL including `/api` (for example, `https://admin-api.example.com/api`), `VITE_USER_APP_URL` to the business app origin, and `VITE_ADMIN_APP_URL` in the business frontend build to the Admin app origin. Restrict `ADMIN_ALLOWED_ORIGINS` to the Admin frontend origin.

## First Admin allowlist entry

After applying the database migrations, set `FOUNDER_EMAIL` and `FOUNDER_NAME` in the environment used to run the setup script, then run:

```powershell
npx tsx scripts/create-founder-admin.ts
```

The script creates an active `super_admin` allowlist row without a password. The Google account must use that verified email. The migration disables the generic `admin@cleantrack.internal` seed account and clears its password hash.

## Database migration

Apply the checked-in migration before starting the new Admin API:

```powershell
npm run db:migrate
```

This makes the old password hash nullable and adds a unique Google subject binding to `platform_admins`.
