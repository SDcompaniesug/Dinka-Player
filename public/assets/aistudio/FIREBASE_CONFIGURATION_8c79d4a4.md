# Vesper Firebase configuration

Both Android apps use their module-local `google-services.json` to initialize Firebase. No Firebase Realtime Database URL or backend API URL is compiled into BuildConfig or stored in Android preferences.

## Required Realtime Database value

Create this string value in the Firebase Realtime Database:

```json
{
  "app_config": {
    "backend_base_url": "https://vesper-api-gamma.vercel.app"
  }
}
```

The exact key read by both apps is `app_config/backend_base_url`. It must be readable by unauthenticated app clients; only trusted administrators should be able to write it. A suitable starting point for RTDB rules is:

```json
{
  "rules": {
    "app_config": {
      "backend_base_url": { ".read": true, ".write": false }
    },
    ".read": false,
    ".write": false
  }
}
```

Use Firebase Console → Realtime Database → Data to create the value, then publish rules that allow public read access only to this exact config key. Do not allow public writes.

The apps use the backend's HTTPS SSE endpoint for live admin changes. The database URL itself is discovered through `google-services.json` and Firebase SDK initialization.
