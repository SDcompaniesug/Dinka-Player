# Vesper Firebase Configuration

Both Android apps (`android/` -> `com.vesper.music` and `android-admin/` -> `com.admin.vesper`) initialize Firebase via their module-local `app/google-services.json`. Neither module stores the Realtime Database URL or backend API URL in `BuildConfig` or Gradle properties.

## 1. Realtime Database Entry

In Firebase Console -> Realtime Database -> Data, ensure:

```json
{
  "app_config": {
    "backend_base_url": "https://vesper-api-gamma.vercel.app"
  }
}
```

## 2. Security Rules

Restrict public access so clients can only read `app_config/backend_base_url` and only the authenticated backend service account can write:

```json
{
  "rules": {
    "app_config": {
      "backend_base_url": {
        ".read": true,
        ".write": false
      }
    },
    ".read": false,
    ".write": false
  }
}
```

## 3. Firebase Cloud Messaging

- Vesper Music automatically subscribes to topic `vesper_all` and registers/refreshes its FCM token via `/api/app/devices/register` and `/api/app/devices/token`.
- The backend uses `FIREBASE_SERVICE_ACCOUNT_JSON` (OAuth2 JWT -> `https://fcm.googleapis.com/v1/projects/{project_id}/messages:send`) to broadcast updates and announcements as high-priority Android data payloads so foreground, background, and closed apps all handle delivery and history sync.
