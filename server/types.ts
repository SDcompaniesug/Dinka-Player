export interface UpdateConfig {
  id?: number;
  updateEnabled: boolean;
  forceUpdate: boolean;
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  apkDownloadUrl: string;
  apkSha256: string;
  expectedSignerSha256: string;
  changelog: string;
  updateDialogTitle: string;
  updateDialogMessage: string;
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
  isGlass: boolean;
  showTopSheen: boolean;
  isDynamic: boolean;
  enabled: boolean;
  sortOrder: number;
  updatedAt: number;
}

export type AnnouncementType = 'announcement' | 'update' | 'theme';

export interface Announcement {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'release' | 'warning';
  type: AnnouncementType;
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

export interface DeviceTokenRecord {
  id: string;
  deviceIdHash: string;
  fcmToken: string;
  topic: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  passwordHash: string;
  role: string;
  active: boolean;
  lastLoginAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface AdminSessionRecord {
  id: string;
  adminId: string;
  tokenHash: string;
  expiresAt: number;
  revokedAt: number | null;
  lastSeenAt: number;
  ipHash: string;
  userAgent: string;
}

export interface AdminPasswordResetRecord {
  id: string;
  adminId: string;
  pinHash: string;
  attempts: number;
  verifiedAt: number | null;
  expiresAt: number;
  createdAt: number;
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
  adminId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string;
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
