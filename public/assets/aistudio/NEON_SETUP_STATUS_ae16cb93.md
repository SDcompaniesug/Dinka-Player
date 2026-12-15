# Vesper production setup status

- Production API: `https://vesper-api-gamma.vercel.app`
- Database: Neon PostgreSQL
- Admin authentication: server-side email/password with opaque bearer sessions
- Password reset: six-digit email PIN flow implemented; configure Resend credentials to enable delivery
- Mobile backend discovery: Firebase RTDB `app_config/backend_base_url`
- Android modules use `google-services.json`; backend and RTDB URLs are not BuildConfig fields
- Vesper Music is free; no entitlement, payment, license or device verification blocks playback
- Admin app opens on Dashboard / system overview
