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
