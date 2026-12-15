# Admin authentication setup

The Admin app now posts email and password to the server. Do not put either credential in Android source, Gradle properties, or the APK.

Vercel project environment variables already configured:

- `ADMIN_EMAIL` — the owner email supplied by the project owner
- `ADMIN_INITIAL_PASSWORD` — the owner password supplied by the project owner

The deployed database currently contains a legacy admin row whose username is `owner`. The production login route has been changed to email/password, but the existing row still needs its username/password hash migrated to the configured owner credentials before login can succeed. The migration-aware `ensureConfiguredAdmin()` implementation is in `backend/src/index.mjs` in this bundle. Apply the corresponding logic to the Vercel repository's root `src/index.mjs` and redeploy, or perform the account migration securely in Neon. Do not insert the plaintext password into SQL or source control.

## Password reset email

The six-digit PIN endpoints and UI are implemented. Delivery uses Resend and requires these Vercel production environment variables:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (must be a sender/domain verified in Resend)

The PIN expires after 10 minutes. Only a SHA-256 hash is stored in Neon. Successful reset revokes all existing admin sessions. Email reset remains unavailable until the Resend variables are configured.
