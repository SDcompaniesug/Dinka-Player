import {createSign} from 'node:crypto';
import type {Announcement, PublicRuntimeSnapshot, UpdateConfig} from './types';

interface FirebaseServiceAccount {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

let firebaseTokenCache = {token: '', expiresAt: 0};

function clean(value: unknown, max = 512): string {
  return String(value ?? '').trim().slice(0, max);
}

function getServiceAccount(): FirebaseServiceAccount {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (!raw) return {};
    return JSON.parse(raw) as FirebaseServiceAccount;
  } catch {
    return {};
  }
}

function normalizeRtdbUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const isFirebaseRtdbHost =
      host.endsWith('.firebaseio.com') || host.endsWith('.firebasedatabase.app');
    if (!isFirebaseRtdbHost) return null;
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getFirebaseDatabaseUrl(): string {
  return (
    normalizeRtdbUrl(process.env.FIREBASE_DATABASE_URL) ||
    normalizeRtdbUrl(process.env.FIREBASE_RTDB_URL) ||
    ''
  );
}

export function isFirebaseAdminConfigured(): boolean {
  const sa = getServiceAccount();
  return Boolean(sa.client_email && sa.private_key && sa.project_id);
}

export function isFirebaseRtdbConfigured(): boolean {
  const base = getFirebaseDatabaseUrl();
  if (!base) return false;
  return isFirebaseAdminConfigured() || Boolean(process.env.FIREBASE_RTDB_URL?.trim());
}

export function getPublicFirebaseRtdbUrl(): string {
  return getFirebaseDatabaseUrl();
}

export async function getFirebaseAccessToken(): Promise<string> {
  if (firebaseTokenCache.token && firebaseTokenCache.expiresAt > Date.now() + 60_000) {
    return firebaseTokenCache.token;
  }
  const sa = getServiceAccount();
  if (!sa.client_email || !sa.private_key) {
    throw new Error('Firebase service account is not configured');
  }
  const b64 = (value: string) => Buffer.from(value).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const header = b64(JSON.stringify({alg: 'RS256', typ: 'JWT'}));
  const payload = b64(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${payload}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(sa.private_key, 'base64url');
  const assertion = `${unsigned}.${signature}`;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!response.ok || !data.access_token) {
    throw new Error('Unable to authenticate with Firebase');
  }
  firebaseTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
  return data.access_token;
}

export async function firebaseBackendUrl(value?: string): Promise<string> {
  const base = getFirebaseDatabaseUrl();
  if (!base) {
    throw new Error('FIREBASE_DATABASE_URL is not configured');
  }
  const accessToken = await getFirebaseAccessToken();
  const url = `${base}/app_config/backend_base_url.json`;
  const response = await fetch(url, {
    method: value === undefined ? 'GET' : 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    ...(value === undefined ? {} : {body: JSON.stringify(value)}),
  });
  if (!response.ok) {
    throw new Error(`Firebase Realtime Database request failed (${response.status})`);
  }
  const result = await response.json().catch(() => null);
  return typeof result === 'string' ? result : '';
}

export async function sendFcmMessage(input: {
  topic?: string;
  token?: string;
  data: Record<string, string>;
}): Promise<{sent: boolean; messageName?: string; error?: string}> {
  const sa = getServiceAccount();
  if (!sa.project_id || !sa.client_email || !sa.private_key) {
    return {sent: false, error: 'Firebase service account is not configured'};
  }
  try {
    const accessToken = await getFirebaseAccessToken();
    const title = clean(input.data.title, 180) || 'Vesper Music';
    const body = clean(input.data.message, 500) || 'Tap to view details.';
    const tag = clean(input.data.announcementId || input.data.type, 100) || 'vesper_alert';
    const message: Record<string, unknown> = {
      notification: {
        title,
        body,
      },
      data: input.data,
      android: {
        priority: 'HIGH',
        ttl: '86400s',
        notification: {
          channel_id: 'vesper_heads_up_v3',
          notification_priority: 'PRIORITY_MAX',
          default_sound: true,
          default_vibrate_timings: true,
          default_light_settings: true,
          visibility: 'PUBLIC',
          icon: 'ic_notifications',
          tag,
        },
      },
    };
    if (input.token) {
      message.token = input.token;
    } else {
      message.topic = input.topic || 'vesper_all';
    }
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({message}),
      },
    );
    const result = (await response.json().catch(() => ({}))) as {name?: string};
    if (!response.ok) {
      return {sent: false, error: `FCM send failed (${response.status})`};
    }
    return {sent: true, messageName: result.name || ''};
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'FCM send failed',
    };
  }
}

export async function sendFcmAnnouncement(
  announcement: Pick<Announcement, 'id' | 'title' | 'message' | 'severity'> & {
    ctaLabel?: string;
    ctaUrl?: string;
  },
) {
  return sendFcmMessage({
    topic: 'vesper_all',
    data: {
      type: 'announcement',
      announcementId: String(announcement.id),
      title: clean(announcement.title, 180),
      message: clean(announcement.message, 4000),
      severity: clean(announcement.severity, 16) || 'info',
      ctaLabel: clean(announcement.ctaLabel, 80),
      ctaUrl: clean(announcement.ctaUrl, 2048),
    },
  });
}

export async function sendFcmUpdate(
  update: Pick<
    UpdateConfig,
    'updateDialogTitle' | 'updateDialogMessage' | 'latestVersionCode' | 'latestVersionName'
  >,
) {
  return sendFcmMessage({
    topic: 'vesper_all',
    data: {
      type: 'update',
      announcementId: `update_${String(update.latestVersionCode)}`,
      title:
        clean(update.updateDialogTitle, 180) ||
        'A new release of Vesper Music is ready to download & install.',
      message: clean(update.updateDialogMessage, 500),
      latestVersionCode: String(update.latestVersionCode),
      latestVersionName: clean(update.latestVersionName, 64),
    },
  });
}

export async function pushSnapshotToFirebaseRtdb(
  snapshot: PublicRuntimeSnapshot,
): Promise<{synced: boolean; error?: string}> {
  const baseUrl = getFirebaseDatabaseUrl();
  if (!baseUrl) {
    return {synced: false, error: 'FIREBASE_DATABASE_URL not configured'};
  }

  try {
    const headers: Record<string, string> = {'Content-Type': 'application/json'};
    let targetUrl = `${baseUrl}/vesper/public.json`;

    if (isFirebaseAdminConfigured()) {
      const token = await getFirebaseAccessToken();
      headers.Authorization = `Bearer ${token}`;
    } else if (process.env.FIREBASE_RTDB_AUTH?.trim()) {
      targetUrl = `${targetUrl}?auth=${encodeURIComponent(
        process.env.FIREBASE_RTDB_AUTH.trim(),
      )}`;
    } else {
      return {synced: false, error: 'Firebase Admin credentials not configured'};
    }

    const res = await fetch(targetUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(snapshot),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return {
        synced: false,
        error: `Firebase RTDB HTTP ${res.status}: ${detail.slice(0, 140)}`,
      };
    }
    return {synced: true};
  } catch (err) {
    return {
      synced: false,
      error: err instanceof Error ? err.message : 'Firebase RTDB push failed',
    };
  }
}
