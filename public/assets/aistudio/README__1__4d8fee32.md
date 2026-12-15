# Vesper Music + Vesper Admin

This project contains the native Android Music app, native Android Admin app, and backend source/migrations.

## Android modules

- `android/` — `com.vesper.music`
- `android-admin/` — `com.admin.vesper`

Both modules use their own `app/google-services.json` with Firebase's Google Services Gradle plugin and Firebase Realtime Database SDK. Neither module compiles a backend URL or RTDB URL into `BuildConfig` or Gradle properties.

## Firebase RTDB bootstrap value

Add `app_config/backend_base_url` in Realtime Database with the string value `https://vesper-api-gamma.vercel.app`. The exact RTDB rules and setup notes are in `FIREBASE_CONFIGURATION.md`.

## App behavior

- Vesper Music is free. It does not require account, subscription, payment, license, or device verification. Backend failure never blocks the local library or playback.
- The Music app header has Search, Notifications, and Settings actions.
- Vesper Admin starts on the Dashboard overview.
- Admin login uses email/password against the backend; credentials are never embedded in the APK.
- Password reset uses a server-generated six-digit PIN with a 10-minute expiry. Email delivery requires Resend configuration on Vercel.

## Build

From `android/` run `./gradlew assembleRelease`.
From `android-admin/` run `./gradlew assembleRelease`.

Both release builds use the existing project signing configuration. Run release builds in CI or a machine with Android SDK and Gradle distribution access.

## Backend

The Vercel production backend is linked to `SDcompaniesug/Vesper-Project`; Neon PostgreSQL is the database. Backend auth/reset implementation and migration source are under `backend/` in this bundle. Review the production repo's `src/index.mjs` before applying the legacy admin-account migration described in `ADMIN_SETUP.md`.


## December 2026 UI and notification refresh
- Vesper Music announcements are delivered as Android system notifications after the app syncs, and are listed on a dedicated Notifications screen rather than inline Home banners.
- The notification bell shows an unread indicator until the Notifications screen is opened.
- Update prompt is centered, has no outline stroke, and uses the concise Update action label.
- Vesper Admin exposes Notices from the header, uses a five-item bottom navigation, labels Security as Settings, and includes the authenticated Firebase app API URL editor.
- Admin theme rows include a preview action; previous-version blocking is controlled by the Force Update switch.
- Admin signing SHA-256 is shown as a reference value; no local signature pinning was added.


## December 2026 update-fix snapshot

- Vesper Music app version: **2.1.2 (versionCode 4)**. This is a version-only release bump; no unrelated user-app features or changelog screens were added.
- APK updater now normalizes GitHub `raw` / `blob` URLs, follows common HTTPS redirects, and rejects HTML/error pages that are not APK files.
- Vesper Admin now has an editable update-dialog title, separate Force Update and Cancel Update switches, and a server-side confirmation step after publishing a theme.
- FCM uses a fresh high-importance Android notification channel with the device default notification sound and vibration.
- The Neon database migration `backend/sql/004_update_dialog_title.sql` adds the editable update title column. This migration has already been applied to the configured Vesper database.

### Production backend source

The production backend is maintained in [SDcompaniesug/Vesper-Project](https://github.com/SDcompaniesug/Vesper-Project). The update/title/theme backend changes are deployed from commit `c8c6955057ec56fa6ce74e5e5e237d38a48f5330` to `https://vesper-api-gamma.vercel.app`. Use that repository as the source of truth for future backend deployments.
