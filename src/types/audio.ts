export type AudioFormat =
  | 'FLAC'
  | 'ALAC'
  | 'WAV'
  | 'AIFF'
  | 'OPUS'
  | 'OGG'
  | 'AAC'
  | 'M4A'
  | 'MP3'
  | 'WEBM'
  | 'AUDIO';

export interface LyricLine {
  time: number; // seconds, -1 for unsynced lines
  text: string;
}

export interface LyricsData {
  synced: boolean;
  lines: LyricLine[];
  raw: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  format: AudioFormat;
  isLossless: boolean;
  sampleRate?: number; // e.g. 44100, 48000, 96000
  bitDepth?: number; // e.g. 16, 24
  bitrate?: number; // kbps
  channels?: number;
  size: number; // bytes
  year?: number;
  genre?: string;
  folder?: string;
  coverArtUrl?: string;
  lyrics?: LyricsData;
  favorite: boolean;
  playCount: number;
  dateAdded: number;
  source: 'device' | 'android' | 'sample';
  cachedOffline: boolean;
  // Runtime playable reference (native URI or ObjectURL)
  streamUrl?: string;
  fileName?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface EqBand {
  frequency: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface EqPreset {
  id: string;
  name: string;
  preamp: number;
  gains: number[]; // 10 bands
  isCustom?: boolean;
}

export type VisualizerMode = 'spectrum' | 'waveform' | 'radial' | 'off';

export type RepeatMode = 'off' | 'all' | 'one';

export type LibraryTab =
  | 'tracks'
  | 'albums'
  | 'artists'
  | 'playlists'
  | 'folders'
  | 'offline';

export interface AudioEngineSettings {
  eqEnabled: boolean;
  preamp: number;
  gains: number[];
  activePresetId: string;
  bassBoost: number; // 0 to 12 dB
  spatialWidth: number; // 0 to 100 %
  limiterEnabled: boolean;
  crossfadeSeconds: number; // 0 to 12 seconds
  gaplessEnabled: boolean;
  playbackSpeed: number; // 0.5 to 2.0
  volume: number; // 0 to 1
  muted: boolean;
  visualizerMode: VisualizerMode;
}

export interface StorageQuotaInfo {
  usageBytes: number;
  quotaBytes: number;
  cachedTracksCount: number;
}
