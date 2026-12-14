import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {Pool} from 'pg';
import type {
  Announcement,
  AppLinksConfig,
  AuditLogItem,
  CrashReportItem,
  FeedbackItem,
  PublicRuntimeSnapshot,
  RemoteTheme,
  UpdateConfig,
} from './types';

interface LocalStoreData {
  revision: number;
  adminCredential: {passwordHash: string; salt: string; updatedAt: number} | null;
  updateConfig: UpdateConfig;
  remoteThemes: RemoteTheme[];
  announcements: Announcement[];
  links: AppLinksConfig;
  crashes: CrashReportItem[];
  feedback: FeedbackItem[];
  auditLogs: AuditLogItem[];
}

const DEFAULT_UPDATE_CONFIG: UpdateConfig = {
  updateEnabled: false,
  forceUpdate: false,
  latestVersionCode: 2,
  latestVersionName: '2.0.0',
  minSupportedVersionCode: 2,
  apkDownloadUrl: '',
  apkSha256: '',
  changelog: 'Initial release of Vesper Music 2.0.0.',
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
    const dbUrl = process.env.DATABASE_URL?.trim();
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

  private async migrateNeonSchema(pool: Pool): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS vesper_meta (
        id INTEGER PRIMARY KEY,
        revision BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_admin_credentials (
        id INTEGER PRIMARY KEY,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        updated_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_update_config (
        id INTEGER PRIMARY KEY,
        update_enabled BOOLEAN NOT NULL,
        force_update BOOLEAN NOT NULL,
        latest_version_code INTEGER NOT NULL,
        latest_version_name TEXT NOT NULL,
        min_supported_version_code INTEGER NOT NULL,
        apk_download_url TEXT NOT NULL,
        apk_sha256 TEXT NOT NULL,
        changelog TEXT NOT NULL,
        updated_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_remote_themes (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        subtitle TEXT NOT NULL,
        bg_top TEXT NOT NULL,
        bg_mid TEXT NOT NULL,
        bg_bottom TEXT NOT NULL,
        card_surface TEXT NOT NULL,
        solid_surface TEXT NOT NULL,
        accent TEXT NOT NULL,
        accent_secondary TEXT NOT NULL,
        is_full_solid BOOLEAN NOT NULL DEFAULT FALSE,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        updated_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        severity TEXT NOT NULL,
        cta_label TEXT NOT NULL,
        cta_url TEXT NOT NULL,
        dismissible BOOLEAN NOT NULL DEFAULT TRUE,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_app_links (
        id INTEGER PRIMARY KEY,
        rate_app_url TEXT NOT NULL,
        share_app_text TEXT NOT NULL,
        share_app_url TEXT NOT NULL,
        telegram_url TEXT NOT NULL,
        whatsapp_url TEXT NOT NULL,
        updated_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_crash_reports (
        id TEXT PRIMARY KEY,
        app_version TEXT NOT NULL,
        version_code INTEGER NOT NULL,
        device_model TEXT NOT NULL,
        android_version TEXT NOT NULL,
        sdk_int INTEGER NOT NULL,
        stack_trace TEXT NOT NULL,
        resolved BOOLEAN NOT NULL DEFAULT FALSE,
        created_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_feedback (
        id TEXT PRIMARY KEY,
        sender_name TEXT NOT NULL,
        contact TEXT NOT NULL,
        category TEXT NOT NULL,
        message TEXT NOT NULL,
        app_version TEXT NOT NULL,
        device_model TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'new',
        created_at BIGINT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vesper_audit_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        created_at BIGINT NOT NULL
      );
    `);

    const now = Date.now();
    await pool.query(
      `INSERT INTO vesper_meta (id, revision) VALUES (1, $1) ON CONFLICT (id) DO NOTHING`,
      [now],
    );
    await pool.query(
      `INSERT INTO vesper_update_config (
        id, update_enabled, force_update, latest_version_code, latest_version_name,
        min_supported_version_code, apk_download_url, apk_sha256, changelog, updated_at
      ) VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (id) DO NOTHING`,
      [
        DEFAULT_UPDATE_CONFIG.updateEnabled,
        DEFAULT_UPDATE_CONFIG.forceUpdate,
        DEFAULT_UPDATE_CONFIG.latestVersionCode,
        DEFAULT_UPDATE_CONFIG.latestVersionName,
        DEFAULT_UPDATE_CONFIG.minSupportedVersionCode,
        DEFAULT_UPDATE_CONFIG.apkDownloadUrl,
        DEFAULT_UPDATE_CONFIG.apkSha256,
        DEFAULT_UPDATE_CONFIG.changelog,
        now,
      ],
    );
    await pool.query(
      `INSERT INTO vesper_app_links (
        id, rate_app_url, share_app_text, share_app_url, telegram_url, whatsapp_url, updated_at
      ) VALUES (1, $1, $2, $3, $4, $5, $6)
      ON CONFLICT (id) DO NOTHING`,
      [
        DEFAULT_LINKS.rateAppUrl,
        DEFAULT_LINKS.shareAppText,
        DEFAULT_LINKS.shareAppUrl,
        DEFAULT_LINKS.telegramUrl,
        DEFAULT_LINKS.whatsappUrl,
        now,
      ],
    );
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
        ) as LocalStoreData;
        this.fallbackData = parsed;
        return parsed;
      } catch {
        // Reinitialize corrupted store cleanly
      }
    }
    const fresh: LocalStoreData = {
      revision: Date.now(),
      adminCredential: null,
      updateConfig: {...DEFAULT_UPDATE_CONFIG},
      remoteThemes: [],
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
    const rev = Date.now();
    if (this.pool) {
      await this.pool.query(
        `UPDATE vesper_meta SET revision = $1 WHERE id = 1`,
        [rev],
      );
      return rev;
    }
    const data = this.loadFallbackStore();
    data.revision = rev;
    this.saveFallbackStore();
    return rev;
  }

  async addAuditLog(action: string, summary: string): Promise<void> {
    const id = `aud_${crypto.randomUUID()}`;
    const createdAt = Date.now();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO vesper_audit_logs (id, action, summary, created_at) VALUES ($1, $2, $3, $4)`,
        [id, action, summary, createdAt],
      );
      return;
    }
    const data = this.loadFallbackStore();
    data.auditLogs.unshift({id, action, summary, createdAt});
    data.auditLogs = data.auditLogs.slice(0, 60);
    this.saveFallbackStore();
  }

  async getAdminCredential(): Promise<{passwordHash: string; salt: string} | null> {
    if (this.pool) {
      const r = await this.pool.query(
        `SELECT password_hash, salt FROM vesper_admin_credentials WHERE id = 1`,
      );
      if (r.rows.length === 0) return null;
      return {
        passwordHash: String(r.rows[0].password_hash),
        salt: String(r.rows[0].salt),
      };
    }
    const cred = this.loadFallbackStore().adminCredential;
    return cred ? {passwordHash: cred.passwordHash, salt: cred.salt} : null;
  }

  async claimAdminCredentialOnce(
    passwordHash: string,
    salt: string,
  ): Promise<boolean> {
    const now = Date.now();
    if (this.pool) {
      const r = await this.pool.query(
        `INSERT INTO vesper_admin_credentials (id, password_hash, salt, updated_at)
         VALUES (1, $1, $2, $3)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [passwordHash, salt, now],
      );
      return r.rows.length > 0;
    }
    const data = this.loadFallbackStore();
    if (data.adminCredential) return false;
    data.adminCredential = {passwordHash, salt, updatedAt: now};
    this.saveFallbackStore();
    return true;
  }

  async getPublicSnapshot(): Promise<PublicRuntimeSnapshot> {
    if (this.pool) {
      const [metaRes, updRes, themesRes, annRes, linksRes] = await Promise.all([
        this.pool.query(`SELECT revision FROM vesper_meta WHERE id = 1`),
        this.pool.query(`SELECT * FROM vesper_update_config WHERE id = 1`),
        this.pool.query(
          `SELECT * FROM vesper_remote_themes WHERE enabled = TRUE ORDER BY sort_order ASC, updated_at DESC`,
        ),
        this.pool.query(
          `SELECT * FROM vesper_announcements WHERE active = TRUE ORDER BY updated_at DESC`,
        ),
        this.pool.query(`SELECT * FROM vesper_app_links WHERE id = 1`),
      ]);
      const revision = Number(metaRes.rows[0]?.revision ?? Date.now());
      const u = updRes.rows[0];
      const l = linksRes.rows[0];
      return {
        revision,
        updateConfig: u
          ? {
              updateEnabled: Boolean(u.update_enabled),
              forceUpdate: Boolean(u.force_update),
              latestVersionCode: Number(u.latest_version_code),
              latestVersionName: String(u.latest_version_name),
              minSupportedVersionCode: Number(u.min_supported_version_code),
              apkDownloadUrl: String(u.apk_download_url),
              apkSha256: String(u.apk_sha256),
              changelog: String(u.changelog),
              updatedAt: Number(u.updated_at),
            }
          : {...DEFAULT_UPDATE_CONFIG},
        remoteThemes: themesRes.rows.map(mapThemeRow),
        announcements: annRes.rows.map(mapAnnouncementRow),
        links: l
          ? {
              rateAppUrl: String(l.rate_app_url),
              shareAppText: String(l.share_app_text),
              shareAppUrl: String(l.share_app_url),
              telegramUrl: String(l.telegram_url),
              whatsappUrl: String(l.whatsapp_url),
              updatedAt: Number(l.updated_at),
            }
          : {...DEFAULT_LINKS},
      };
    }

    const d = this.loadFallbackStore();
    return {
      revision: d.revision,
      updateConfig: {...d.updateConfig},
      remoteThemes: d.remoteThemes
        .filter((t) => t.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt),
      announcements: d.announcements
        .filter((a) => a.active)
        .sort((a, b) => b.updatedAt - a.updatedAt),
      links: {...d.links},
    };
  }

  async getAdminOverview() {
    if (this.pool) {
      const [metaRes, updRes, themesRes, annRes, linksRes, crashRes, fbRes, audRes] =
        await Promise.all([
          this.pool.query(`SELECT revision FROM vesper_meta WHERE id = 1`),
          this.pool.query(`SELECT * FROM vesper_update_config WHERE id = 1`),
          this.pool.query(
            `SELECT * FROM vesper_remote_themes ORDER BY sort_order ASC, updated_at DESC`,
          ),
          this.pool.query(
            `SELECT * FROM vesper_announcements ORDER BY updated_at DESC`,
          ),
          this.pool.query(`SELECT * FROM vesper_app_links WHERE id = 1`),
          this.pool.query(
            `SELECT * FROM vesper_crash_reports ORDER BY created_at DESC LIMIT 100`,
          ),
          this.pool.query(
            `SELECT * FROM vesper_feedback ORDER BY created_at DESC LIMIT 100`,
          ),
          this.pool.query(
            `SELECT * FROM vesper_audit_logs ORDER BY created_at DESC LIMIT 50`,
          ),
        ]);
      const u = updRes.rows[0];
      const l = linksRes.rows[0];
      return {
        revision: Number(metaRes.rows[0]?.revision ?? Date.now()),
        updateConfig: u
          ? {
              updateEnabled: Boolean(u.update_enabled),
              forceUpdate: Boolean(u.force_update),
              latestVersionCode: Number(u.latest_version_code),
              latestVersionName: String(u.latest_version_name),
              minSupportedVersionCode: Number(u.min_supported_version_code),
              apkDownloadUrl: String(u.apk_download_url),
              apkSha256: String(u.apk_sha256),
              changelog: String(u.changelog),
              updatedAt: Number(u.updated_at),
            }
          : {...DEFAULT_UPDATE_CONFIG},
        remoteThemes: themesRes.rows.map(mapThemeRow),
        announcements: annRes.rows.map(mapAnnouncementRow),
        links: l
          ? {
              rateAppUrl: String(l.rate_app_url),
              shareAppText: String(l.share_app_text),
              shareAppUrl: String(l.share_app_url),
              telegramUrl: String(l.telegram_url),
              whatsappUrl: String(l.whatsapp_url),
              updatedAt: Number(l.updated_at),
            }
          : {...DEFAULT_LINKS},
        crashes: crashRes.rows.map(mapCrashRow),
        feedback: fbRes.rows.map(mapFeedbackRow),
        auditLogs: audRes.rows.map((r) => ({
          id: String(r.id),
          action: String(r.action),
          summary: String(r.summary),
          createdAt: Number(r.created_at),
        })),
      };
    }

    const d = this.loadFallbackStore();
    return {
      revision: d.revision,
      updateConfig: {...d.updateConfig},
      remoteThemes: [...d.remoteThemes].sort(
        (a, b) => a.sortOrder - b.sortOrder || b.updatedAt - a.updatedAt,
      ),
      announcements: [...d.announcements].sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),
      links: {...d.links},
      crashes: [...d.crashes].sort((a, b) => b.createdAt - a.createdAt),
      feedback: [...d.feedback].sort((a, b) => b.createdAt - a.createdAt),
      auditLogs: [...d.auditLogs].sort((a, b) => b.createdAt - a.createdAt),
    };
  }

  async saveUpdateConfig(cfg: Omit<UpdateConfig, 'updatedAt'>): Promise<UpdateConfig> {
    const updatedAt = Date.now();
    const next: UpdateConfig = {...cfg, updatedAt};
    if (this.pool) {
      await this.pool.query(
        `UPDATE vesper_update_config
         SET update_enabled = $1, force_update = $2, latest_version_code = $3,
             latest_version_name = $4, min_supported_version_code = $5,
             apk_download_url = $6, apk_sha256 = $7, changelog = $8, updated_at = $9
         WHERE id = 1`,
        [
          next.updateEnabled,
          next.forceUpdate,
          next.latestVersionCode,
          next.latestVersionName,
          next.minSupportedVersionCode,
          next.apkDownloadUrl,
          next.apkSha256,
          next.changelog,
          updatedAt,
        ],
      );
    } else {
      const data = this.loadFallbackStore();
      data.updateConfig = next;
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return next;
  }

  async cancelUpdate(): Promise<UpdateConfig> {
    const cur = (await this.getPublicSnapshot()).updateConfig;
    const updatedAt = Date.now();
    const next: UpdateConfig = {
      ...cur,
      updateEnabled: false,
      forceUpdate: false,
      minSupportedVersionCode: 1,
      updatedAt,
    };
    if (this.pool) {
      await this.pool.query(
        `UPDATE vesper_update_config
         SET update_enabled = FALSE, force_update = FALSE, min_supported_version_code = 1, updated_at = $1
         WHERE id = 1`,
        [updatedAt],
      );
    } else {
      const data = this.loadFallbackStore();
      data.updateConfig = next;
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return next;
  }

  async upsertRemoteTheme(
    input: Omit<RemoteTheme, 'id' | 'updatedAt'> & {id?: string},
  ): Promise<RemoteTheme> {
    const id = input.id?.trim() || `thm_${crypto.randomUUID()}`;
    const updatedAt = Date.now();
    const item: RemoteTheme = {...input, id, updatedAt};
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO vesper_remote_themes (
           id, slug, name, subtitle, bg_top, bg_mid, bg_bottom,
           card_surface, solid_surface, accent, accent_secondary,
           is_full_solid, enabled, sort_order, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO UPDATE SET
           slug = EXCLUDED.slug, name = EXCLUDED.name, subtitle = EXCLUDED.subtitle,
           bg_top = EXCLUDED.bg_top, bg_mid = EXCLUDED.bg_mid, bg_bottom = EXCLUDED.bg_bottom,
           card_surface = EXCLUDED.card_surface, solid_surface = EXCLUDED.solid_surface,
           accent = EXCLUDED.accent, accent_secondary = EXCLUDED.accent_secondary,
           is_full_solid = EXCLUDED.is_full_solid, enabled = EXCLUDED.enabled,
           sort_order = EXCLUDED.sort_order, updated_at = EXCLUDED.updated_at`,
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
          item.enabled,
          item.sortOrder,
          item.updatedAt,
        ],
      );
    } else {
      const data = this.loadFallbackStore();
      const idx = data.remoteThemes.findIndex((t) => t.id === item.id);
      if (idx >= 0) data.remoteThemes[idx] = item;
      else data.remoteThemes.push(item);
      this.saveFallbackStore();
    }
    await this.bumpRevision();
    return item;
  }

  async deleteRemoteTheme(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(
        `DELETE FROM vesper_remote_themes WHERE id = $1`,
        [id],
      );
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

  async upsertAnnouncement(
    input: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & {id?: string},
  ): Promise<Announcement> {
    const id = input.id?.trim() || `ann_${crypto.randomUUID()}`;
    const now = Date.now();
    if (this.pool) {
      const existing = await this.pool.query(
        `SELECT created_at FROM vesper_announcements WHERE id = $1`,
        [id],
      );
      const createdAt = Number(existing.rows[0]?.created_at ?? now);
      const item: Announcement = {...input, id, createdAt, updatedAt: now};
      await this.pool.query(
        `INSERT INTO vesper_announcements (
           id, title, message, severity, cta_label, cta_url, dismissible, active, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title, message = EXCLUDED.message, severity = EXCLUDED.severity,
           cta_label = EXCLUDED.cta_label, cta_url = EXCLUDED.cta_url,
           dismissible = EXCLUDED.dismissible, active = EXCLUDED.active, updated_at = EXCLUDED.updated_at`,
        [
          item.id,
          item.title,
          item.message,
          item.severity,
          item.ctaLabel,
          item.ctaUrl,
          item.dismissible,
          item.active,
          createdAt,
          now,
        ],
      );
      await this.bumpRevision();
      return item;
    }

    const data = this.loadFallbackStore();
    const existing = data.announcements.find((a) => a.id === id);
    const item: Announcement = {
      ...input,
      id,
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

  async deleteAnnouncement(id: string): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(
        `DELETE FROM vesper_announcements WHERE id = $1`,
        [id],
      );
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

  async saveLinks(links: Omit<AppLinksConfig, 'updatedAt'>): Promise<AppLinksConfig> {
    const updatedAt = Date.now();
    const next: AppLinksConfig = {...links, updatedAt};
    if (this.pool) {
      await this.pool.query(
        `UPDATE vesper_app_links
         SET rate_app_url = $1, share_app_text = $2, share_app_url = $3,
             telegram_url = $4, whatsapp_url = $5, updated_at = $6
         WHERE id = 1`,
        [
          next.rateAppUrl,
          next.shareAppText,
          next.shareAppUrl,
          next.telegramUrl,
          next.whatsappUrl,
          updatedAt,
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
    const item: CrashReportItem = {
      ...input,
      id: `cr_${crypto.randomUUID()}`,
      resolved: false,
      createdAt: Date.now(),
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO vesper_crash_reports (
           id, app_version, version_code, device_model, android_version, sdk_int, stack_trace, resolved, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          item.id,
          item.appVersion,
          item.versionCode,
          item.deviceModel,
          item.androidVersion,
          item.sdkInt,
          item.stackTrace,
          false,
          item.createdAt,
        ],
      );
      return item;
    }
    const data = this.loadFallbackStore();
    data.crashes.unshift(item);
    data.crashes = data.crashes.slice(0, 100);
    this.saveFallbackStore();
    return item;
  }

  async setCrashResolved(id: string, resolved: boolean): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE vesper_crash_reports SET resolved = $1 WHERE id = $2`,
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
      const r = await this.pool.query(
        `DELETE FROM vesper_crash_reports WHERE id = $1`,
        [id],
      );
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
    const item: FeedbackItem = {
      ...input,
      id: `fb_${crypto.randomUUID()}`,
      status: 'new',
      createdAt: Date.now(),
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO vesper_feedback (
           id, sender_name, contact, category, message, app_version, device_model, status, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          item.id,
          item.senderName,
          item.contact,
          item.category,
          item.message,
          item.appVersion,
          item.deviceModel,
          item.status,
          item.createdAt,
        ],
      );
      return item;
    }
    const data = this.loadFallbackStore();
    data.feedback.unshift(item);
    data.feedback = data.feedback.slice(0, 100);
    this.saveFallbackStore();
    return item;
  }

  async setFeedbackStatus(
    id: string,
    status: 'new' | 'reviewed' | 'resolved',
  ): Promise<boolean> {
    if (this.pool) {
      const r = await this.pool.query(
        `UPDATE vesper_feedback SET status = $1 WHERE id = $2`,
        [status, id],
      );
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
      const r = await this.pool.query(
        `DELETE FROM vesper_feedback WHERE id = $1`,
        [id],
      );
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

function mapThemeRow(r: Record<string, unknown>): RemoteTheme {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    subtitle: String(r.subtitle),
    bgTop: String(r.bg_top),
    bgMid: String(r.bg_mid),
    bgBottom: String(r.bg_bottom),
    cardSurface: String(r.card_surface),
    solidSurface: String(r.solid_surface),
    accent: String(r.accent),
    accentSecondary: String(r.accent_secondary),
    isFullSolid: Boolean(r.is_full_solid),
    enabled: Boolean(r.enabled),
    sortOrder: Number(r.sort_order),
    updatedAt: Number(r.updated_at),
  };
}

function mapAnnouncementRow(r: Record<string, unknown>): Announcement {
  const sev = String(r.severity);
  return {
    id: String(r.id),
    title: String(r.title),
    message: String(r.message),
    severity:
      sev === 'warning' || sev === 'release' ? sev : 'info',
    ctaLabel: String(r.cta_label),
    ctaUrl: String(r.cta_url),
    dismissible: Boolean(r.dismissible),
    active: Boolean(r.active),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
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
    createdAt: Number(r.created_at),
  };
}

function mapFeedbackRow(r: Record<string, unknown>): FeedbackItem {
  const cat = String(r.category);
  const st = String(r.status);
  return {
    id: String(r.id),
    senderName: String(r.sender_name),
    contact: String(r.contact),
    category: cat === 'bug' || cat === 'feature' ? cat : 'general',
    message: String(r.message),
    appVersion: String(r.app_version),
    deviceModel: String(r.device_model),
    status: st === 'reviewed' || st === 'resolved' ? st : 'new',
    createdAt: Number(r.created_at),
  };
}
