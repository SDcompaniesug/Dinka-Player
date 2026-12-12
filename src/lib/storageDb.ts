import type {
  AudioEngineSettings,
  EqPreset,
  LyricsData,
  Playlist,
  StorageQuotaInfo,
  Track,
} from '../types/audio';

const DB_NAME = 'vesper-audio-db';
const DB_VERSION = 1;

interface StoredTrackRecord {
  track: Omit<Track, 'streamUrl' | 'coverArtUrl'>;
  audioBlob?: Blob;
  coverBlob?: Blob;
  staticCoverUrl?: string;
}

const DEFAULT_SETTINGS: AudioEngineSettings = {
  eqEnabled: true,
  preamp: 0,
  gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  activePresetId: 'audiophile',
  bassBoost: 1.5,
  spatialWidth: 18,
  limiterEnabled: true,
  crossfadeSeconds: 4,
  gaplessEnabled: true,
  playbackSpeed: 1,
  volume: 0.85,
  muted: false,
  visualizerMode: 'spectrum',
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('tracks')) {
        db.createObjectStore('tracks', {keyPath: 'track.id'});
      }
      if (!db.objectStoreNames.contains('playlists')) {
        db.createObjectStore('playlists', {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readonly');
    const req = tx.objectStore('kv').get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite');
    const req = tx.objectStore('kv').put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

const activeObjectUrls = new Map<string, string>();
const activeCoverUrls = new Map<string, string>();

function hydrateTrack(record: StoredTrackRecord): Track {
  const {track, audioBlob, coverBlob, staticCoverUrl} = record;
  let streamUrl = activeObjectUrls.get(track.id);
  if (!streamUrl && audioBlob) {
    streamUrl = URL.createObjectURL(audioBlob);
    activeObjectUrls.set(track.id, streamUrl);
  }

  let coverArtUrl = activeCoverUrls.get(track.id) ?? staticCoverUrl;
  if (!activeCoverUrls.has(track.id) && coverBlob) {
    coverArtUrl = URL.createObjectURL(coverBlob);
    activeCoverUrls.set(track.id, coverArtUrl);
  }

  return {
    ...track,
    streamUrl,
    coverArtUrl,
  };
}

export async function saveTrackToDb(
  track: Track,
  audioBlob?: Blob,
  coverBlob?: Blob,
): Promise<Track> {
  const db = await openDb();
  const existing = await getTrackRecord(track.id);

  const finalAudioBlob = audioBlob ?? existing?.audioBlob;
  const finalCoverBlob = coverBlob ?? existing?.coverBlob;
  const {streamUrl: _s, coverArtUrl: _c, ...serializable} = track;

  const record: StoredTrackRecord = {
    track: {
      ...serializable,
      cachedOffline: Boolean(finalAudioBlob) || track.source === 'android',
    },
    audioBlob: finalAudioBlob,
    coverBlob: finalCoverBlob,
    staticCoverUrl:
      finalCoverBlob || !track.coverArtUrl || track.coverArtUrl.startsWith('blob:')
        ? existing?.staticCoverUrl
        : track.coverArtUrl,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const req = tx.objectStore('tracks').put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });

  return hydrateTrack(record);
}

async function getTrackRecord(id: string): Promise<StoredTrackRecord | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const req = tx.objectStore('tracks').get(id);
    req.onsuccess = () => resolve(req.result as StoredTrackRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllTracksFromDb(): Promise<Track[]> {
  const db = await openDb();
  const records = await new Promise<StoredTrackRecord[]>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const req = tx.objectStore('tracks').getAll();
    req.onsuccess = () => resolve((req.result as StoredTrackRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  return records.map(hydrateTrack);
}

export async function updateTrackMetadataInDb(
  trackId: string,
  patch: Partial<Pick<Track, 'title' | 'artist' | 'album' | 'genre' | 'year' | 'favorite' | 'playCount' | 'lyrics' | 'cachedOffline'>>,
): Promise<Track | null> {
  const existing = await getTrackRecord(trackId);
  if (!existing) return null;
  const updated: StoredTrackRecord = {
    ...existing,
    track: {
      ...existing.track,
      ...patch,
    },
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const req = tx.objectStore('tracks').put(updated);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  return hydrateTrack(updated);
}

export async function deleteTrackFromDb(trackId: string): Promise<void> {
  const url = activeObjectUrls.get(trackId);
  if (url) {
    URL.revokeObjectURL(url);
    activeObjectUrls.delete(trackId);
  }
  const coverUrl = activeCoverUrls.get(trackId);
  if (coverUrl) {
    URL.revokeObjectURL(coverUrl);
    activeCoverUrls.delete(trackId);
  }
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const req = tx.objectStore('tracks').delete(trackId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearAudioCacheOnly(): Promise<void> {
  const db = await openDb();
  const records = await new Promise<StoredTrackRecord[]>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const req = tx.objectStore('tracks').getAll();
    req.onsuccess = () => resolve((req.result as StoredTrackRecord[]) || []);
    req.onerror = () => reject(req.error);
  });

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const store = tx.objectStore('tracks');
    for (const rec of records) {
      store.delete(rec.track.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeSampleTracksFromDb(): Promise<void> {
  const db = await openDb();
  const records = await new Promise<StoredTrackRecord[]>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const req = tx.objectStore('tracks').getAll();
    req.onsuccess = () => resolve((req.result as StoredTrackRecord[]) || []);
    req.onerror = () => reject(req.error);
  });

  const sampleIds = records
    .filter((r) => r.track.source === 'sample')
    .map((r) => r.track.id);
  if (sampleIds.length === 0) return;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const store = tx.objectStore('tracks');
    for (const id of sampleIds) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveTrackLyrics(trackId: string, lyrics: LyricsData): Promise<Track | null> {
  return updateTrackMetadataInDb(trackId, {lyrics});
}

export async function loadPlaylistsFromDb(): Promise<Playlist[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('playlists', 'readonly');
    const req = tx.objectStore('playlists').getAll();
    req.onsuccess = () => resolve((req.result as Playlist[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function savePlaylistToDb(playlist: Playlist): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('playlists', 'readwrite');
    const req = tx.objectStore('playlists').put(playlist);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deletePlaylistFromDb(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('playlists', 'readwrite');
    const req = tx.objectStore('playlists').delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadSettings(): Promise<AudioEngineSettings> {
  try {
    const saved = await kvGet<Partial<AudioEngineSettings>>('engine_settings');
    return {...DEFAULT_SETTINGS, ...(saved || {})};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AudioEngineSettings): Promise<void> {
  await kvSet('engine_settings', settings);
}

export async function loadCustomPresets(): Promise<EqPreset[]> {
  try {
    return (await kvGet<EqPreset[]>('custom_eq_presets')) || [];
  } catch {
    return [];
  }
}

export async function saveCustomPresets(presets: EqPreset[]): Promise<void> {
  await kvSet('custom_eq_presets', presets);
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  try {
    await kvSet('music_dir_handle', handle);
  } catch {
    // Some browsers disallow serializing handles
  }
}

export async function loadDirectoryHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  try {
    return await kvGet<FileSystemDirectoryHandle>('music_dir_handle');
  } catch {
    return undefined;
  }
}

export async function savePlaybackResume(trackId: string | null, position: number): Promise<void> {
  try {
    await kvSet('playback_resume', {trackId, position});
  } catch {
    // Ignore storage error
  }
}

export async function loadPlaybackResume(): Promise<{trackId: string | null; position: number}> {
  try {
    return (await kvGet<{trackId: string | null; position: number}>('playback_resume')) || {
      trackId: null,
      position: 0,
    };
  } catch {
    return {trackId: null, position: 0};
  }
}

export async function getStorageQuotaInfo(cachedTracksCount: number): Promise<StorageQuotaInfo> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      return {
        usageBytes: estimate.usage || 0,
        quotaBytes: estimate.quota || 0,
        cachedTracksCount,
      };
    } catch {
      // Fallback below
    }
  }
  return {usageBytes: 0, quotaBytes: 0, cachedTracksCount};
}
