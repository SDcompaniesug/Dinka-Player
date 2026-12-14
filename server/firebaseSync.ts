import type {PublicRuntimeSnapshot} from './types';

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

export function isFirebaseRtdbConfigured(): boolean {
  return normalizeRtdbUrl(process.env.FIREBASE_RTDB_URL) !== null;
}

export function getPublicFirebaseRtdbUrl(): string {
  return normalizeRtdbUrl(process.env.FIREBASE_RTDB_URL) || '';
}

export async function pushSnapshotToFirebaseRtdb(
  snapshot: PublicRuntimeSnapshot,
): Promise<{synced: boolean; error?: string}> {
  const baseUrl = normalizeRtdbUrl(process.env.FIREBASE_RTDB_URL);
  if (!baseUrl) {
    return {synced: false, error: 'FIREBASE_RTDB_URL not configured'};
  }

  const authToken = process.env.FIREBASE_RTDB_AUTH?.trim();
  const targetUrl = authToken
    ? `${baseUrl}/vesper/public.json?auth=${encodeURIComponent(authToken)}`
    : `${baseUrl}/vesper/public.json`;

  try {
    const res = await fetch(targetUrl, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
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
