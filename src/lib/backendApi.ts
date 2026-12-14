import type {
  AdminAuthStatus,
  AdminOverview,
  Announcement,
  AppLinksConfig,
  ClientBootstrapResult,
  PublicRuntimeSnapshot,
  RemoteTheme,
  UpdateConfig,
} from '../types/audio';

const ADMIN_TOKEN_KEY = 'vesper_admin_bearer_token';

export const DEFAULT_APP_LINKS: AppLinksConfig = {
  rateAppUrl: 'https://play.google.com/store/apps/details?id=com.vesper.music',
  shareAppText:
    'Listen to lossless offline audio with Vesper Music! Download or connect:',
  shareAppUrl: 'https://t.me/androidcus',
  telegramUrl: 'https://t.me/androidcus',
  whatsappUrl: 'https://wa.me/+256708562567',
  updatedAt: 0,
};

export function getSavedAdminToken(): string | null {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAdminToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getOrCreateDeviceId(): string {
  const key = 'vesper_web_device_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const id = `web-${crypto.randomUUID?.() || Date.now().toString(36)}`;
    window.localStorage.setItem(key, id);
    return id;
  } catch {
    return 'web-preview';
  }
}

export async function bootstrapClient(
  versionCode = 200,
): Promise<ClientBootstrapResult | null> {
  try {
    const res = await fetch('/api/v1/client/bootstrap', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        versionCode,
        deviceId: getOrCreateDeviceId(),
      }),
    });
    const data = (await res.json()) as Partial<ClientBootstrapResult>;
    if (!data || !data.updateConfig) return null;
    if (res.status === 426) {
      return {
        allowed: false,
        blocked: true,
        updateAvailable: true,
        revision: Number(data.revision || 0),
        rtdbUrl: data.rtdbUrl ?? null,
        updateConfig: data.updateConfig,
        remoteThemes: [],
        announcements: [],
        links: DEFAULT_APP_LINKS,
      };
    }
    if (!res.ok) return null;
    return {
      allowed: Boolean(data.allowed),
      blocked: Boolean(data.blocked),
      updateAvailable: Boolean(data.updateAvailable),
      revision: Number(data.revision || 0),
      rtdbUrl: data.rtdbUrl ?? null,
      updateConfig: data.updateConfig,
      remoteThemes: Array.isArray(data.remoteThemes) ? data.remoteThemes : [],
      announcements: Array.isArray(data.announcements) ? data.announcements : [],
      links: data.links ?? DEFAULT_APP_LINKS,
    };
  } catch {
    return null;
  }
}

export function subscribeClientStream(
  onSnapshot: (snapshot: PublicRuntimeSnapshot) => void,
): () => void {
  if (typeof EventSource === 'undefined') return () => {};
  let closed = false;
  const es = new EventSource('/api/v1/client/stream');
  es.addEventListener('sync', (evt) => {
    if (closed) return;
    try {
      const parsed = JSON.parse((evt as MessageEvent).data) as PublicRuntimeSnapshot;
      if (parsed && parsed.updateConfig) {
        onSnapshot(parsed);
      }
    } catch {
      // Ignore malformed frame
    }
  });
  return () => {
    closed = true;
    es.close();
  };
}

export async function submitUserFeedback(payload: {
  senderName: string;
  contact: string;
  category: 'bug' | 'feature' | 'general';
  message: string;
  appVersion?: string;
}): Promise<{ok: boolean; error?: string}> {
  try {
    const res = await fetch('/api/v1/client/feedback', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        ...payload,
        appVersion: payload.appVersion || '2.0.0',
        deviceModel: navigator.userAgent.slice(0, 80),
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as {error?: string};
      return {ok: false, error: err.error || 'Failed to submit feedback.'};
    }
    return {ok: true};
  } catch {
    return {ok: false, error: 'Network error submitting feedback.'};
  }
}

async function adminFetch<T>(
  path: string,
  token: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, {...options, headers});
  const body = (await res.json().catch(() => ({}))) as T & {error?: string};
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body;
}

export function getAdminAuthStatus(): Promise<AdminAuthStatus> {
  return adminFetch<AdminAuthStatus>('/api/v1/admin/auth/status', null);
}

export async function claimAdminPasscode(passcode: string): Promise<string> {
  const res = await adminFetch<{token: string}>(
    '/api/v1/admin/auth/bootstrap',
    null,
    {
      method: 'POST',
      body: JSON.stringify({passcode}),
    },
  );
  saveAdminToken(res.token);
  return res.token;
}

export async function loginAdminPasscode(passcode: string): Promise<string> {
  const res = await adminFetch<{token: string}>(
    '/api/v1/admin/auth/login',
    null,
    {
      method: 'POST',
      body: JSON.stringify({passcode}),
    },
  );
  saveAdminToken(res.token);
  return res.token;
}

export function getAdminOverview(token: string): Promise<AdminOverview> {
  return adminFetch<AdminOverview>('/api/v1/admin/overview', token);
}

export function saveAdminUpdateConfig(
  token: string,
  config: Omit<UpdateConfig, 'updatedAt'>,
) {
  return adminFetch<{updateConfig: UpdateConfig}>(
    '/api/v1/admin/update-config',
    token,
    {
      method: 'PUT',
      body: JSON.stringify(config),
    },
  );
}

export function cancelAdminUpdate(token: string) {
  return adminFetch<{updateConfig: UpdateConfig}>(
    '/api/v1/admin/update-config/cancel',
    token,
    {method: 'POST'},
  );
}

export function saveAdminTheme(
  token: string,
  theme: Omit<RemoteTheme, 'id' | 'updatedAt'> & {id?: string},
) {
  const path = theme.id
    ? `/api/v1/admin/themes/${encodeURIComponent(theme.id)}`
    : '/api/v1/admin/themes';
  return adminFetch<{theme: RemoteTheme}>(path, token, {
    method: theme.id ? 'PUT' : 'POST',
    body: JSON.stringify(theme),
  });
}

export function deleteAdminTheme(token: string, id: string) {
  return adminFetch<{deleted: boolean}>(
    `/api/v1/admin/themes/${encodeURIComponent(id)}`,
    token,
    {method: 'DELETE'},
  );
}

export function saveAdminAnnouncement(
  token: string,
  item: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & {id?: string},
) {
  const path = item.id
    ? `/api/v1/admin/announcements/${encodeURIComponent(item.id)}`
    : '/api/v1/admin/announcements';
  return adminFetch<{announcement: Announcement}>(path, token, {
    method: item.id ? 'PUT' : 'POST',
    body: JSON.stringify(item),
  });
}

export function deleteAdminAnnouncement(token: string, id: string) {
  return adminFetch<{deleted: boolean}>(
    `/api/v1/admin/announcements/${encodeURIComponent(id)}`,
    token,
    {method: 'DELETE'},
  );
}

export function saveAdminLinks(
  token: string,
  links: Omit<AppLinksConfig, 'updatedAt'>,
) {
  return adminFetch<{links: AppLinksConfig}>('/api/v1/admin/links', token, {
    method: 'PUT',
    body: JSON.stringify(links),
  });
}

export function setAdminCrashResolved(
  token: string,
  id: string,
  resolved: boolean,
) {
  return adminFetch<{ok: boolean}>(
    `/api/v1/admin/crashes/${encodeURIComponent(id)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({resolved}),
    },
  );
}

export function deleteAdminCrash(token: string, id: string) {
  return adminFetch<{deleted: boolean}>(
    `/api/v1/admin/crashes/${encodeURIComponent(id)}`,
    token,
    {method: 'DELETE'},
  );
}

export function setAdminFeedbackStatus(
  token: string,
  id: string,
  status: 'new' | 'reviewed' | 'resolved',
) {
  return adminFetch<{ok: boolean}>(
    `/api/v1/admin/feedback/${encodeURIComponent(id)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({status}),
    },
  );
}

export function deleteAdminFeedback(token: string, id: string) {
  return adminFetch<{deleted: boolean}>(
    `/api/v1/admin/feedback/${encodeURIComponent(id)}`,
    token,
    {method: 'DELETE'},
  );
}
