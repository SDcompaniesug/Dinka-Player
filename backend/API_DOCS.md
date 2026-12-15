# Vesper Backend API Documentation

Base URL (production): `https://vesper-api-gamma.vercel.app`

All protected admin endpoints require:
`Authorization: Bearer <admin_session_token>`

Standard response envelope on `/api/*` endpoints:
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully"
}
```
Errors:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request"
  }
}
```

## 1. Health & Configuration

- `GET /api/health` (Public) — Returns `{ ok: true, service: "vesper-api", storage: "neon" }`.
- `GET /api/status` (Public) — Returns service health, `firebaseRtdbConfigured`, `resendConfigured`, and `revision`.
- `GET /api/app/config` (Public) — Returns public `links`, `revision`, `themesCount`, `announcementsCount`.
- `GET /api/admin/config` (Admin) — Returns current `backendBaseUrl` from Firebase RTDB plus status flags.
- `GET /api/admin/config/backend-url` & `GET /api/v1/admin/config/backend-url` (Admin) — Reads Firebase RTDB `app_config/backend_base_url`.
- `PUT /api/admin/config/backend-url` & `PUT /api/v1/admin/config/backend-url` (Admin) — Body `{ "backendBaseUrl": "https://..." }`. Validates HTTPS and writes Firebase RTDB `app_config/backend_base_url`.

## 2. Administrator Authentication

- `GET /api/v1/admin/auth/status` (Public) — Returns `{ mode, configured, storage, firebaseRtdbConfigured, rtdbUrl, resendConfigured }`.
- `POST /api/admin/login` & `POST /api/v1/admin/auth/login` (Public) — Body `{ "email": "shakda256@gmail.com", "password": "..." }`. Returns `{ token, email, role }` (12-hour opaque session). Errors: `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED`.
- `POST /api/admin/logout` & `POST /api/v1/admin/auth/logout` (Admin) — Revokes current bearer session.
- `GET /api/admin/me` & `GET /api/v1/admin/auth/me` (Admin) — Returns `{ id, email, role }`.
- `POST /api/admin/forgot-password` & `POST /api/v1/admin/auth/password-reset/request` (Public) — Body `{ "email": "..." }`. Sends 6-digit PIN via Resend (10-min TTL, SHA-256 stored). Never discloses unknown emails.
- `POST /api/admin/verify-pin` & `POST /api/v1/admin/auth/password-reset/verify` (Public) — Body `{ "email": "...", "pin": "123456" }`. Validates PIN with 5-attempt lockout.
- `POST /api/admin/reset-password` & `POST /api/v1/admin/auth/password-reset/confirm` (Public) — Body `{ "email": "...", "pin": "123456", "newPassword": "..." }`. Enforces >= 8 chars, updates scrypt hash, deletes PIN, revokes all active sessions.

## 3. Application Updates

- `GET /api/app/update?versionCode=2` (Public) — Returns `{ versionName, versionCode, minSupportedVersionCode, apkUrl, apkDownloadUrl, apkSha256, changelog, dialogTitle, updateDialogTitle, updateDialogMessage, forceUpdate, cancelUpdate, isAvailable, updateAvailable, blocked }`.
- `POST /api/v1/client/bootstrap` (Public) — Body `{ deviceId, versionCode, versionName, androidSdk }`. Returns `200` (or `426` when forced below `minSupportedVersionCode`) with `updateConfig`, `remoteThemes`, `announcements`, `links`, `revision`.
- `GET /api/v1/client/stream` (Public) — Server-Sent Events stream emitting `sync` events on revision changes.
- `GET /api/admin/updates` (Admin) — Lists update configurations.
- `POST /api/admin/updates`, `PUT /api/admin/updates/:id`, `PUT /api/v1/admin/update-config` (Admin) — Saves update policy (`updateEnabled`, `forceUpdate`, `latestVersionCode`, `latestVersionName`, `minSupportedVersionCode`, `apkDownloadUrl`, `apkSha256`, `changelog`, `updateDialogTitle`, `updateDialogMessage`) and pushes topic `vesper_all` FCM update alert when enabled.
- `POST /api/admin/updates/:id/publish` (Admin) — Enables and sends FCM update push.
- `DELETE /api/admin/updates/:id` & `POST /api/v1/admin/update-config/cancel` (Admin) — Disables active/forced update and clears minimum version block.

## 4. Announcements & Push Notifications

- `GET /api/app/announcements` (Public) — Returns active announcements.
- `GET /api/admin/announcements` (Admin) — Lists all announcements.
- `POST /api/admin/announcements` & `POST /api/v1/admin/announcements` (Admin) — Creates announcement and pushes FCM `vesper_all` notification when active.
- `PUT /api/admin/announcements/:id` & `PUT /api/v1/admin/announcements/:id` (Admin) — Updates announcement.
- `DELETE /api/admin/announcements/:id` & `DELETE /api/v1/admin/announcements/:id` (Admin) — Deletes announcement.
- `POST /api/admin/announcements/:id/publish` (Admin) — Activates and sends FCM `vesper_all` push.
- `POST /api/admin/notifications/send` (Admin) — Sends FCM push to `{ fcmToken, title, message }` or `{ topic, title, message }`.
- `POST /api/admin/notifications/topic` (Admin) — Sends FCM topic push (defaults to `vesper_all`).

## 5. Themes

- `GET /api/app/themes` (Public) — Returns published (`enabled = true`) themes.
- `GET /api/admin/themes` (Admin) — Lists all themes.
- `POST /api/admin/themes` & `POST /api/v1/admin/themes` (Admin) — Creates theme. Returns `409 DUPLICATE_SLUG` if slug already exists.
- `PUT /api/admin/themes/:id` & `PUT /api/v1/admin/themes/:id` (Admin) — Edits theme (`409` on slug conflict).
- `POST /api/admin/themes/:id/publish` & `/unpublish` (Admin) — Toggles `enabled` and bumps revision.
- `DELETE /api/admin/themes/:id` & `DELETE /api/v1/admin/themes/:id` (Admin) — Deletes theme.

## 6. Device FCM Registration, Inbox & Admin Overview

- `POST /api/app/devices/register` (Public) — Registers `{ deviceId, fcmToken, topic }`.
- `PUT /api/app/devices/token` (Public) — Refreshes `{ deviceId, fcmToken, topic }`.
- `DELETE /api/app/devices/token` (Public) — Deactivates `{ deviceId }` or `{ fcmToken }`.
- `POST /api/v1/client/crashes` & `POST /api/v1/client/feedback` (Public, rate-limited).
- `GET /api/v1/admin/overview`, `PUT /api/v1/admin/links`, `PATCH/DELETE /api/v1/admin/crashes/:id`, `PATCH/DELETE /api/v1/admin/feedback/:id` (Admin).
