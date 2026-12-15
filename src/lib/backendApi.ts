import type {
  AppLinksConfig,
  ClientBootstrapResult,
  PublicRuntimeSnapshot,
} from '../types/audio';

export const DEFAULT_APP_LINKS: AppLinksConfig = {
  rateAppUrl: 'https://play.google.com/store/apps/details?id=com.vesper.music',
  shareAppText:
    'Listen to lossless offline audio with Vesper Music! Download or connect:',
  shareAppUrl: 'https://t.me/androidcus',
  telegramUrl: 'https://t.me/androidcus',
  whatsappUrl: 'https://wa.me/+256708562567',
  updatedAt: 0,
};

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
