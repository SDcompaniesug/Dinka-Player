import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {Pool} from 'pg';
import type {
  AdminPasswordResetRecord,
  AdminSessionRecord,
  AdminUserRecord,
  Announcement,
  AnnouncementType,
  AppLinksConfig,
  AuditLogItem,
  CrashReportItem,
  DeviceTokenRecord,
  FeedbackItem,
  PublicRuntimeSnapshot,
  RemoteTheme,
  UpdateConfig,
} from './types';

interface LocalStoreData {
  revision: number;
  themesSeeded?: boolean;
  adminUsers: AdminUserRecord[];
  adminSessions: AdminSessionRecord[];
  passwordResets: AdminPasswordResetRecord[];
  deviceTokens: DeviceTokenRecord[];
  updateConfig: UpdateConfig;
  remoteThemes: RemoteTheme[];
  announcements: Announcement[];
  links: AppLinksConfig;
  crashes: CrashReportItem[];
  feedback: FeedbackItem[];
  auditLogs: AuditLogItem[];
}

export class DuplicateSlugError extends Error {
  constructor(message = 'A theme with this name already exists. Choose a different name.') {
    super(message);
    this.name = 'DuplicateSlugError';
  }
}

export const DEFAULT_UPDATE_TITLE =
  'A new release of Vesper Music is ready to download & install.';
export const DEFAULT_UPDATE_MESSAGE =
  'An updated version is available. Download it to get the latest improvements.';

export const DEFAULT_USER_SIGNING_SHA256 =
  'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3';

const DEFAULT_UPDATE_CONFIG: UpdateConfig = {
  id: 1,
  updateEnabled: false,
  forceUpdate: false,
  latestVersionCode: 2,
  latestVersionName: '2.0.0',
  minSupportedVersionCode: 2,
  apkDownloadUrl: '',
  apkSha256: '',
  expectedSignerSha256: DEFAULT_USER_SIGNING_SHA256,
  changelog: 'Initial release of Vesper Music 2.0.0.',
  updateDialogTitle: DEFAULT_UPDATE_TITLE,
  updateDialogMessage: DEFAULT_UPDATE_MESSAGE,
  updatedAt: Date.now(),
};

const DEFAULT_LINKS: AppLinksConfig = {
  rateAppUrl: 'https://play.google.com/store/apps/details?id=com.vesper.music',
  shareAppText: 'Listen to lossless offline music with Vesper Music!',
  shareAppUrl: 'https://t.me/androidcus',
  telegramUrl: 'https://t.me/androidcus',
  whatsappUrl: 'https://wa.me/+256708562567',
  updatedAt: Date.now(),
};

export const DEFAULT_VESPER_THEMES: Array<Omit<RemoteTheme, 'updatedAt'>> = [
  {
    id: 'builtin_obsidian_dark',
    slug: 'obsidian-dark',
    name: 'Obsidian Dark',
    subtitle: 'Obsidian & champagne copper',
    bgTop: '#111521',
    bgMid: '#0A0C13',
    bgBottom: '#06070B',
    cardSurface: '#171C29',
    solidSurface: '#151925',
    accent: '#E5A478',
    accentSecondary: '#C9785C',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: true,
    isDynamic: false,
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'builtin_pure_glassic',
    slug: 'pure-glassic',
    name: 'Pure Glassic',
    subtitle: 'Liquid frosted studio glass',
    bgTop: '#12264A',
    bgMid: '#0B1730',
    bgBottom: '#050A14',
    cardSurface: '#1D355E',
    solidSurface: '#10203B',
    accent: '#7DD3FC',
    accentSecondary: '#C4B5FD',
    isFullSolid: false,
    isGlass: true,
    showTopSheen: true,
    isDynamic: false,
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'builtin_midnight_aurora',
    slug: 'midnight-aurora',
    name: 'Midnight Aurora',
    subtitle: 'Electric violet nebula',
    bgTop: '#24144F',
    bgMid: '#120C29',
    bgBottom: '#06060F',
    cardSurface: '#1B1438',
    solidSurface: '#171130',
    accent: '#A78BFA',
    accentSecondary: '#38BDF8',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: true,
    isDynamic: false,
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'builtin_sunset_ember',
    slug: 'sunset-ember',
    name: 'Sunset Ember',
    subtitle: 'Crimson dusk & coral glow',
    bgTop: '#431521',
    bgMid: '#1D0B12',
    bgBottom: '#090406',
    cardSurface: '#241118',
    solidSurface: '#1E0E14',
    accent: '#FB7185',
    accentSecondary: '#FDBA74',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: true,
    isDynamic: false,
    enabled: true,
    sortOrder: 4,
  },
  {
    id: 'builtin_emerald_abyss',
    slug: 'emerald-abyss',
    name: 'Emerald Abyss',
    subtitle: 'Bioluminescent deep emerald',
    bgTop: '#0A352A',
    bgMid: '#071B17',
    bgBottom: '#040B09',
    cardSurface: '#0F2621',
    solidSurface: '#0D211D',
    accent: '#34D399',
    accentSecondary: '#10B981',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: true,
    isDynamic: false,
    enabled: true,
    sortOrder: 5,
  },
  {
    id: 'builtin_crimson_horizon',
    slug: 'crimson-horizon',
    name: 'Crimson Horizon',
    subtitle: 'Velvet ruby horizon',
    bgTop: '#26080E',
    bgMid: '#130508',
    bgBottom: '#080305',
    cardSurface: '#220C12',
    solidSurface: '#1D090F',
    accent: '#F43F5E',
    accentSecondary: '#E11D48',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: false,
    isDynamic: false,
    enabled: true,
    sortOrder: 6,
  },
  {
    id: 'builtin_cobalt_horizon',
    slug: 'cobalt-horizon',
    name: 'Cobalt Horizon',
    subtitle: 'Royal sapphire azure',
    bgTop: '#091936',
    bgMid: '#071022',
    bgBottom: '#040710',
    cardSurface: '#101F3B',
    solidSurface: '#0D1A33',
    accent: '#3B82F6',
    accentSecondary: '#60A5FA',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: false,
    isDynamic: false,
    enabled: true,
    sortOrder: 7,
  },
  {
    id: 'builtin_pitch_black',
    slug: 'pitch-black',
    name: 'Pitch Black',
    subtitle: 'OLED black & platinum',
    bgTop: '#050507',
    bgMid: '#050507',
    bgBottom: '#050507',
    cardSurface: '#121318',
    solidSurface: '#101116',
    accent: '#E4E4E7',
    accentSecondary: '#94A3B8',
    isFullSolid: true,
    isGlass: false,
    showTopSheen: false,
    isDynamic: false,
    enabled: true,
    sortOrder: 8,
  },
  {
    id: 'builtin_graphite_slate',
    slug: 'graphite-slate',
    name: 'Graphite Slate',
    subtitle: 'Gunmetal & periwinkle',
    bgTop: '#161B26',
    bgMid: '#161B26',
    bgBottom: '#161B26',
    cardSurface: '#212838',
    solidSurface: '#1D2331',
    accent: '#818CF8',
    accentSecondary: '#6366F1',
    isFullSolid: true,
    isGlass: false,
    showTopSheen: false,
    isDynamic: false,
    enabled: true,
    sortOrder: 9,
  },
  {
    id: 'builtin_espresso_cocoa',
    slug: 'espresso-cocoa',
    name: 'Espresso Cocoa',
    subtitle: 'Roast mocha & caramel',
    bgTop: '#1B120E',
    bgMid: '#1B120E',
    bgBottom: '#1B120E',
    cardSurface: '#2A1D16',
    solidSurface: '#241812',
    accent: '#D97706',
    accentSecondary: '#B45309',
    isFullSolid: true,
    isGlass: false,
    showTopSheen: false,
    isDynamic: false,
    enabled: true,
    sortOrder: 10,
  },
  {
    id: 'builtin_dynamic_colors',
    slug: 'dynamic-colors',
    name: 'Dynamic Colors',
    subtitle: 'Adaptive wallpaper iris',
    bgTop: '#101A26',
    bgMid: '#0A1019',
    bgBottom: '#06090F',
    cardSurface: '#152030',
    solidSurface: '#121C2B',
    accent: '#2DD4BF',
    accentSecondary: '#818CF8',
    isFullSolid: false,
    isGlass: false,
    showTopSheen: true,
    isDynamic: true,
    enabled: true,
    sortOrder: 11,
  },
];

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [salt, key] = stored.split(':');
    if (!salt || !key) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(key, 'hex');
    return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class VesperBackendStore {
  private pool: Pool | null = null;
  private isNeonConnected = false;
  private readonly fallbackPath = path.resolve(
    process.cwd(),
    '.data',
    'vesper_store.json',
  );
  private fallbackData: LocalStoreData | null = null;

  async init(): Promise<void> {
    const dbUrl = (process.env.VESPER_DATABASE_URL || process.env.DATABASE_URL)?.trim();
    if (dbUrl) {
      const needsSsl =
        dbUrl.includes('sslmode=require') ||
        dbUrl.includes('neon.tech') ||
        !dbUrl.includes('localhost');
      const pool = new Pool({
        connectionString: dbUrl,
        ssl: needsSsl ? {rejectUnauthorized: false} : undefined,
        max: 5,
      });
      await pool.query('SELECT 1');
      this.pool = pool;
      this.isNeonConnected = true;
      await this.migrateNeonSchema(pool);
    } else {
      this.isNeonConnected = false;
      this.loadFallbackStore();
    }
  }

  hasNeon(): boolean {
    return this.isNeonConnected && this.pool !== null;
  }

  async ping(): Promise<boolean> {
    if (this.pool) {
      await this.pool.query('SELECT 1');
      return true;
    }
    return true;
  }

  private async migrateNeonSchema(pool: Pool): Promise<void> {
    await pool.query(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;

      CREATE TABLE IF NOT EXISTS admin_users (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner',
        active BOOLEAN NOT NULL DEFAULT TRUE,
        last_login_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS admin_sessions (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        ip_hash TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS admin_password_resets (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        pin_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        verified_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY,
        revision BIGINT NOT NULL DEFAULT 1,
        themes_seeded BOOLEAN NOT NULL DEFAULT FALSE,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS update_config (
        id INTEGER PRIMARY KEY,
        update_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        force_update BOOLEAN NOT NULL DEFAULT FALSE,
        latest_version_code INTEGER NOT NULL DEFAULT 2,
        latest_version_name TEXT NOT NULL DEFAULT '2.0.0',
        min_supported_version_code INTEGER NOT NULL DEFAULT 2,
        apk_download_url TEXT NOT NULL DEFAULT '',
        apk_sha256 TEXT NOT NULL DEFAULT '',
        expected_signer_sha256 TEXT NOT NULL DEFAULT 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3',
        changelog TEXT NOT NULL DEFAULT '',
        update_dialog_title TEXT NOT NULL DEFAULT 'A new release of Vesper Music is ready to download & install.',
        update_dialog_message TEXT NOT NULL DEFAULT 'An updated version is available. Download it to get the latest improvements.',
        updated_by TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS remote_themes (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL DEFAULT '',
        bg_top TEXT NOT NULL,
        bg_mid TEXT NOT NULL,
        bg_bottom TEXT NOT NULL,
        card_surface TEXT NOT NULL,
        solid_surface TEXT NOT NULL,
        accent TEXT NOT NULL,
        accent_secondary TEXT NOT NULL,
        is_full_solid BOOLEAN NOT NULL DEFAULT FALSE,
        is_glass BOOLEAN NOT NULL DEFAULT FALSE,
        show_top_sheen BOOLEAN NOT NULL DEFAULT TRUE,
        is_dynamic BOOLEAN NOT NULL DEFAULT FALSE,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'info',
        notification_type TEXT NOT NULL DEFAULT 'announcement',
        cta_label TEXT NOT NULL DEFAULT '',
        cta_url TEXT NOT NULL DEFAULT '',
        dismissible BOOLEAN NOT NULL DEFAULT TRUE,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS app_links (
        id INTEGER PRIMARY KEY,
        rate_app_url TEXT NOT NULL,
        share_app_text TEXT NOT NULL,
        share_app_url TEXT NOT NULL,
        telegram_url TEXT NOT NULL,
        whatsapp_url TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS device_sessions (
        device_id_hash TEXT PRIMARY KEY,
        app_version TEXT NOT NULL DEFAULT '',
        version_code INTEGER NOT NULL DEFAULT 0,
        android_sdk INTEGER NOT NULL DEFAULT 0,
        allowed BOOLEAN NOT NULL DEFAULT TRUE,
        blocked_reason TEXT NOT NULL DEFAULT '',
        session_token_hash TEXT NOT NULL DEFAULT '',
        last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS device_tokens (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        device_id_hash TEXT NOT NULL UNIQUE,
        fcm_token TEXT NOT NULL,
        topic TEXT NOT NULL DEFAULT 'vesper_all',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS crash_reports (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        app_version TEXT NOT NULL,
        version_code INTEGER NOT NULL,
        device_model TEXT NOT NULL,
        android_version TEXT NOT NULL,
        sdk_int INTEGER NOT NULL,
        stack_trace TEXT NOT NULL,
        resolved BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS feedback (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        sender_name TEXT NOT NULL,
        contact TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'general',
        message TEXT NOT NULL,
        app_version TEXT NOT NULL,
        device_model TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        admin_id TEXT,
        action TEXT NOT NULL,
        resource_type TEXT NOT NULL DEFAULT '',
        resource_id TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL DEFAULT '',
        ip_hash TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      ALTER TABLE admin_password_resets
        ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE admin_password_resets
        ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
      ALTER TABLE update_config
        ADD COLUMN IF NOT EXISTS update_dialog_title TEXT NOT NULL DEFAULT 'A new release of Vesper Music is ready to download & install.';
      ALTER TABLE update_config
        ADD COLUMN IF NOT EXISTS update_dialog_message TEXT NOT NULL DEFAULT 'An updated version is available. Download it to get the latest improvements.';
      ALTER TABLE update_config
        ADD COLUMN IF NOT EXISTS expected_signer_sha256 TEXT NOT NULL DEFAULT 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3';
      ALTER TABLE audit_logs
        ADD COLUMN IF NOT EXISTS resource_type TEXT NOT NULL DEFAULT '';
      ALTER TABLE audit_logs
        ADD COLUMN IF NOT EXISTS resource_id TEXT NOT NULL DEFAULT '';
      ALTER TABLE app_state
        ADD COLUMN IF NOT EXISTS themes_seeded BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE remote_themes
        ADD COLUMN IF NOT EXISTS is_glass BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE remote_themes
        ADD COLUMN IF NOT EXISTS show_top_sheen BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE remote_themes
        ADD COLUMN IF NOT EXISTS is_dynamic BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE announcements
        ADD COLUMN IF NOT EXISTS notification_type TEXT NOT NULL DEFAULT 'announcement';
      UPDATE announcements
        SET notification_type = 'theme'
        WHERE notification_type = 'announcement' AND title ILIKE 'New Theme:%';
      UPDATE announcements
        SET notification_type = 'update'
        WHERE notification_type = 'announcement' AND title ILIKE 'New Update%';

      CREATE INDEX IF NOT EXISTS idx_admin_sessions_token_hash ON admin_sessions (token_hash);
      CREATE INDEX IF NOT EXISTS idx_admin_password_resets_admin_id ON admin_password_resets (admin_id);
      CREATE INDEX IF NOT EXISTS idx_remote_themes_enabled_sort ON remote_themes (enabled, sort_order);
      CREATE INDEX IF NOT EXISTS idx_announcements_active_updated ON announcements (active, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_device_tokens_active ON device_tokens (is_active);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
    `);

    await pool.query(
      `INSERT INTO app_state (id, revision, themes_seeded) VALUES (1, 1, FALSE) ON CONFLICT (id) DO NOTHING`,
    );
    await pool.query(
      `INSERT INTO update_config (
        id, update_enabled, force_update, latest_version_code, latest_version_name,
        min_supported_version_code, apk_download_url, apk_sha256, expected_signer_sha256, changelog,
        update_dialog_title, update_dialog_message
      ) VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (id) DO NOTHING`,
      [
        DEFAULT_UPDATE_CONFIG.updateEnabled,
        DEFAULT_UPDATE_CONFIG.forceUpdate,
        DEFAULT_UPDATE_CONFIG.latestVersionCode,
        DEFAULT_UPDATE_CONFIG.latestVersionName,
        DEFAULT_UPDATE_CONFIG.minSupportedVersionCode,
        DEFAULT_UPDATE_CONFIG.apkDownloadUrl,
        DEFAULT_UPDATE_CONFIG.apkSha256,
        DEFAULT_UPDATE_CONFIG.expectedSignerSha256,
        DEFAULT_UPDATE_CONFIG.changelog,
        DEFAULT_UPDATE_CONFIG.updateDialogTitle,
        DEFAULT_UPDATE_CONFIG.updateDialogMessage,
      ],
    );
    await pool.query(
      `INSERT INTO app_links (
        id, rate_app_url, share_app_text, share_app_url, telegram_url, whatsapp_url
      ) VALUES (1, $1, $2, $3, $4, $5)
      ON CONFLICT (id) DO NOTHING`,
      [
        DEFAULT_LINKS.rateAppUrl,
        DEFAULT_LINKS.shareAppText,
        DEFAULT_LINKS.shareAppUrl,
        DEFAULT_LINKS.telegramUrl,
        DEFAULT_LINKS.whatsappUrl,
      ],
    );

    const stateRes = await pool.query(`SELECT themes_seeded FROM app_state WHERE id = 1`);
    const alreadySeeded = Boolean(stateRes.rows[0]?.themes_seeded);
    if (!alreadySeeded) {
      for (const theme of DEFAULT_VESPER_THEMES) {
        await pool.query(
          `INSERT INTO remote_themes (
             id, slug, name, subtitle, bg_top, bg_mid, bg_bottom,
             card_surface, solid_surface, accent, accent_secondary,
             is_full_solid, is_glass, show_top_sheen, is_dynamic, enabled, sort_order
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
           ON CONFLICT (slug) DO NOTHING`,
          [
            theme.id,
            theme.slug,
            theme.name,
            theme.subtitle,
            theme.bgTop,
            theme.bgMid,
            theme.bgBottom,
            theme.cardSurface,
            theme.solidSurface,
            theme.accent,
            theme.accentSecondary,
            theme.isFullSolid,
            theme.isGlass,
            theme.showTopSheen,
            theme.isDynamic,
            theme.enabled,
            theme.sortOrder,
          ],
        );
      }
      await pool.query(`UPDATE app_state SET themes_seeded = TRUE WHERE id = 1`);
    }
  }

  private loadFallbackStore(): LocalStoreData {
    if (this.fallbackData) return this.fallbackData;
    const dir = path.dirname(this.fallbackPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, {recursive: true});
    }
    if (fs.existsSync(this.fallbackPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(this.fallbackPath, 'utf8'),
        ) as Partial<LocalStoreData>;
        let themesSeeded = Boolean(parsed.themesSeeded);
        const rawThemes: RemoteTheme[] = Array.isArray(parsed.remoteThemes)
          ? parsed.remoteThemes.map((t) => ({
              ...t,
              isGlass: Boolean((t as Partial<RemoteTheme>).isGlass),
              showTopSheen: (t as Partial<RemoteTheme>).showTopSheen !== false,
              isDynamic: Boolean((t as Partial<RemoteTheme>).isDynamic),
            }))
          : [];
        if (!themesSeeded) {
          const existingSlugs = new Set(rawThemes.map((t) => t.slug));
          const now = Date.now();
          for (const dt of DEFAULT_VESPER_THEMES) {
            if (!existingSlugs.has(dt.slug)) {
              rawThemes.push({...dt, updatedAt: now});
            }
          }
          themesSeeded = true;
        }
        const normalized: LocalStoreData = {
          revision: Number(parsed.revision || 1),
          themesSeeded,
          adminUsers: Array.isArray(parsed.adminUsers) ? parsed.adminUsers : [],
          adminSessions: Array.isArray(parsed.adminSessions) ? parsed.adminSessions : [],
          passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
          deviceTokens: Array.isArray(parsed.deviceTokens) ? parsed.deviceTokens : [],
          updateConfig: {
            ...DEFAULT_UPDATE_CONFIG,
            ...(parsed.updateConfig || {}),
            expectedSignerSha256:
              parsed.updateConfig?.expectedSignerSha256 ?? DEFAULT_USER_SIGNING_SHA256,
            updateDialogTitle:
              parsed.updateConfig?.updateDialogTitle || DEFAULT_UPDATE_TITLE,
            updateDialogMessage:
              parsed.updateConfig?.updateDialogMessage || DEFAULT_UPDATE_MESSAGE,
          },
          remoteThemes: rawThemes,
          announcements: Array.isArray(parsed.announcements)
            ? parsed.announcements.map((a) => {
                const rawType = (a as Partial<Announcement>).type;
                const titleLower = String(a.title || '').toLowerCase();
                const type: AnnouncementType =
                  rawType === 'update' || titleLower.startsWith('new update')
                    ? 'update'
                    : rawType === 'theme' || titleLower.startsWith('new theme:')
                      ? 'theme'
                      : 'announcement';
                return {...a, type};
              })
            : [],
          links: {...DEFAULT_LINKS, ...(parsed.links || {})},
          crashes: Array.isArray(parsed.crashes) ? parsed.crashes : [],
          feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
        this.fallbackData = normalized;
        if (!parsed.themesSeeded) {
          this.saveFallbackStore();
        }
        return normalized;
      } catch {
        // Reinitialize corrupted store cleanly
      }
    }
    const now = Date.now();
    const fresh: LocalStoreData = {
      revision: 1,
      themesSeeded: true,
      adminUsers: [],
      adminSessions: [],
      passwordResets: [],
      deviceTokens: [],
      updateConfig: {...DEFAULT_UPDATE_CONFIG},
      remoteThemes: DEFAULT_VESPER_THEMES.map((t) => ({...t, updatedAt: now})),
      announcements: [],
      links: {...DEFAULT_LINKS},
      crashes: [],
      feedback: [],
      auditLogs: [],
    };
    this.fallbackData = fresh;
    this.saveFallbackStore();
    return fresh;
  }

  private saveFallbackStore(): void {
    if (!this.fallbackData) return;
    const dir = path.dirname(this.fallbackPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, {recursive: true});
    }
    fs.writeFileSync(
      this.fallbackPath,
      JSON.stringify(this.fallbackData, null, 2),
      'utf8',
    );
  }

  private async bumpRevision(): Promise<number> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE app_state SET revision = revision + 1, updated_at = now() WHERE id = 1 RETURNING revision`,
      );
      return Number(r.rows[0]?.revision || 1);
    }
    const data = this.loadFallbackStore();
    data.revision = Number(data.revision || 0) + 1;
    this.saveFallbackStore();
    return data.revision;
  }

  // ---------------------------------------------------------------------------
  // ADMIN USERS, SESSIONS & PASSWORD RESET
  // ---------------------------------------------------------------------------
  async ensureConfiguredAdmin(): Promise<void> {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase().slice(0, 254);
    const password = String(process.env.ADMIN_INITIAL_PASSWORD || '');
    if (!email || !password) return;

    if (this.pool) {
      const found = await this.pool.query(
        'SELECT id, password_hash, active FROM admin_users WHERE lower(username) = lower($1) LIMIT 1',
        [email],
      );
      if (found.rowCount) {
        const current = found.rows[0];
        if (!current.active || !verifyPassword(password, String(current.password_hash))) {
          await this.pool.query(
            'UPDATE admin_users SET password_hash = $1, active = TRUE, updated_at = now() WHERE id = $2',
            [hashPassword(password), current.id],
          );
        }
        return;
      }
      const legacy = await this.pool.query(
        "SELECT id FROM admin_users WHERE username = 'owner' AND active = TRUE LIMIT 1",
      );
      if (legacy.rowCount) {
        await this.pool.query(
          'UPDATE admin_users SET username = $1, password_hash = $2, updated_at = now() WHERE id = $3',
          [email, hashPassword(password), legacy.rows[0].id],
        );
        return;
      }
      const count = await this.pool.query('SELECT count(*)::int AS n FROM admin_users');
      if (Number(count.rows[0].n) === 0) {
        await this.pool.query(
          `INSERT INTO admin_users (username, password_hash, role) VALUES ($1, $2, 'owner')`,
          [email, hashPassword(password)],
        );
      }
      return;
    }

    const data = this.loadFallbackStore();
    const now = Date.now();
    const found = data.adminUsers.find((u) => u.username.toLowerCase() === email);
    if (found) {
      if (!found.active || !verifyPassword(password, found.passwordHash)) {
        found.passwordHash = hashPassword(password);
        found.active = true;
        found.updatedAt = now;
        this.saveFallbackStore();
      }
      return;
    }
    const legacy = data.adminUsers.find((u) => u.username === 'owner' && u.active);
    if (legacy) {
      legacy.username = email;
      legacy.passwordHash = hashPassword(password);
      legacy.updatedAt = now;
      this.saveFallbackStore();
      return;
    }
    if (data.adminUsers.length === 0) {
      data.adminUsers.push({
        id: `adm_${crypto.randomUUID()}`,
        username: email,
        passwordHash: hashPassword(password),
        role: 'owner',
        active: true,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      });
      this.saveFallbackStore();
    }
  }

  async getAdminCount(): Promise<number> {
    if (this.pool) {
      const r = await this.pool.query('SELECT count(*)::int AS n FROM admin_users');
      return Number(r.rows[0]?.n || 0);
    }
    return this.loadFallbackStore().adminUsers.length;
  }

  async bootstrapInitialAdmin(
    emailOrOwner: string,
    password: string,
  ): Promise<AdminUserRecord | null> {
    const username = emailOrOwner.trim().toLowerCase() || 'owner';
    const hashed = hashPassword(password);
    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const count = await client.query('SELECT count(*)::int AS n FROM admin_users');
        if (Number(count.rows[0].n) > 0) {
          await client.query('ROLLBACK');
          return null;
        }
        const r = await client.query(
          `INSERT INTO admin_users (username, password_hash, role) VALUES ($1, $2, 'owner') RETURNING *`,
          [username, hashed],
        );
        await client.query('COMMIT');
        return mapAdminUserRow(r.rows[0]);
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }
    const data = this.loadFallbackStore();
    if (data.adminUsers.length > 0) return null;
    const now = Date.now();
    const user: AdminUserRecord = {
      id: `adm_${crypto.randomUUID()}`,
      username,
      passwordHash: hashed,
      role: 'owner',
      active: true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    data.adminUsers.push(user);
    this.saveFallbackStore();
    return user;
  }

  async authenticateAdmin(email: string, password: string): Promise<AdminUserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) return null;
    if (this.pool) {
      const r = await this.pool.query(
        'SELECT * FROM admin_users WHERE lower(username) = lower($1) AND active = TRUE LIMIT 1',
        [normalized],
      );
      if (!r.rowCount) return null;
      const user = mapAdminUserRow(r.rows[0]);
      return verifyPassword(password, user.passwordHash) ? user : null;
    }
    const data = this.loadFallbackStore();
    const user = data.adminUsers.find(
      (u) => u.active && u.username.toLowerCase() === normalized,
    );
    if (!user) return null;
    return verifyPassword(password, user.passwordHash) ? user : null;
  }

  async createAdminSession(
    adminId: string,
    ipHash: string,
    userAgent: string,
  ): Promise<string> {
    const raw = crypto.randomBytes(32).toString('base64url');
    const tokenHash = sha256Hex(raw);
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO admin_sessions (admin_id, token_hash, expires_at, ip_hash, user_agent)
         VALUES ($1, $2, now() + interval '12 hours', $3, $4)`,
        [adminId, tokenHash, ipHash, userAgent.slice(0, 512)],
      );
      await this.pool.query('UPDATE admin_users SET last_login_at = now() WHERE id = $1', [
        adminId,
      ]);
      return raw;
    }
    const data = this.loadFallbackStore();
    const now = Date.now();
    data.adminSessions.push({
      id: `ses_${crypto.randomUUID()}`,
      adminId,
      tokenHash,
      expiresAt: now + 12 * 60 * 60 * 1000,
      revokedAt: null,
      lastSeenAt: now,
      ipHash,
      userAgent: userAgent.slice(0, 512),
    });
    const u = data.adminUsers.find((item) => item.id === adminId);
    if (u) u.lastLoginAt = now;
    this.saveFallbackStore();
    return raw;
  }

  async verifyAdminSession(rawToken: string): Promise<{
    sessionId: string;
    adminId: string;
    email: string;
    role: string;
  } | null> {
    if (!rawToken) return null;
    const tokenHash = sha256Hex(rawToken);
    if (this.pool) {
      const r = await this.pool.query(
        `SELECT s.id, s.admin_id, u.username, u.role
         FROM admin_sessions s
         JOIN admin_users u ON u.id = s.admin_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.active = TRUE
         LIMIT 1`,
        [tokenHash],
      );
      if (!r.rowCount) return null;
      await this.pool.query('UPDATE admin_sessions SET last_seen_at = now() WHERE id = $1', [
        r.rows[0].id,
      ]);
      return {
        sessionId: String(r.rows[0].id),
        adminId: String(r.rows[0].admin_id),
        email: String(r.rows[0].username),
        role: String(r.rows[0].role),
      };
    }
    const data = this.loadFallbackStore();
    const now = Date.now();
    const ses = data.adminSessions.find(
      (s) => s.tokenHash === tokenHash && s.revokedAt === null && s.expiresAt > now,
    );
    if (!ses) return null;
    const user = data.adminUsers.find((u) => u.id === ses.adminId && u.active);
    if (!user) return null;
    ses.lastSeenAt = now;
    this.saveFallbackStore();
    return {
      sessionId: ses.id,
      adminId: user.id,
      email: user.username,
      role: user.role,
    };
  }

  async revokeAdminSession(sessionId: string): Promise<void> {
    if (this.pool) {
      await this.pool.query('UPDATE admin_sessions SET revoked_at = now() WHERE id = $1', [
        sessionId,
      ]);
      return;
    }
    const data = this.loadFallbackStore();
    const ses = data.adminSessions.find((s) => s.id === sessionId);
    if (ses) {
      ses.revokedAt = Date.now();
      this.saveFallbackStore();
    }
  }

  async findActiveAdminByEmail(email: string): Promise<{id: string; email: string} | null> {
    const normalized = email.trim().toLowerCase();
    if (this.pool) {
      const r = await this.pool.query(
        'SELECT id, username FROM admin_users WHERE lower(username) = lower($1) AND active = TRUE LIMIT 1',
        [normalized],
      );
      if (!r.rowCount) return null;
      return {id: String(r.rows[0].id), email: String(r.rows[0].username)};
    }
    const u = this.loadFallbackStore().adminUsers.find(
      (item) => item.active && item.username.toLowerCase() === normalized,
    );
    return u ? {id: u.id, email: u.username} : null;
  }

  async createPasswordResetPin(adminId: string, pin: string): Promise<void> {
    const pinHash = sha256Hex(pin);
    if (this.pool) {
      await this.pool.query('DELETE FROM admin_password_resets WHERE admin_id = $1', [adminId]);
      await this.pool.query(
        `INSERT INTO admin_password_resets (admin_id, pin_hash, attempts, expires_at)
         VALUES ($1, $2, 0, now() + interval '10 minutes')`,
        [adminId, pinHash],
      );
      return;
    }
    const data = this.loadFallbackStore();
    const now = Date.now();
    data.passwordResets = data.passwordResets.filter((r) => r.adminId !== adminId);
    data.passwordResets.push({
      id: `pr_${crypto.randomUUID()}`,
      adminId,
      pinHash,
      attempts: 0,
      verifiedAt: null,
      expiresAt: now + 10 * 60 * 1000,
      createdAt: now,
    });
    this.saveFallbackStore();
  }

  async deletePasswordResetsForAdmin(adminId: string): Promise<void> {
    if (this.pool) {
      await this.pool.query('DELETE FROM admin_password_resets WHERE admin_id = $1', [adminId]);
      return;
    }
    const data = this.loadFallbackStore();
    data.passwordResets = data.passwordResets.filter((r) => r.adminId !== adminId);
    this.saveFallbackStore();
  }

  async verifyPasswordResetPin(
    email: string,
    pin: string,
  ): Promise<{valid: boolean; error?: string}> {
    const pinHash = sha256Hex(pin);
    const maxAttempts = 5;
    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const r = await client.query(
          `SELECT a.id, pr.id AS reset_id, pr.pin_hash, pr.attempts
           FROM admin_users a
           JOIN admin_password_resets pr ON pr.admin_id = a.id
           WHERE lower(a.username) = lower($1) AND a.active = TRUE AND pr.expires_at > now()
           ORDER BY pr.created_at DESC LIMIT 1 FOR UPDATE OF pr`,
          [email.trim().toLowerCase()],
        );
        if (!r.rowCount) {
          await client.query('ROLLBACK');
          return {valid: false, error: 'Invalid or expired reset PIN'};
        }
        const row = r.rows[0];
        if (Number(row.attempts) >= maxAttempts) {
          await client.query('DELETE FROM admin_password_resets WHERE id = $1', [row.reset_id]);
          await client.query('COMMIT');
          return {valid: false, error: 'Too many incorrect PIN attempts. Request a new PIN.'};
        }
        if (!timingSafeEqualHex(pinHash, String(row.pin_hash))) {
          await client.query(
            'UPDATE admin_password_resets SET attempts = attempts + 1 WHERE id = $1',
            [row.reset_id],
          );
          await client.query('COMMIT');
          return {valid: false, error: 'Invalid or expired reset PIN'};
        }
        await client.query(
          'UPDATE admin_password_resets SET verified_at = now() WHERE id = $1',
          [row.reset_id],
        );
        await client.query('COMMIT');
        return {valid: true};
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    const data = this.loadFallbackStore();
    const now = Date.now();
    const user = data.adminUsers.find(
      (u) => u.active && u.username.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!user) return {valid: false, error: 'Invalid or expired reset PIN'};
    const reset = data.passwordResets.find(
      (pr) => pr.adminId === user.id && pr.expiresAt > now,
    );
    if (!reset) return {valid: false, error: 'Invalid or expired reset PIN'};
    if (reset.attempts >= maxAttempts) {
      data.passwordResets = data.passwordResets.filter((pr) => pr.id !== reset.id);
      this.saveFallbackStore();
      return {valid: false, error: 'Too many incorrect PIN attempts. Request a new PIN.'};
    }
    if (!timingSafeEqualHex(pinHash, reset.pinHash)) {
      reset.attempts += 1;
      this.saveFallbackStore();
      return {valid: false, error: 'Invalid or expired reset PIN'};
    }
    reset.verifiedAt = now;
    this.saveFallbackStore();
    return {valid: true};
  }

  async confirmPasswordReset(
    email: string,
    pin: string,
    newPassword: string,
  ): Promise<{ok: boolean; adminId?: string; error?: string}> {
    const pinHash = sha256Hex(pin);
    const maxAttempts = 5;
    const newHash = hashPassword(newPassword);

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const r = await client.query(
          `SELECT a.id, pr.id AS reset_id, pr.pin_hash, pr.attempts
           FROM admin_users a
           JOIN admin_password_resets pr ON pr.admin_id = a.id
           WHERE lower(a.username) = lower($1) AND a.active = TRUE AND pr.expires_at > now()
           ORDER BY pr.created_at DESC LIMIT 1 FOR UPDATE OF pr`,
          [email.trim().toLowerCase()],
        );
        if (!r.rowCount) {
          await client.query('ROLLBACK');
          return {ok: false, error: 'Invalid or expired reset PIN'};
        }
        const row = r.rows[0];
        if (Number(row.attempts) >= maxAttempts) {
          await client.query('DELETE FROM admin_password_resets WHERE id = $1', [row.reset_id]);
          await client.query('COMMIT');
          return {ok: false, error: 'Too many incorrect PIN attempts. Request a new PIN.'};
        }
        if (!timingSafeEqualHex(pinHash, String(row.pin_hash))) {
          await client.query(
            'UPDATE admin_password_resets SET attempts = attempts + 1 WHERE id = $1',
            [row.reset_id],
          );
          await client.query('COMMIT');
          return {ok: false, error: 'Invalid or expired reset PIN'};
        }
        await client.query(
          'UPDATE admin_users SET password_hash = $1, updated_at = now() WHERE id = $2',
          [newHash, row.id],
        );
        await client.query('DELETE FROM admin_password_resets WHERE admin_id = $1', [row.id]);
        await client.query(
          'UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL',
          [row.id],
        );
        await client.query('COMMIT');
        return {ok: true, adminId: String(row.id)};
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    const data = this.loadFallbackStore();
    const now = Date.now();
    const user = data.adminUsers.find(
      (u) => u.active && u.username.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!user) return {ok: false, error: 'Invalid or expired reset PIN'};
    const reset = data.passwordResets.find(
      (pr) => pr.adminId === user.id && pr.expiresAt > now,
    );
    if (!reset) return {ok: false, error: 'Invalid or expired reset PIN'};
    if (reset.attempts >= maxAttempts) {
      data.passwordResets = data.passwordResets.filter((pr) => pr.id !== reset.id);
      this.saveFallbackStore();
      return {ok: false, error: 'Too many incorrect PIN attempts. Request a new PIN.'};
    }
    if (!timingSafeEqualHex(pinHash, reset.pinHash)) {
      reset.attempts += 1;
      this.saveFallbackStore();
      return {ok: false, error: 'Invalid or expired reset PIN'};
    }
    user.passwordHash = newHash;
    user.updatedAt = now;
    data.passwordResets = data.passwordResets.filter((pr) => pr.adminId !== user.id);
    for (const s of data.adminSessions) {
      if (s.adminId === user.id && s.revokedAt === null) {
        s.revokedAt = now;
      }
    }
    this.saveFallbackStore();
    return {ok: true, adminId: user.id};
  }

  // ---------------------------------------------------------------------------
  // DEVICE SESSIONS & FCM TOKENS
  // ---------------------------------------------------------------------------
  async recordDeviceSession(input: {
    deviceId: string;
    versionName: string;
    versionCode: number;
    androidSdk: number;
    allowed: boolean;
    blockedReason: string;
    grant: string;
  }): Promise<void> {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO device_sessions (
         device_id_hash, app_version, version_code, android_sdk, allowed, blocked_reason, session_token_hash, last_seen_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,now())
       ON CONFLICT (device_id_hash) DO UPDATE SET
         app_version = EXCLUDED.app_version,
         version_code = EXCLUDED.version_code,
         android_sdk = EXCLUDED.android_sdk,
         allowed = EXCLUDED.allowed,
         blocked_reason = EXCLUDED.blocked_reason,
         session_token_hash = EXCLUDED.session_token_hash,
         last_seen_at = now()`,
      [
        sha256Hex(input.deviceId),
        input.versionName.slice(0, 64),
        input.versionCode,
        input.androidSdk,
        input.allowed,
        input.blockedReason.slice(0, 200),
        sha256Hex(input.grant),
      ],
    );
  }

  async upsertDeviceToken(input: {
    deviceId: string;
    fcmToken: string;
    topic?: string;
  }): Promise<DeviceTokenRecord> {
    const deviceIdHash = sha256Hex(input.deviceId);
    const topic = (input.topic || 'vesper_all').trim().slice(0, 100) || 'vesper_all';
    if (this.pool) {
      const r = await this.pool.query(
        `INSERT INTO device_tokens (device_id_hash, fcm_token, topic, is_active)
         VALUES ($1, $2, $3, TRUE)
         ON CONFLICT (device_id_hash) DO UPDATE SET
           fcm_token = EXCLUDED.fcm_token,
           topic = EXCLUDED.topic,
           is_active = TRUE,
           updated_at = now()
         RETURNING *`,
        [deviceIdHash, input.fcmToken.slice(0, 512), topic],
      );
      return mapDeviceTokenRow(r.rows[0]);
    }
    const data = this.loadFallbackStore();
    const now = Date.now();
    const existing = data.deviceTokens.find((t) => t.deviceIdHash === deviceIdHash);
    if (existing) {
      existing.fcmToken = input.fcmToken.slice(0, 512);
      existing.topic = topic;
      existing.isActive = true;
      existing.updatedAt = now;
      this.saveFallbackStore();
      return existing;
    }
    const item: DeviceTokenRecord = {
      id: `dt_${crypto.randomUUID()}`,
      deviceIdHash,
      fcmToken: input.fcmToken.slice(0, 512),
      topic,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    data.deviceTokens.push(item);
    this.saveFallbackStore();
    return item;
  }

  async removeDeviceToken(deviceId?: string, fcmToken?: string): Promise<boolean> {
    const deviceIdHash = deviceId ? sha256Hex(deviceId) : '';
    if (this.pool) {
      if (deviceIdHash) {
        const r = await this.pool.query(
          'UPDATE device_tokens SET is_active = FALSE, updated_at = now() WHERE device_id_hash = $1',
          [deviceIdHash],
        );
        return (r.rowCount ?? 0) > 0;
      }
      if (fcmToken) {
        const r = await this.pool.query(
          'UPDATE device_tokens SET is_active = FALSE, updated_at = now() WHERE fcm_token = $1',
          [fcmToken],
        );
        return (r.rowCount ?? 0) > 0;
      }
      return false;
    }
    const data = this.loadFallbackStore();
    let changed = false;
    for (const item of data.deviceTokens) {
      if (
        (deviceIdHash && item.deviceIdHash === deviceIdHash) ||
        (fcmToken && item.fcmToken === fcmToken)
      ) {
        item.isActive = false;
        item.updatedAt = Date.now();
        changed = true;
      }
    }
    if (changed) this.saveFallbackStore();
    return changed;
  }

  // ---------------------------------------------------------------------------
  // AUDIT LOGS
  // ---------------------------------------------------------------------------
  async addAuditLog(
    action: string,
    summary: string,
    opts?: {adminId?: string | null; resourceType?: string; resourceId?: string; ipHash?: string},
  ): Promise<void> {
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO audit_logs (admin_id, action, resource_type, resource_id, summary, ip_hash)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          opts?.adminId || null,
          action.slice(0, 120),
          (opts?.resourceType || '').slice(0, 80),
          (opts?.resourceId || '').slice(0, 120),
          summary.slice(0, 1000),
          (opts?.ipHash || '').slice(0, 128),
        ],
      );
      return;
    }
    const data = this.loadFallbackStore();
    data.auditLogs.unshift({
      id: `aud_${crypto.randomUUID()}`,
      adminId: opts?.adminId || null,
      action,
      resourceType: opts?.resourceType || '',
      resourceId: opts?.resourceId || '',
      summary,
      createdAt: Date.now(),
    });
    data.auditLogs = data.auditLogs.slice(0, 100);
    this.saveFallbackStore();
  }

  // ---------------------------------------------------------------------------
  // SNAPSHOTS & ADMIN OVERVIEW
  // ---------------------------------------------------------------------------
  async getPublicSnapshot(): Promise<PublicRuntimeSnapshot> {
    if (this.pool) {
      const [metaRes, updRes, themesRes, annRes, linksRes] = await Promise.all([
        this.pool.query(`SELECT revision FROM app_state WHERE id = 1`),
        this.pool.query(`SELECT * FROM update_config WHERE id = 1`),
        this.pool.query(
          `SELECT * FROM remote_themes WHERE enabled = TRUE ORDER BY sort_order ASC, name ASC`,
        ),
        this.pool.query(
          `SELECT * FROM announcements WHERE active = TRUE ORDER BY updated_at DESC`,
        ),
        this.pool.query(`SELECT * FROM app_links WHERE id = 1`),
      ]);
      const revision = Number(metaRes.rows[0]?.revision ?? 1);
      const u = updRes.rows[0];
      const l = linksRes.rows[0];
      return {
        revision,
        updateConfig: u ? mapUpdateRow(u) : {...DEFAULT_UPDATE_CONFIG},
        remoteThemes: themesRes.rows.map(mapThemeRow),
        announcements: annRes.rows.map(mapAnnouncementRow),
        links: l ? mapLinksRow(l) : {...DEFAULT_LINKS},
      };
    }

    const d = this.loadFallbackStore();
    return {
      revision: d.revision,
      updateConfig: {...d.updateConfig},
      remoteThemes: d.remoteThemes
        .filter((t) => t.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      announcements: d.announcements
        .filter((a) => a.active)
        .sort((a, b) => b.updatedAt - a.updatedAt),
      links: {...d.links},
    };
  }

  async getAdminOverview() {
    if (this.pool) {
      const [metaRes, updRes, themesRes, annRes, linksRes, crashRes, fbRes, audRes, devRes] =
        await Promise.all([
          this.pool.query(`SELECT revision FROM app_state WHERE id = 1`),
          this.pool.query(`SELECT * FROM update_config WHERE id = 1`),
          this.pool.query(
            `SELECT * FROM remote_themes ORDER BY sort_order ASC, name ASC`,
          ),
          this.pool.query(`SELECT * FROM announcements ORDER BY updated_at DESC`),
          this.pool.query(`SELECT * FROM app_links WHERE id = 1`),
          this.pool.query(`SELECT * FROM crash_reports ORDER BY created_at DESC LIMIT 100`),
          this.pool.query(`SELECT * FROM feedback ORDER BY created_at DESC LIMIT 100`),
          this.pool.query(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`),
          this.pool.query(`SELECT count(*)::int AS n FROM device_tokens WHERE is_active = TRUE`),
        ]);
      const u = updRes.rows[0];
      const l = linksRes.rows[0];
      return {
        revision: Number(metaRes.rows[0]?.revision ?? 1),
        activeDeviceTokensCount: Number(devRes.rows[0]?.n ?? 0),
        updateConfig: u ? mapUpdateRow(u) : {...DEFAULT_UPDATE_CONFIG},
        remoteThemes: themesRes.rows.map(mapThemeRow),
        announcements: annRes.rows.map(mapAnnouncementRow),
        links: l ? mapLinksRow(l) : {...DEFAULT_LINKS},
        crashes: crashRes.rows.map(mapCrashRow),
        feedback: fbRes.rows.map(mapFeedbackRow),
        auditLogs: audRes.rows.map(mapAuditRow),
      };
    }

    const d = this.loadFallbackStore();
    return {
      revision: d.revision,
      activeDeviceTokensCount: d.deviceTokens.filter((t) => t.isActive).length,
      updateConfig: {...d.updateConfig},
      remoteThemes: [...d.remoteThemes].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
      ),
      announcements: [...d.announcements].sort((a, b) => b.updatedAt - a.updatedAt),
      links: {...d.links},
      crashes: [...d.crashes].sort((a, b) => b.createdAt - a.createdAt),
      feedback: [...d.feedback].sort((a, b) => b.createdAt - a.createdAt),
      auditLogs: [...d.auditLogs].sort((a, b) => b.createdAt - a.createdAt),
    };
  }

  // ---------------------------------------------------------------------------
  // UPDATES
  // ---------------------------------------------------------------------------
  async saveUpdateConfig(
    cfg: Omit<UpdateConfig, 'id' | 'updatedAt'> & {updatedBy?: string | null},
  ): Promise<{updateConfig: UpdateConfig; revision: number}> {
    const updatedAt = Date.now();
    const next: UpdateConfig = {
      id: 1,
      updateEnabled: cfg.updateEnabled,
      forceUpdate: cfg.forceUpdate,
      latestVersionCode: cfg.latestVersionCode,
      latestVersionName: cfg.latestVersionName,
      minSupportedVersionCode: cfg.minSupportedVersionCode,
      apkDownloadUrl: cfg.apkDownloadUrl,
      apkSha256: cfg.apkSha256,
      expectedSignerSha256: cfg.expectedSignerSha256,
      changelog: cfg.changelog,
      updateDialogTitle: cfg.updateDialogTitle || DEFAULT_UPDATE_TITLE,
      updateDialogMessage: cfg.updateDialogMessage || DEFAULT_UPDATE_MESSAGE,
      updatedAt,
    };
    if (this.pool) {
      await this.pool.query(
        `UPDATE update_config
         SET update_enabled = $1, force_update = $2, latest_version_code = $3,
             latest_version_name = $4, min_supported_version_code = $5,
             apk_download_url = $6, apk_sha256 = $7, expected_signer_sha256 = $8,
             changelog = $9, update_dialog_title = $10, update_dialog_message = $11,
             updated_by = $12, updated_at = now()
         WHERE id = 1`,
        [
          next.updateEnabled,
          next.forceUpdate,
          next.latestVersionCode,
          next.latestVersionName,
          next.minSupportedVersionCode,
          next.apkDownloadUrl,
          next.apkSha256,
          next.expectedSignerSha256,
          next.changelog,
          next.updateDialogTitle,
          next.updateDialogMessage,
          cfg.updatedBy || null,
        ],
      );
    } else {
      const data = this.loadFallbackStore();
      data.updateConfig = next;
      this.saveFallbackStore();
    }
    const revision = await this.bumpRevision();
    return {updateConfig: next, revision};
  }

  async cancelUpdate(): Promise<{updateConfig: UpdateConfig; revision: number}> {
    const cur = (await this.getPublicSnapshot()).updateConfig;
    const updatedAt = Date.now();
    const next: UpdateConfig = {
      ...cur,
      id: 1,
      updateEnabled: false,
      forceUpdate: false,
      minSupportedVersionCode: 1,
      updatedAt,
    };
    if (this.pool) {
      await this.pool.query(
        `UPDATE update_config
         SET update_enabled = FALSE, force_update = FALSE, min_supported_version_code = 1, updated_at = now()
         WHERE id = 1`,
      );
    } else {
      const data = this.loadFallbackStore();
      data.updateConfig = next;
      this.saveFallbackStore();
    }
    const revision = await this.bumpRevision();
    return {updateConfig: next, revision};
  }

  async publishUpdate(): Promise<{updateConfig: UpdateConfig; revision: number}> {
    const cur = (await this.getPublicSnapshot()).updateConfig;
    return this.saveUpdateConfig({
      updateEnabled: true,
      forceUpdate: cur.forceUpdate,
      latestVersionCode: cur.latestVersionCode,
      latestVersionName: cur.latestVersionName,
      minSupportedVersionCode: cur.minSupportedVersionCode,
      apkDownloadUrl: cur.apkDownloadUrl,
      apkSha256: cur.apkSha256,
      expectedSignerSha256: cur.expectedSignerSha256,
      changelog: cur.changelog,
      updateDialogTitle: cur.updateDialogTitle,
      updateDialogMessage: cur.updateDialogMessage,
    });
  }

  // ---------------------------------------------------------------------------
  // REMOTE THEMES
  // ---------------------------------------------------------------------------
  async listAllThemes(): Promise<RemoteTheme[]> {
    if (this.pool) {
      const r = await this.pool.query(
        `SELECT * FROM remote_themes ORDER BY sort_order ASC, name ASC`,
      );
      return r.rows.map(mapThemeRow);
    }
    return [...this.loadFallbackStore().remoteThemes].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
    );
  }

  async getRemoteThemeById(id: string): Promise<RemoteTheme | null> {
    if (this.pool) {
      const r = await this.pool.query(`SELECT * FROM remote_themes WHERE id = $1 LIMIT 1`, [id]);
      return r.rowCount ? mapThemeRow(r.rows[0]) : null;
    }
    return this.loadFallbackStore().remoteThemes.find((t) => t.id === id) ?? null;
  }

  async upsertRemoteTheme(
    input: Omit<RemoteTheme, 'id' | 'updatedAt'> & {id?: string},
  ): Promise<{theme: RemoteTheme; revision: number}> {
    const id = input.id?.trim() || crypto.randomUUID();
    const updatedAt = Date.now();
    const item: RemoteTheme = {...input, id, updatedAt};
    if (this.pool) {
      const dup = await this.pool.query(
        `SELECT 1 FROM remote_themes WHERE slug = $1 AND id <> $2`,
        [item.slug, id],
      );
      if (dup.rowCount) {
        throw new DuplicateSlugError();
      }
      const r = await this.pool.query(
        `INSERT INTO remote_themes (
           id, slug, name, subtitle, bg_top, bg_mid, bg_bottom,
           card_surface, solid_surface, accent, accent_secondary,
           is_full_solid, is_glass, show_top_sheen, is_dynamic, enabled, sort_order, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,now())
         ON CONFLICT (id) DO UPDATE SET
           slug = EXCLUDED.slug, name = EXCLUDED.name, subtitle = EXCLUDED.subtitle,
           bg_top = EXCLUDED.bg_top, bg_mid = EXCLUDED.bg_mid, bg_bottom = EXCLUDED.bg_bottom,
           card_surface = EXCLUDED.card_surface, solid_surface = EXCLUDED.solid_surface,
           accent = EXCLUDED.accent, accent_secondary = EXCLUDED.accent_secondary,
           is_full_solid = EXCLUDED.is_full_solid,
           is_glass = EXCLUDED.is_glass,
           show_top_sheen = EXCLUDED.show_top_sheen,
           is_dynamic = EXCLUDED.is_dynamic,
           enabled = EXCLUDED.enabled,
           sort_order = EXCLUDED.sort_order, updated_at = now()
         RETURNING *`,
        [
          item.id,
          item.slug,
          item.name,
          item.subtitle,
          item.bgTop,
          item.bgMid,
          item.bgBottom,
          item.cardSurface,
          item.solidSurface,
          item.accent,
          item.accentSecondary,
          item.isFullSolid,
          item.isGlass,
          item.showTopSheen,
          item.isDynamic,
          item.enabled,
          item.sortOrder,
        ],
      );
      const revision = await this.bumpRevision();
      return {theme: mapThemeRow(r.rows[0]), revision};
    }

    const data = this.loadFallbackStore();
    const dup = data.remoteThemes.find((t) => t.slug === item.slug && t.id !== item.id);
    if (dup) {
      throw new DuplicateSlugError();
    }
    const idx = data.remoteThemes.findIndex((t) => t.id === item.id);
    if (idx >= 0) data.remoteThemes[idx] = item;
    else data.remoteThemes.push(item);
    this.saveFallbackStore();
    const revision = await this.bumpRevision();
    return {theme: item, revision};
  }

  async setThemePublished(
    id: string,
    enabled: boolean,
  ): Promise<{theme: RemoteTheme; revision: number} | null> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE remote_themes SET enabled = $1, updated_at = now() WHERE id = $2 RETURNING *`,
        [enabled, id],
      );
      if (!r.rowCount) return null;
      const revision = await this.bumpRevision();
      return {theme: mapThemeRow(r.rows[0]), revision};
    }
    const data = this.loadFallbackStore();
    const target = data.remoteThemes.find((t) => t.id === id);
    if (!target) return null;
    target.enabled = enabled;
    target.updatedAt = Date.now();
    this.saveFallbackStore();
    const revision = await this.bumpRevision();
    return {theme: target, revision};
  }

  async deleteRemoteTheme(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(`DELETE FROM remote_themes WHERE id = $1`, [id]);
      if ((r.rowCount ?? 0) === 0) return false;
    } else {
      const data = this.loadFallbackStore();
      const before = data.remoteThemes.length;
      data.remoteThemes = data.remoteThemes.filter((t) => t.id !== id);
      if (data.remoteThemes.length === before) return false;
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return true;
  }

  // ---------------------------------------------------------------------------
  // ANNOUNCEMENTS
  // ---------------------------------------------------------------------------
  async listAllAnnouncements(): Promise<Announcement[]> {
    if (this.pool) {
      const r = await this.pool.query(`SELECT * FROM announcements ORDER BY updated_at DESC`);
      return r.rows.map(mapAnnouncementRow);
    }
    return [...this.loadFallbackStore().announcements].sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );
  }

  async upsertAnnouncement(
    input: Omit<Announcement, 'id' | 'type' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      type?: AnnouncementType;
    },
  ): Promise<Announcement> {
    const id = input.id?.trim() || crypto.randomUUID();
    const type: AnnouncementType =
      input.type === 'update' || input.type === 'theme' ? input.type : 'announcement';
    const now = Date.now();
    if (this.pool) {
      const r = await this.pool.query(
        `INSERT INTO announcements (
           id, title, message, severity, notification_type, cta_label, cta_url, dismissible, active, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title, message = EXCLUDED.message, severity = EXCLUDED.severity,
           notification_type = EXCLUDED.notification_type,
           cta_label = EXCLUDED.cta_label, cta_url = EXCLUDED.cta_url,
           dismissible = EXCLUDED.dismissible, active = EXCLUDED.active, updated_at = now()
         RETURNING *`,
        [
          id,
          input.title,
          input.message,
          input.severity,
          type,
          input.ctaLabel,
          input.ctaUrl,
          input.dismissible,
          input.active,
        ],
      );
      await this.bumpRevision();
      return mapAnnouncementRow(r.rows[0]);
    }

    const data = this.loadFallbackStore();
    const existing = data.announcements.find((a) => a.id === id);
    const item: Announcement = {
      ...input,
      id,
      type,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const idx = data.announcements.findIndex((a) => a.id === id);
    if (idx >= 0) data.announcements[idx] = item;
    else data.announcements.unshift(item);
    this.saveFallbackStore();
    await this.bumpRevision();
    return item;
  }

  async publishAnnouncementById(id: string): Promise<Announcement | null> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE announcements SET active = TRUE, updated_at = now() WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!r.rowCount) return null;
      await this.bumpRevision();
      return mapAnnouncementRow(r.rows[0]);
    }
    const data = this.loadFallbackStore();
    const target = data.announcements.find((a) => a.id === id);
    if (!target) return null;
    target.active = true;
    target.updatedAt = Date.now();
    this.saveFallbackStore();
    await this.bumpRevision();
    return target;
  }

  async deleteAnnouncement(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(`DELETE FROM announcements WHERE id = $1`, [id]);
      if ((r.rowCount ?? 0) === 0) return false;
    } else {
      const data = this.loadFallbackStore();
      const before = data.announcements.length;
      data.announcements = data.announcements.filter((a) => a.id !== id);
      if (data.announcements.length === before) return false;
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return true;
  }

  // ---------------------------------------------------------------------------
  // LINKS, CRASHES, FEEDBACK
  // ---------------------------------------------------------------------------
  async saveLinks(links: Omit<AppLinksConfig, 'updatedAt'>): Promise<AppLinksConfig> {
    const updatedAt = Date.now();
    const next: AppLinksConfig = {...links, updatedAt};
    if (this.pool) {
      await this.pool.query(
        `UPDATE app_links
         SET rate_app_url = $1, share_app_text = $2, share_app_url = $3,
             telegram_url = $4, whatsapp_url = $5, updated_at = now()
         WHERE id = 1`,
        [
          next.rateAppUrl,
          next.shareAppText,
          next.shareAppUrl,
          next.telegramUrl,
          next.whatsappUrl,
        ],
      );
    } else {
      const data = this.loadFallbackStore();
      data.links = next;
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return next;
  }

  async addCrashReport(
    input: Omit<CrashReportItem, 'id' | 'resolved' | 'createdAt'>,
  ): Promise<CrashReportItem> {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    const item: CrashReportItem = {...input, id, resolved: false, createdAt};
    if (this.pool) {
      const r = await this.pool.query(
        `INSERT INTO crash_reports (
           id, app_version, version_code, device_model, android_version, sdk_int, stack_trace
         ) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          id,
          input.appVersion,
          input.versionCode,
          input.deviceModel,
          input.androidVersion,
          input.sdkInt,
          input.stackTrace,
        ],
      );
      await this.bumpRevision();
      return mapCrashRow(r.rows[0]);
    }
    const data = this.loadFallbackStore();
    data.crashes.unshift(item);
    data.crashes = data.crashes.slice(0, 100);
    this.saveFallbackStore();
    await this.bumpRevision();
    return item;
  }

  async setCrashResolved(id: string, resolved: boolean): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE crash_reports SET resolved = $1 WHERE id = $2`,
        [resolved, id],
      );
      return (r.rowCount ?? 0) > 0;
    }
    const data = this.loadFallbackStore();
    const target = data.crashes.find((c) => c.id === id);
    if (!target) return false;
    target.resolved = resolved;
    this.saveFallbackStore();
    return true;
  }

  async deleteCrash(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(`DELETE FROM crash_reports WHERE id = $1`, [id]);
      return (r.rowCount ?? 0) > 0;
    }
    const data = this.loadFallbackStore();
    const before = data.crashes.length;
    data.crashes = data.crashes.filter((c) => c.id !== id);
    if (data.crashes.length === before) return false;
    this.saveFallbackStore();
    return true;
  }

  async addFeedback(
    input: Omit<FeedbackItem, 'id' | 'status' | 'createdAt'>,
  ): Promise<FeedbackItem> {
    const id = crypto.randomUUID();
    const item: FeedbackItem = {
      ...input,
      id,
      status: 'new',
      createdAt: Date.now(),
    };
    if (this.pool) {
      const r = await this.pool.query(
        `INSERT INTO feedback (
           id, sender_name, contact, category, message, app_version, device_model
         ) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          id,
          input.senderName,
          input.contact,
          input.category,
          input.message,
          input.appVersion,
          input.deviceModel,
        ],
      );
      await this.bumpRevision();
      return mapFeedbackRow(r.rows[0]);
    }
    const data = this.loadFallbackStore();
    data.feedback.unshift(item);
    data.feedback = data.feedback.slice(0, 100);
    this.saveFallbackStore();
    await this.bumpRevision();
    return item;
  }

  async setFeedbackStatus(
    id: string,
    status: 'new' | 'reviewed' | 'resolved',
  ): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(`UPDATE feedback SET status = $1 WHERE id = $2`, [
        status,
        id,
      ]);
      return (r.rowCount ?? 0) > 0;
    }
    const data = this.loadFallbackStore();
    const target = data.feedback.find((f) => f.id === id);
    if (!target) return false;
    target.status = status;
    this.saveFallbackStore();
    return true;
  }

  async deleteFeedback(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(`DELETE FROM feedback WHERE id = $1`, [id]);
      return (r.rowCount ?? 0) > 0;
    }
    const data = this.loadFallbackStore();
    const before = data.feedback.length;
    data.feedback = data.feedback.filter((f) => f.id !== id);
    if (data.feedback.length === before) return false;
    this.saveFallbackStore();
    return true;
  }
}

function toTimestampMs(v: unknown): number {
  if (typeof v === 'number') return v;
  const parsed = new Date(String(v)).getTime();
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function mapAdminUserRow(r: Record<string, unknown>): AdminUserRecord {
  return {
    id: String(r.id),
    username: String(r.username),
    passwordHash: String(r.password_hash),
    role: String(r.role || 'owner'),
    active: Boolean(r.active),
    lastLoginAt: r.last_login_at ? toTimestampMs(r.last_login_at) : null,
    createdAt: toTimestampMs(r.created_at),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapUpdateRow(r: Record<string, unknown>): UpdateConfig {
  return {
    id: Number(r.id || 1),
    updateEnabled: Boolean(r.update_enabled),
    forceUpdate: Boolean(r.force_update),
    latestVersionCode: Number(r.latest_version_code),
    latestVersionName: String(r.latest_version_name),
    minSupportedVersionCode: Number(r.min_supported_version_code),
    apkDownloadUrl: String(r.apk_download_url || ''),
    apkSha256: String(r.apk_sha256 || ''),
    expectedSignerSha256: String(
      r.expected_signer_sha256 !== undefined && r.expected_signer_sha256 !== null
        ? r.expected_signer_sha256
        : DEFAULT_USER_SIGNING_SHA256,
    ),
    changelog: String(r.changelog || ''),
    updateDialogTitle: String(r.update_dialog_title || DEFAULT_UPDATE_TITLE),
    updateDialogMessage: String(r.update_dialog_message || DEFAULT_UPDATE_MESSAGE),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapThemeRow(r: Record<string, unknown>): RemoteTheme {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    subtitle: String(r.subtitle || ''),
    bgTop: String(r.bg_top),
    bgMid: String(r.bg_mid),
    bgBottom: String(r.bg_bottom),
    cardSurface: String(r.card_surface),
    solidSurface: String(r.solid_surface),
    accent: String(r.accent),
    accentSecondary: String(r.accent_secondary),
    isFullSolid: Boolean(r.is_full_solid),
    isGlass: Boolean(r.is_glass),
    showTopSheen: r.show_top_sheen === undefined ? true : Boolean(r.show_top_sheen),
    isDynamic: Boolean(r.is_dynamic),
    enabled: Boolean(r.enabled),
    sortOrder: Number(r.sort_order),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapAnnouncementRow(r: Record<string, unknown>): Announcement {
  const sev = String(r.severity);
  const title = String(r.title);
  const titleLower = title.toLowerCase();
  const rawType = String(r.notification_type || 'announcement');
  const type: AnnouncementType =
    rawType === 'update' || titleLower.startsWith('new update')
      ? 'update'
      : rawType === 'theme' || titleLower.startsWith('new theme:')
        ? 'theme'
        : 'announcement';
  return {
    id: String(r.id),
    title,
    message: String(r.message),
    severity: sev === 'warning' || sev === 'release' ? sev : 'info',
    type,
    ctaLabel: String(r.cta_label || ''),
    ctaUrl: String(r.cta_url || ''),
    dismissible: Boolean(r.dismissible),
    active: Boolean(r.active),
    createdAt: toTimestampMs(r.created_at),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapLinksRow(r: Record<string, unknown>): AppLinksConfig {
  return {
    rateAppUrl: String(r.rate_app_url),
    shareAppText: String(r.share_app_text),
    shareAppUrl: String(r.share_app_url),
    telegramUrl: String(r.telegram_url),
    whatsappUrl: String(r.whatsapp_url),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapDeviceTokenRow(r: Record<string, unknown>): DeviceTokenRecord {
  return {
    id: String(r.id),
    deviceIdHash: String(r.device_id_hash),
    fcmToken: String(r.fcm_token),
    topic: String(r.topic),
    isActive: Boolean(r.is_active),
    createdAt: toTimestampMs(r.created_at),
    updatedAt: toTimestampMs(r.updated_at),
  };
}

function mapCrashRow(r: Record<string, unknown>): CrashReportItem {
  return {
    id: String(r.id),
    appVersion: String(r.app_version),
    versionCode: Number(r.version_code),
    deviceModel: String(r.device_model),
    androidVersion: String(r.android_version),
    sdkInt: Number(r.sdk_int),
    stackTrace: String(r.stack_trace),
    resolved: Boolean(r.resolved),
    createdAt: toTimestampMs(r.created_at),
  };
}

function mapFeedbackRow(r: Record<string, unknown>): FeedbackItem {
  const cat = String(r.category);
  const st = String(r.status);
  return {
    id: String(r.id),
    senderName: String(r.sender_name),
    contact: String(r.contact || ''),
    category: cat === 'bug' || cat === 'feature' ? cat : 'general',
    message: String(r.message),
    appVersion: String(r.app_version),
    deviceModel: String(r.device_model),
    status: st === 'reviewed' || st === 'resolved' ? st : 'new',
    createdAt: toTimestampMs(r.created_at),
  };
}

function mapAuditRow(r: Record<string, unknown>): AuditLogItem {
  return {
    id: String(r.id),
    adminId: r.admin_id ? String(r.admin_id) : null,
    action: String(r.action),
    resourceType: String(r.resource_type || ''),
    resourceId: String(r.resource_id || ''),
    summary: String(r.summary || ''),
    createdAt: toTimestampMs(r.created_at),
  };
}
