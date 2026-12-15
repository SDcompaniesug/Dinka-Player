# Vesper production backend

The production API is hosted on Vercel and uses Neon PostgreSQL as its source of truth.

- API base URL: `https://vesper-api-gamma.vercel.app`
- Health: `/api/health`
- Android endpoint discovery: Firebase Realtime Database key `app_config/backend_base_url`
- Android Firebase initialization: each app module's `app/google-services.json`

## Admin authentication

The Admin Android app signs in with email and password. Credentials are stored only as a salted scrypt password hash in Neon; the app sends credentials over HTTPS and stores only the opaque 12-hour session token. Configure these Vercel environment variables:

- `ADMIN_EMAIL`
- `ADMIN_INITIAL_PASSWORD`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

The first authenticated status/login request provisions the configured owner if no admin exists. The legacy `owner` account is migrated to the configured email when present. Password reset creates a cryptographically random six-digit PIN, stores only its SHA-256 hash, expires it after 10 minutes, sends it through Resend, and revokes existing sessions after successful reset. Email reset cannot deliver until a Resend API key and verified sender address are configured.

## Database

Neon PostgreSQL stores admin users, hashed sessions, app config, notices, themes, update settings, crash reports, feedback and password-reset PIN hashes. Migration `sql/002_admin_password_reset.sql` creates the reset-token table.

## Android/Firebase setup

Both Android apps read `app_config/backend_base_url` from Firebase RTDB at startup. `google-services.json` supplies Firebase project/database configuration; no backend URL or RTDB URL is compiled into BuildConfig. See `../FIREBASE_CONFIGURATION.md` for the required RTDB value and read-only rules.

## Free Music app behavior

Vesper Music does not perform subscription, payment, license or device-authorization checks. Backend connectivity is optional and used only for public configuration, announcements, feedback/crash reporting and optional app updates. Local playback and library access remain available offline.
