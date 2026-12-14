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
  sampleRate?: number;
  bitDepth?: number;
  bitrate?: number;
  channels?: number;
  size: number;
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

export type VisualizerMode = 'spectrum' | 'waveform' | 'radial' | 'off';

export type RepeatMode = 'off' | 'all' | 'one';

export type HomeTab =
  | 'home'
  | 'songs'
  | 'playlists'
  | 'favorites'
  | 'folders'
  | 'artists'
  | 'albums';

export type SortOrder = 'date-desc' | 'date-asc' | 'title-asc';

export type ThemeStyle =
  | 'obsidian'
  | 'glassic'
  | 'midnight-aurora'
  | 'sunset-ember'
  | 'emerald-abyss'
  | 'crimson-horizon'
  | 'cobalt-horizon'
  | 'solid-pitch'
  | 'solid-slate'
  | 'solid-espresso'
  | 'dynamic-artwork';

export interface DynamicPalette {
  primary: string;
  secondary: string;
  surfaceTint: string;
}

export interface AudioEngineSettings {
  themeStyle: ThemeStyle;
  remoteThemeId?: string | null;
  dynamicColorsEnabled: boolean;
  wallpaperBlur: number; // px (0 - 40)
  wallpaperDim: number; // alpha (0.2 - 0.85)
  crossfadeSeconds: number; // 0 to 12 seconds
  gaplessEnabled: boolean;
  playbackSpeed: number; // 0.5 to 2.0
  volume: number; // 0 to 1
  muted: boolean;
  visualizerMode: VisualizerMode;
  visualizerEnabled: boolean;
  waveProgressEnabled: boolean;
  artworkRotationEnabled: boolean;
  miniPlayerEnabled: boolean;
  minTrackSeconds: number;
  resumeOnLaunch: boolean;
  librarySort: SortOrder;
  foldersGridView: boolean;
  artistsGridView: boolean;
  albumsGridView: boolean;
}

export interface StorageQuotaInfo {
  usageBytes: number;
  quotaBytes: number;
  cachedTracksCount: number;
}

export interface UpdateConfig {
  updateEnabled: boolean;
  forceUpdate: boolean;
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  apkDownloadUrl: string;
  apkSha256: string;
  changelog: string;
  updatedAt: number;
}

export interface RemoteTheme {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  cardSurface: string;
  solidSurface: string;
  accent: string;
  accentSecondary: string;
  isFullSolid: boolean;
  enabled: boolean;
  sortOrder: number;
  updatedAt: number;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'release' | 'warning';
  ctaLabel: string;
  ctaUrl: string;
  dismissible: boolean;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppLinksConfig {
  rateAppUrl: string;
  shareAppText: string;
  shareAppUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  updatedAt: number;
}

export interface CrashReportItem {
  id: string;
  appVersion: string;
  versionCode: number;
  deviceModel: string;
  androidVersion: string;
  sdkInt: number;
  stackTrace: string;
  resolved: boolean;
  createdAt: number;
}

export interface FeedbackItem {
  id: string;
  senderName: string;
  contact: string;
  category: 'bug' | 'feature' | 'general';
  message: string;
  appVersion: string;
  deviceModel: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt: number;
}

export interface AuditLogItem {
  id: string;
  action: string;
  summary: string;
  createdAt: number;
}

export interface PublicRuntimeSnapshot {
  revision: number;
  updateConfig: UpdateConfig;
  remoteThemes: RemoteTheme[];
  announcements: Announcement[];
  links: AppLinksConfig;
}

export interface ClientBootstrapResult {
  allowed: boolean;
  blocked: boolean;
  updateAvailable: boolean;
  revision: number;
  rtdbUrl: string | null;
  updateConfig: UpdateConfig;
  remoteThemes: RemoteTheme[];
  announcements: Announcement[];
  links: AppLinksConfig;
}

export interface AdminAuthStatus {
  mode: 'env' | 'claimed' | 'unclaimed';
  configured: boolean;
  storage: 'neon' | 'local-preview';
  firebaseRtdbConfigured: boolean;
  rtdbUrl: string | null;
}

export interface AdminOverview {
  revision: number;
  storage: 'neon' | 'local-preview';
  firebaseRtdbConfigured: boolean;
  rtdbUrl: string | null;
  updateConfig: UpdateConfig;
  remoteThemes: RemoteTheme[];
  announcements: Announcement[];
  links: AppLinksConfig;
  crashReports: CrashReportItem[];
  feedback: FeedbackItem[];
  auditLogs: AuditLogItem[];
}
