# Vesper Backend Deployment & Neon Migrations

## 1. Environment Variables (Vercel)

Configure these variables in Vercel Project Settings -> Environment Variables:

- `VESPER_DATABASE_URL` or `DATABASE_URL` — Neon PostgreSQL connection string (`?sslmode=require`)
- `ADMIN_EMAIL` — Primary administrator email (`shakda256@gmail.com`)
- `ADMIN_INITIAL_PASSWORD` — Strong initial admin password (never committed to source control or APKs)
- `ADMIN_BOOTSTRAP_CODE` — Optional one-time initial claim code
- `GMAIL_USER` — Gmail address used to send 6-digit admin reset PINs (`shakda256@gmail.com`)
- `GMAIL_APP_PASSWORD` — 16-character Google App Password (with 2-Step Verification enabled)
- `GMAIL_FROM_NAME` — Optional sender display name (defaults to `Vesper Admin`)
- `FIREBASE_DATABASE_URL` — `https://vesper-project-1eee1-default-rtdb.asia-southeast1.firebasedatabase.app`
- `FIREBASE_PROJECT_ID` — `vesper-project-1eee1`
- `FIREBASE_WEB_API_KEY` — Firebase project web API key
- `FIREBASE_ADMIN_UIDS` — Optional comma-separated Firebase UID allowlist
- `FIREBASE_SERVICE_ACCOUNT_JSON` — Full Firebase service-account JSON string (server-side only)

## 2. Database Migrations

Apply SQL migrations in order against Neon PostgreSQL using `psql "$VESPER_DATABASE_URL" -f ...`:

1. `sql/001_initial_schema.sql`
2. `sql/002_admin_password_reset.sql`
3. `sql/003_device_tokens.sql`
4. `sql/004_update_dialog_title.sql`

### Rollback Strategy

- Before applying schema changes in production, create a Neon branch snapshot.
- `004_update_dialog_title.sql` and `003_device_tokens.sql` are additive and safe to keep across deployments; if rollback is required, restore the pre-migration Neon branch or drop only the newly added column/table after redeploying the previous API revision.

## 3. Deploy & Verify

1. Install dependencies: `npm install`
2. Deploy to Vercel (`vercel --prod` or push to linked GitHub repository)
3. Verify:
   - `curl https://vesper-api-gamma.vercel.app/api/health`
   - `curl https://vesper-api-gamma.vercel.app/api/status`
   - `curl https://vesper-api-gamma.vercel.app/api/app/update`
   - `curl https://vesper-api-gamma.vercel.app/api/app/themes`
   - Confirm `app_config/backend_base_url` in Firebase RTDB matches `https://vesper-api-gamma.vercel.app`.
