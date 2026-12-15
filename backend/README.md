# Vesper Backend (`vesper-neon-api`)

Production REST API for Vesper Music (`com.vesper.music`) and Vesper Admin (`com.admin.vesper`).

- Hosting: Vercel (`https://vesper-api-gamma.vercel.app`)
- Database: Neon PostgreSQL (`VESPER_DATABASE_URL` / `DATABASE_URL`)
- Config & Push: Firebase Realtime Database (`app_config/backend_base_url`) & Firebase Cloud Messaging HTTP v1 (topic `vesper_all` + device tokens)
- Email Recovery: Resend 6-digit PIN reset

See:
- `API_DOCS.md`
- `DEPLOYMENT.md`
- `FIREBASE_CONFIGURATION.md`
- `sql/001_initial_schema.sql` through `sql/004_update_dialog_title.sql`
