import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import nodemailer from 'nodemailer';
import { Pool } from 'pg';
import { createHash, createSign, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

const pool = new Pool({
  connectionString: process.env.VESPER_DATABASE_URL || process.env.DATABASE_URL,
  max: 5,
  ssl: { rejectUnauthorized: false }
});

const app = new Hono();
app.use('*', secureHeaders());
app.use('*', bodyLimit({ maxSize: 128 * 1024 }));

const json = (c, value, status = 200) => c.json(value, status);
const okEnvelope = (c, data, message = 'Operation completed successfully', status = 200) =>
  c.json({ success: true, data, message }, status);
const errEnvelope = (c, status, code, message) =>
  c.json({ success: false, error: { code, message } }, status);

const nowMs = () => Date.now();
const hash = (v) => createHash('sha256').update(String(v)).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const passHash = (v, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(v, salt, 64).toString('hex')}`;
const passVerify = (v, stored) => {
  try {
    const [salt, key] = stored.split(':');
    const a = scryptSync(v, salt, 64);
    const b = Buffer.from(key, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
};
const asBool = (v) => v === true || v === 'true';
const asInt = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : fallback);
const clean = (v, max = 12000) => String(v ?? '').trim().slice(0, max);
const idFrom = (c) => clean(c.req.param('id'), 80);
const getBody = async (c) => { try { return await c.req.json(); } catch { return {}; } };
const ipKey = (c) => hash(c.req.header('x-forwarded-for')?.split(',')[0] || 'unknown');
const attempts = new Map();

function limited(c, key, max = 30, windowMs = 60000) {
  const k = `${key}:${ipKey(c)}`;
  const t = nowMs();
  const old = attempts.get(k);
  if (!old || t - old.start > windowMs) {
    attempts.set(k, { start: t, count: 1 });
    return false;
  }
  old.count++;
  return old.count > max;
}

let firebaseTokenCache = { token: '', expiresAt: 0 };
function firebaseServiceAccount() {
  try { return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}'); } catch { return {}; }
}
function firebaseRtdbConfigured() {
  const sa = firebaseServiceAccount();
  return /^https:\/\//i.test(clean(process.env.FIREBASE_DATABASE_URL, 512)) && !!sa.client_email && !!sa.private_key;
}
async function firebaseAccessToken() {
  if (firebaseTokenCache.token && firebaseTokenCache.expiresAt > Date.now() + 60000) {
    return firebaseTokenCache.token;
  }
  const sa = firebaseServiceAccount();
  if (!sa.client_email || !sa.private_key) throw new Error('Firebase service account is not configured');
  const b64 = (value) => Buffer.from(value).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    })
  )}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${signer.sign(sa.private_key, 'base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error('Unable to authenticate with Firebase');
  firebaseTokenCache = { token: data.access_token, expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000 };
  return data.access_token;
}

async function sendFcmPayload({ topic = 'vesper_all', token: fcmToken, data }) {
  const sa = firebaseServiceAccount();
  if (!sa.project_id) throw new Error('Firebase service account project_id is missing');
  const accessToken = await firebaseAccessToken();
  const title = clean(data?.title, 180) || 'Vesper Music';
  const body = clean(data?.message, 500) || 'Tap to view details.';
  const tag = clean(data?.announcementId || data?.type, 100) || 'vesper_alert';
  const message = {
    notification: { title, body },
    data,
    android: {
      priority: 'HIGH',
      ttl: '86400s',
      notification: {
        channel_id: 'vesper_heads_up_v3',
        notification_priority: 'PRIORITY_MAX',
        default_sound: true,
        default_vibrate_timings: true,
        default_light_settings: true,
        visibility: 'PUBLIC',
        icon: 'ic_notifications',
        tag
      }
    },
    ...(fcmToken ? { token: fcmToken } : { topic })
  };
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('[vesper-fcm] Send failed', response.status, result);
    throw new Error(`FCM send failed (${response.status})`);
  }
  return { sent: true, messageName: result.name || '' };
}

async function sendFcmAnnouncement(announcement) {
  return sendFcmPayload({
    topic: 'vesper_all',
    data: {
      type: 'announcement',
      announcementId: String(announcement.id),
      title: clean(announcement.title, 180),
      message: clean(announcement.message, 4000),
      severity: clean(announcement.severity, 16) || 'info',
      ctaLabel: clean(announcement.cta_label ?? announcement.ctaLabel, 80),
      ctaUrl: clean(announcement.cta_url ?? announcement.ctaUrl, 2048)
    }
  });
}

async function sendFcmUpdate(update) {
  return sendFcmPayload({
    topic: 'vesper_all',
    data: {
      type: 'update',
      announcementId: `update_${String(update.latestVersionCode)}`,
      title: clean(update.updateDialogTitle, 180) || 'A new release of Vesper Music is ready to download & install.',
      message: clean(update.updateDialogMessage, 500),
      latestVersionCode: String(update.latestVersionCode),
      latestVersionName: clean(update.latestVersionName, 64)
    }
  });
}

function themeSlug(value) {
  return clean(value, 120)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function firebaseBackendUrl(value) {
  const base = clean(process.env.FIREBASE_DATABASE_URL, 512).replace(/\/$/, '');
  if (!/^https:\/\//i.test(base)) throw new Error('FIREBASE_DATABASE_URL is not configured');
  const accessToken = await firebaseAccessToken();
  const url = `${base}/app_config/backend_base_url.json`;
  const response = await fetch(url, {
    method: value === undefined ? 'GET' : 'PUT',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    ...(value === undefined ? {} : { body: JSON.stringify(value) })
  });
  if (!response.ok) throw new Error(`Firebase Realtime Database request failed (${response.status})`);
  return response.json();
}

async function ensureConfiguredAdmin() {
  const email = clean(process.env.ADMIN_EMAIL, 254).toLowerCase();
  const password = String(process.env.ADMIN_INITIAL_PASSWORD || '');
  if (!email || !password) return;
  const found = await pool.query('SELECT id,password_hash,active FROM admin_users WHERE lower(username)=lower($1) LIMIT 1', [email]);
  if (found.rowCount) {
    const current = found.rows[0];
    if (!current.active || !passVerify(password, current.password_hash)) {
      await pool.query('UPDATE admin_users SET password_hash=$1,active=true,updated_at=now() WHERE id=$2', [passHash(password), current.id]);
    }
    return;
  }
  const legacy = await pool.query("SELECT id FROM admin_users WHERE username='owner' AND active=true LIMIT 1");
  if (legacy.rowCount) {
    await pool.query('UPDATE admin_users SET username=$1,password_hash=$2,updated_at=now() WHERE id=$3', [email, passHash(password), legacy.rows[0].id]);
    return;
  }
  const count = await pool.query('SELECT count(*)::int AS n FROM admin_users');
  if (count.rows[0].n === 0) {
    await pool.query(`INSERT INTO admin_users(username,password_hash,role) VALUES($1,$2,'owner')`, [email, passHash(password)]);
  }
}

function isGmailConfigured() {
  const user = clean(process.env.GMAIL_USER || process.env.ADMIN_EMAIL, 254);
  const pass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  return Boolean(user && pass);
}

async function sendPasswordResetEmail(toGmail, pin) {
  const gmailUser = clean(process.env.GMAIL_USER || process.env.ADMIN_EMAIL, 254);
  const gmailAppPass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
  const fromName = clean(process.env.GMAIL_FROM_NAME, 120) || 'Vesper Admin';
  if (!gmailUser || !gmailAppPass) throw new Error('GMAIL_NOT_CONFIGURED');
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailAppPass
    }
  });
  await transporter.sendMail({
    from: `"${fromName}" <${gmailUser}>`,
    to: toGmail,
    subject: 'Your Vesper Admin 6-digit reset PIN',
    text: `Your Vesper Admin password reset PIN is: ${pin}\n\nThis 6-digit PIN expires in 10 minutes. If you did not request this reset, you can ignore this message.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#171717"><h2>Vesper Admin</h2><p>Use this 6-digit PIN to reset your administrator password:</p><div style="font-size:32px;letter-spacing:8px;font-weight:700;padding:18px;background:#f4f4f5;border-radius:12px;text-align:center">${pin}</div><p>This PIN expires in 10 minutes. If you did not request this reset, you can safely ignore this message.</p></div>`
  });
}

async function bumpRevision(client = pool) {
  const r = await client.query('UPDATE app_state SET revision=revision+1, updated_at=now() WHERE id=1 RETURNING revision');
  return Number(r.rows[0]?.revision || 1);
}

async function audit(adminId, action, summary, c, resourceType = '', resourceId = '') {
  await pool.query(
    'INSERT INTO audit_logs(admin_id,action,resource_type,resource_id,summary,ip_hash) VALUES($1,$2,$3,$4,$5,$6)',
    [adminId, action, clean(resourceType, 80), clean(resourceId, 120), clean(summary, 1000), ipKey(c)]
  );
}

async function auth(c, next) {
  const raw = (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!raw) return json(c, { success: false, error: 'Unauthorized' }, 401);
  const r = await pool.query(
    `SELECT s.id,s.admin_id,u.username,u.role FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true`,
    [hash(raw)]
  );
  if (!r.rowCount) return json(c, { success: false, error: 'Session expired. Sign in again.' }, 401);
  c.set('admin', r.rows[0]);
  await pool.query('UPDATE admin_sessions SET last_seen_at=now() WHERE id=$1', [r.rows[0].id]);
  return next();
}

async function createAdminSession(c, admin) {
  const raw = token();
  await pool.query(
    `INSERT INTO admin_sessions(admin_id,token_hash,expires_at,ip_hash,user_agent) VALUES($1,$2,now()+interval '12 hours',$3,$4)`,
    [admin.id, hash(raw), ipKey(c), clean(c.req.header('user-agent'), 512)]
  );
  await pool.query('UPDATE admin_users SET last_login_at=now() WHERE id=$1', [admin.id]);
  return raw;
}

const DEFAULT_VESPER_THEMES = [
  ['builtin_obsidian_dark', 'obsidian-dark', 'Obsidian Dark', 'Obsidian & champagne copper', '#111521', '#0A0C13', '#06070B', '#171C29', '#151925', '#E5A478', '#C9785C', false, false, true, false, true, 1],
  ['builtin_pure_glassic', 'pure-glassic', 'Pure Glassic', 'Liquid frosted studio glass', '#12264A', '#0B1730', '#050A14', '#1D355E', '#10203B', '#7DD3FC', '#C4B5FD', false, true, true, false, true, 2],
  ['builtin_midnight_aurora', 'midnight-aurora', 'Midnight Aurora', 'Electric violet nebula', '#24144F', '#120C29', '#06060F', '#1B1438', '#171130', '#A78BFA', '#38BDF8', false, false, true, false, true, 3],
  ['builtin_sunset_ember', 'sunset-ember', 'Sunset Ember', 'Crimson dusk & coral glow', '#431521', '#1D0B12', '#090406', '#241118', '#1E0E14', '#FB7185', '#FDBA74', false, false, true, false, true, 4],
  ['builtin_emerald_abyss', 'emerald-abyss', 'Emerald Abyss', 'Bioluminescent deep emerald', '#0A352A', '#071B17', '#040B09', '#0F2621', '#0D211D', '#34D399', '#10B981', false, false, true, false, true, 5],
  ['builtin_crimson_horizon', 'crimson-horizon', 'Crimson Horizon', 'Velvet ruby horizon', '#26080E', '#130508', '#080305', '#220C12', '#1D090F', '#F43F5E', '#E11D48', false, false, false, false, true, 6],
  ['builtin_cobalt_horizon', 'cobalt-horizon', 'Cobalt Horizon', 'Royal sapphire azure', '#091936', '#071022', '#040710', '#101F3B', '#0D1A33', '#3B82F6', '#60A5FA', false, false, false, false, true, 7],
  ['builtin_pitch_black', 'pitch-black', 'Pitch Black', 'OLED black & platinum', '#050507', '#050507', '#050507', '#121318', '#101116', '#E4E4E7', '#94A3B8', true, false, false, false, true, 8],
  ['builtin_graphite_slate', 'graphite-slate', 'Graphite Slate', 'Gunmetal & periwinkle', '#161B26', '#161B26', '#161B26', '#212838', '#1D2331', '#818CF8', '#6366F1', true, false, false, false, true, 9],
  ['builtin_espresso_cocoa', 'espresso-cocoa', 'Espresso Cocoa', 'Roast mocha & caramel', '#1B120E', '#1B120E', '#1B120E', '#2A1D16', '#241812', '#D97706', '#B45309', true, false, false, false, true, 10],
  ['builtin_dynamic_colors', 'dynamic-colors', 'Dynamic Colors', 'Adaptive wallpaper iris', '#101A26', '#0A1019', '#06090F', '#152030', '#121C2B', '#2DD4BF', '#818CF8', false, false, true, true, true, 11]
];

let schemaChecked = false;
async function ensureExtendedSchemaAndSeed() {
  if (schemaChecked) return;
  await pool.query(`
    ALTER TABLE app_state ADD COLUMN IF NOT EXISTS themes_seeded BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE update_config ADD COLUMN IF NOT EXISTS expected_signer_sha256 TEXT NOT NULL DEFAULT 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3';
    ALTER TABLE remote_themes ADD COLUMN IF NOT EXISTS is_glass BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE remote_themes ADD COLUMN IF NOT EXISTS show_top_sheen BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE remote_themes ADD COLUMN IF NOT EXISTS is_dynamic BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE announcements ADD COLUMN IF NOT EXISTS notification_type TEXT NOT NULL DEFAULT 'announcement';
    UPDATE announcements SET notification_type='theme' WHERE notification_type='announcement' AND title ILIKE 'New Theme:%';
    UPDATE announcements SET notification_type='update' WHERE notification_type='announcement' AND title ILIKE 'New Update%';
    UPDATE remote_themes SET bg_top='#12264A', bg_mid='#0B1730', bg_bottom='#050A14', card_surface='#1D355E', solid_surface='#10203B', accent='#7DD3FC', accent_secondary='#C4B5FD', is_glass=true, is_full_solid=false WHERE slug='pure-glassic' AND (card_surface IN ('#28FFFF', '#28FFFFFF') OR solid_surface IN ('#CC131B', '#CC131B30') OR is_glass=false);
  `);
  const st = await pool.query('SELECT themes_seeded FROM app_state WHERE id=1');
  if (!st.rows[0]?.themes_seeded) {
    for (const row of DEFAULT_VESPER_THEMES) {
      await pool.query(
        `INSERT INTO remote_themes(id,slug,name,subtitle,bg_top,bg_mid,bg_bottom,card_surface,solid_surface,accent,accent_secondary,is_full_solid,is_glass,show_top_sheen,is_dynamic,enabled,sort_order)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         ON CONFLICT(slug) DO NOTHING`,
        row
      );
    }
    await pool.query('UPDATE app_state SET themes_seeded=true WHERE id=1');
  }
  schemaChecked = true;
}

const updateJson = (r) => ({
  updateEnabled: r.update_enabled,
  forceUpdate: r.force_update,
  cancelUpdate: !r.force_update,
  latestVersionCode: r.latest_version_code,
  latestVersionName: r.latest_version_name,
  minSupportedVersionCode: r.force_update ? Math.max(r.min_supported_version_code, r.latest_version_code) : r.min_supported_version_code,
  apkDownloadUrl: r.apk_download_url,
  apkUrl: r.apk_download_url,
  apkSha256: r.apk_sha256,
  expectedSignerSha256: r.expected_signer_sha256 !== undefined && r.expected_signer_sha256 !== null ? String(r.expected_signer_sha256) : 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3',
  changelog: r.changelog,
  updateDialogTitle: r.update_dialog_title || 'A new release of Vesper Music is ready to download & install.',
  dialogTitle: r.update_dialog_title || 'A new release of Vesper Music is ready to download & install.',
  updateDialogMessage: r.update_dialog_message || 'An updated version is available. Download it to get the latest improvements.',
  updatedAt: new Date(r.updated_at).getTime()
});

const themeJson = (r) => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  subtitle: r.subtitle,
  bgTop: r.bg_top,
  bgMid: r.bg_mid,
  bgBottom: r.bg_bottom,
  cardSurface: r.card_surface,
  solidSurface: r.solid_surface,
  accent: r.accent,
  accentSecondary: r.accent_secondary,
  isFullSolid: Boolean(r.is_full_solid),
  isGlass: Boolean(r.is_glass),
  showTopSheen: r.show_top_sheen === undefined ? true : Boolean(r.show_top_sheen),
  isDynamic: Boolean(r.is_dynamic),
  enabled: Boolean(r.enabled),
  sortOrder: Number(r.sort_order),
  updatedAt: new Date(r.updated_at).getTime()
});

const announcementJson = (r) => {
  const titleLower = String(r.title || '').toLowerCase();
  const type = r.notification_type === 'update' || titleLower.startsWith('new update')
    ? 'update'
    : (r.notification_type === 'theme' || titleLower.startsWith('new theme:') ? 'theme' : 'announcement');
  return {
    id: r.id,
    title: r.title,
    message: r.message,
    severity: r.severity,
    type,
    ctaLabel: r.cta_label,
    ctaUrl: r.cta_url,
    dismissible: r.dismissible,
    active: r.active,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime()
  };
};

const linksJson = (r) => ({
  rateAppUrl: r.rate_app_url,
  shareAppText: r.share_app_text,
  shareAppUrl: r.share_app_url,
  telegramUrl: r.telegram_url,
  whatsappUrl: r.whatsapp_url,
  updatedAt: new Date(r.updated_at).getTime()
});

// -----------------------------------------------------------------------------
// HEALTH, STATUS & PUBLIC APP ENDPOINTS
// -----------------------------------------------------------------------------
const healthHandler = async (c) => {
  await pool.query('SELECT 1');
  return json(c, { ok: true, success: true, service: 'vesper-api', storage: 'neon', firebaseRtdbConfigured: firebaseRtdbConfigured() });
};
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

app.get('/api/status', async (c) => {
  const s = await pool.query('SELECT revision FROM app_state WHERE id=1');
  return okEnvelope(c, {
    service: 'vesper-api',
    storage: 'neon',
    firebaseRtdbConfigured: firebaseRtdbConfigured(),
    gmailConfigured: isGmailConfigured(),
    resendConfigured: isGmailConfigured(),
    revision: Number(s.rows[0]?.revision || 1)
  }, 'Service operational');
});

app.get('/api/app/config', async (c) => {
  const [l, s, t, a] = await Promise.all([
    pool.query('SELECT * FROM app_links WHERE id=1'),
    pool.query('SELECT revision FROM app_state WHERE id=1'),
    pool.query('SELECT count(*)::int AS n FROM remote_themes WHERE enabled=true'),
    pool.query('SELECT count(*)::int AS n FROM announcements WHERE active=true')
  ]);
  return okEnvelope(c, {
    revision: Number(s.rows[0]?.revision || 1),
    links: linksJson(l.rows[0]),
    themesCount: t.rows[0].n,
    announcementsCount: a.rows[0].n
  });
});

app.get('/api/app/update', async (c) => {
  await ensureExtendedSchemaAndSeed();
  const versionCodeRaw = c.req.query('versionCode');
  const versionCode = versionCodeRaw !== undefined ? Number(versionCodeRaw) : NaN;
  const u = await pool.query('SELECT * FROM update_config WHERE id=1');
  const row = u.rows[0];
  const hasDownload = Boolean(clean(row.apk_download_url, 2048));
  const effectiveMin = row.force_update ? Math.max(row.min_supported_version_code, row.latest_version_code) : row.min_supported_version_code;
  const isAvailable = Boolean(row.update_enabled && hasDownload && (Number.isFinite(versionCode) ? versionCode < row.latest_version_code : true));
  const blocked = Boolean(row.update_enabled && row.force_update && hasDownload && Number.isFinite(versionCode) && versionCode < effectiveMin);
  return okEnvelope(c, { ...updateJson(row), isAvailable, updateAvailable: isAvailable, blocked });
});

app.get('/api/app/announcements', async (c) => {
  await ensureExtendedSchemaAndSeed();
  const a = await pool.query('SELECT * FROM announcements WHERE active=true ORDER BY updated_at DESC');
  return okEnvelope(c, { announcements: a.rows.map(announcementJson) });
});

app.get('/api/app/themes', async (c) => {
  await ensureExtendedSchemaAndSeed();
  const t = await pool.query('SELECT * FROM remote_themes WHERE enabled=true ORDER BY sort_order,name');
  return okEnvelope(c, { themes: t.rows.map(themeJson) });
});

app.post('/api/app/devices/register', async (c) => {
  if (limited(c, 'device-register', 60)) return errEnvelope(c, 429, 'RATE_LIMITED', 'Too many requests');
  const b = await getBody(c);
  const deviceId = clean(b.deviceId, 180);
  const fcmToken = clean(b.fcmToken, 512);
  const topic = clean(b.topic, 100) || 'vesper_all';
  if (!deviceId || !fcmToken) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'deviceId and fcmToken are required');
  const r = await pool.query(
    `INSERT INTO device_tokens(device_id_hash,fcm_token,topic,is_active) VALUES($1,$2,$3,true) ON CONFLICT(device_id_hash) DO UPDATE SET fcm_token=EXCLUDED.fcm_token,topic=EXCLUDED.topic,is_active=true,updated_at=now() RETURNING id,topic,is_active`,
    [hash(deviceId), fcmToken, topic]
  );
  return okEnvelope(c, { id: r.rows[0].id, topic: r.rows[0].topic, active: r.rows[0].is_active }, 'Device registered', 201);
});

app.put('/api/app/devices/token', async (c) => {
  if (limited(c, 'device-token', 60)) return errEnvelope(c, 429, 'RATE_LIMITED', 'Too many requests');
  const b = await getBody(c);
  const deviceId = clean(b.deviceId, 180);
  const fcmToken = clean(b.fcmToken, 512);
  const topic = clean(b.topic, 100) || 'vesper_all';
  if (!deviceId || !fcmToken) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'deviceId and fcmToken are required');
  const r = await pool.query(
    `INSERT INTO device_tokens(device_id_hash,fcm_token,topic,is_active) VALUES($1,$2,$3,true) ON CONFLICT(device_id_hash) DO UPDATE SET fcm_token=EXCLUDED.fcm_token,topic=EXCLUDED.topic,is_active=true,updated_at=now() RETURNING id,topic,is_active`,
    [hash(deviceId), fcmToken, topic]
  );
  return okEnvelope(c, { id: r.rows[0].id, topic: r.rows[0].topic, active: r.rows[0].is_active }, 'Token refreshed');
});

app.delete('/api/app/devices/token', async (c) => {
  const b = await getBody(c);
  const deviceId = clean(b.deviceId || c.req.query('deviceId'), 180);
  const fcmToken = clean(b.fcmToken || c.req.query('fcmToken'), 512);
  if (!deviceId && !fcmToken) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'deviceId or fcmToken is required');
  if (deviceId) await pool.query('UPDATE device_tokens SET is_active=false,updated_at=now() WHERE device_id_hash=$1', [hash(deviceId)]);
  else await pool.query('UPDATE device_tokens SET is_active=false,updated_at=now() WHERE fcm_token=$1', [fcmToken]);
  return okEnvelope(c, { removed: true }, 'Token removed');
});

// -----------------------------------------------------------------------------
// CLIENT BOOTSTRAP, SSE STREAM, CRASHES & FEEDBACK (/api/v1/client/*)
// -----------------------------------------------------------------------------
app.post('/api/v1/client/bootstrap', async (c) => {
  await ensureExtendedSchemaAndSeed();
  if (limited(c, 'bootstrap', 90)) return json(c, { error: 'Too many requests' }, 429);
  const b = await getBody(c);
  const device = clean(b.deviceId, 180);
  if (!device) return json(c, { error: 'deviceId is required' }, 400);
  const versionCode = asInt(b.versionCode);
  const versionName = clean(b.versionName, 64);
  const sdk = asInt(b.androidSdk);
  const [u, t, a, l, s] = await Promise.all([
    pool.query('SELECT * FROM update_config WHERE id=1'),
    pool.query('SELECT * FROM remote_themes WHERE enabled=true ORDER BY sort_order,name'),
    pool.query('SELECT * FROM announcements WHERE active=true ORDER BY updated_at DESC'),
    pool.query('SELECT * FROM app_links WHERE id=1'),
    pool.query('SELECT revision FROM app_state WHERE id=1')
  ]);
  const upd = u.rows[0];
  const hasDownload = Boolean(clean(upd.apk_download_url, 2048));
  const effectiveMin = upd.force_update ? Math.max(upd.min_supported_version_code, upd.latest_version_code) : upd.min_supported_version_code;
  const blocked = Boolean(upd.update_enabled && upd.force_update && hasDownload && versionCode < effectiveMin);
  const grant = token();
  await pool.query(
    `INSERT INTO device_sessions(device_id_hash,app_version,version_code,android_sdk,allowed,blocked_reason,session_token_hash,last_seen_at) VALUES($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT(device_id_hash) DO UPDATE SET app_version=EXCLUDED.app_version,version_code=EXCLUDED.version_code,android_sdk=EXCLUDED.android_sdk,allowed=EXCLUDED.allowed,blocked_reason=EXCLUDED.blocked_reason,session_token_hash=EXCLUDED.session_token_hash,last_seen_at=now()`,
    [hash(device), versionName, versionCode, sdk, !blocked, blocked ? 'minimum supported version required' : '', hash(grant)]
  );
  return json(
    c,
    {
      allowed: !blocked,
      blocked,
      updateAvailable: upd.update_enabled && hasDownload && versionCode < upd.latest_version_code,
      sessionGrant: blocked ? '' : grant,
      revision: Number(s.rows[0]?.revision || 1),
      rtdbUrl: '',
      updateConfig: updateJson(upd),
      remoteThemes: t.rows.map(themeJson),
      announcements: a.rows.map(announcementJson),
      links: linksJson(l.rows[0])
    },
    blocked ? 426 : 200
  );
});

app.post('/api/v1/client/crashes', async (c) => {
  if (limited(c, 'crash', 12)) return json(c, { error: 'Rate limit exceeded' }, 429);
  const b = await getBody(c);
  const r = await pool.query(
    `INSERT INTO crash_reports(app_version,version_code,device_model,android_version,sdk_int,stack_trace) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
    [clean(b.appVersion, 64), asInt(b.versionCode), clean(b.deviceModel, 160), clean(b.androidVersion, 64), asInt(b.sdkInt), clean(b.stackTrace, 12000)]
  );
  await bumpRevision();
  return json(c, { ok: true, id: r.rows[0].id }, 201);
});

app.post('/api/v1/client/feedback', async (c) => {
  if (limited(c, 'feedback', 8)) return json(c, { error: 'Rate limit exceeded' }, 429);
  const b = await getBody(c);
  if (!clean(b.message, 10000)) return json(c, { error: 'Message is required' }, 400);
  const r = await pool.query(
    `INSERT INTO feedback(sender_name,contact,category,message,app_version,device_model) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
    [clean(b.senderName, 120) || 'Vesper Listener', clean(b.contact, 240), clean(b.category, 80) || 'general', clean(b.message, 10000), clean(b.appVersion, 64), clean(b.deviceModel, 160)]
  );
  await bumpRevision();
  return json(c, { ok: true, id: r.rows[0].id }, 201);
});

app.get('/api/v1/client/stream', async (c) => {
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      let last = -1;
      let closed = false;
      const send = async () => {
        if (closed) return;
        try {
          const r = await pool.query('SELECT revision FROM app_state WHERE id=1');
          const rev = Number(r.rows[0]?.revision || 1);
          if (rev !== last) {
            last = rev;
            controller.enqueue(enc.encode(`event: sync\ndata: ${JSON.stringify({ revision: rev })}\n\n`));
          } else {
            controller.enqueue(enc.encode(': keepalive\n\n'));
          }
        } catch {
          controller.enqueue(enc.encode(': retry\n\n'));
        }
      };
      send();
      const timer = setInterval(send, 5000);
      c.req.raw.signal.addEventListener('abort', () => {
        closed = true;
        clearInterval(timer);
        try { controller.close(); } catch {}
      });
    },
    cancel() {}
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
});

// -----------------------------------------------------------------------------
// ADMIN AUTHENTICATION & PASSWORD RECOVERY
// -----------------------------------------------------------------------------
app.get('/api/v1/admin/auth/status', async (c) => {
  await ensureConfiguredAdmin();
  const r = await pool.query('SELECT count(*)::int AS n FROM admin_users');
  return json(c, {
    mode: r.rows[0].n ? 'claimed' : 'unclaimed',
    configured: Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_INITIAL_PASSWORD),
    storage: 'neon',
    firebaseRtdbConfigured: firebaseRtdbConfigured(),
    rtdbUrl: clean(process.env.FIREBASE_DATABASE_URL, 512),
    gmailConfigured: isGmailConfigured(),
    resendConfigured: isGmailConfigured()
  });
});

app.post('/api/v1/admin/auth/bootstrap', async (c) => {
  if (limited(c, 'admin-bootstrap', 5, 300000)) return json(c, { error: 'Try again later' }, 429);
  const b = await getBody(c);
  const pass = clean(b.passcode, 256);
  const expected = Buffer.from(process.env.ADMIN_BOOTSTRAP_CODE || '');
  const supplied = Buffer.from(pass);
  if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return json(c, { error: 'Invalid initial setup code' }, 403);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const count = await client.query('SELECT count(*)::int AS n FROM admin_users');
    if (count.rows[0].n) {
      await client.query('ROLLBACK');
      return json(c, { error: 'Admin has already been claimed' }, 409);
    }
    const email = clean(b.email || process.env.ADMIN_EMAIL, 254).toLowerCase() || 'owner';
    const r = await client.query(`INSERT INTO admin_users(username,password_hash,role) VALUES($1,$2,'owner') RETURNING id,username,role`, [email, passHash(pass)]);
    await client.query('COMMIT');
    const session = await createAdminSession(c, r.rows[0]);
    await audit(r.rows[0].id, 'admin.claimed', 'Initial owner account created', c, 'admin_user', r.rows[0].id);
    return json(c, { token: session });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
});

const loginHandler = async (c, envelope) => {
  if (limited(c, 'admin-login', 8, 300000)) {
    return envelope ? errEnvelope(c, 429, 'RATE_LIMITED', 'Too many login attempts') : json(c, { error: 'Too many login attempts' }, 429);
  }
  await ensureConfiguredAdmin();
  const b = await getBody(c);
  const email = clean(b.email || b.username, 254).toLowerCase();
  const password = String(b.password || '');
  const r = await pool.query('SELECT * FROM admin_users WHERE lower(username)=lower($1) AND active=true LIMIT 1', [email]);
  if (!r.rowCount || !passVerify(password, r.rows[0].password_hash)) {
    return envelope ? errEnvelope(c, 401, 'INVALID_CREDENTIALS', 'Invalid email or password') : json(c, { error: 'Invalid email or password' }, 401);
  }
  const sessionToken = await createAdminSession(c, r.rows[0]);
  await audit(r.rows[0].id, 'admin.login', `Signed in (${r.rows[0].username})`, c, 'admin_session', r.rows[0].id);
  const payload = { token: sessionToken, email: r.rows[0].username, role: r.rows[0].role };
  return envelope ? okEnvelope(c, payload, 'Signed in') : json(c, payload);
};
app.post('/api/v1/admin/auth/login', (c) => loginHandler(c, false));
app.post('/api/admin/login', (c) => loginHandler(c, true));

const logoutHandler = async (c, envelope) => {
  await pool.query('UPDATE admin_sessions SET revoked_at=now() WHERE id=$1', [c.get('admin').id]);
  return envelope ? okEnvelope(c, { ok: true }, 'Signed out') : json(c, { ok: true });
};
app.post('/api/v1/admin/auth/logout', auth, (c) => logoutHandler(c, false));
app.post('/api/admin/logout', auth, (c) => logoutHandler(c, true));

const meHandler = (c, envelope) => {
  const adm = c.get('admin');
  const data = { id: adm.admin_id, email: adm.username, role: adm.role };
  return envelope ? okEnvelope(c, data) : json(c, data);
};
app.get('/api/admin/me', auth, (c) => meHandler(c, true));
app.get('/api/v1/admin/auth/me', auth, (c) => meHandler(c, false));

const forgotHandler = async (c, envelope) => {
  if (limited(c, 'admin-password-reset', 4, 900000)) {
    const msg = 'Please wait before requesting another reset PIN';
    return envelope ? errEnvelope(c, 429, 'RATE_LIMITED', msg) : json(c, { error: msg }, 429);
  }
  const b = await getBody(c);
  const email = clean(b.email, 254).toLowerCase();
  if (!email.includes('@')) {
    const msg = 'Enter a valid Gmail address';
    return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', msg) : json(c, { error: msg }, 400);
  }
  if (!isGmailConfigured()) {
    const msg = 'Gmail SMTP is not configured on the server. Set GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password).';
    return envelope ? errEnvelope(c, 503, 'GMAIL_NOT_CONFIGURED', msg) : json(c, { error: msg }, 503);
  }
  const r = await pool.query('SELECT id FROM admin_users WHERE lower(username)=lower($1) AND active=true LIMIT 1', [email]);
  if (!r.rowCount) {
    return envelope ? okEnvelope(c, { ok: true }, 'If registered, a 6-digit PIN has been sent to your Gmail.') : json(c, { ok: true });
  }
  const pin = String(randomInt(100000, 1000000));
  await pool.query('DELETE FROM admin_password_resets WHERE admin_id=$1', [r.rows[0].id]);
  await pool.query(`INSERT INTO admin_password_resets(admin_id,pin_hash,attempts,expires_at) VALUES($1,$2,0,now()+interval '10 minutes')`, [r.rows[0].id, hash(pin)]);
  try {
    await sendPasswordResetEmail(email, pin);
  } catch (e) {
    await pool.query('DELETE FROM admin_password_resets WHERE admin_id=$1', [r.rows[0].id]);
    const errMsg = e?.message || 'SMTP error';
    console.error('[vesper-gmail-reset]', errMsg);
    const msg = errMsg === 'GMAIL_NOT_CONFIGURED'
      ? 'Gmail SMTP is not configured on the server. Set GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password).'
      : 'Unable to send 6-digit PIN via Gmail. Verify GMAIL_USER and GMAIL_APP_PASSWORD on the server.';
    return envelope ? errEnvelope(c, 503, 'GMAIL_UNAVAILABLE', msg) : json(c, { error: msg }, 503);
  }
  return envelope ? okEnvelope(c, { ok: true }, 'If registered, a 6-digit PIN has been sent to your Gmail.') : json(c, { ok: true });
};
app.post('/api/v1/admin/auth/password-reset/request', (c) => forgotHandler(c, false));
app.post('/api/admin/forgot-password', (c) => forgotHandler(c, true));

const verifyPinHandler = async (c, envelope) => {
  if (limited(c, 'admin-verify-pin', 8, 900000)) {
    const msg = 'Too many verification attempts';
    return envelope ? errEnvelope(c, 429, 'RATE_LIMITED', msg) : json(c, { error: msg }, 429);
  }
  const b = await getBody(c);
  const email = clean(b.email, 254).toLowerCase();
  const pin = clean(b.pin, 6);
  if (!email.includes('@') || !/^\d{6}$/.test(pin)) {
    const msg = 'Enter your email and six-digit PIN';
    return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', msg) : json(c, { error: msg }, 400);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `SELECT pr.id AS reset_id, pr.pin_hash, pr.attempts FROM admin_users a JOIN admin_password_resets pr ON pr.admin_id=a.id WHERE lower(a.username)=lower($1) AND a.active=true AND pr.expires_at>now() ORDER BY pr.created_at DESC LIMIT 1 FOR UPDATE OF pr`,
      [email]
    );
    if (!r.rowCount) {
      await client.query('ROLLBACK');
      const msg = 'Invalid or expired reset PIN';
      return envelope ? errEnvelope(c, 400, 'INVALID_PIN', msg) : json(c, { error: msg }, 400);
    }
    const row = r.rows[0];
    if (Number(row.attempts) >= 5) {
      await client.query('DELETE FROM admin_password_resets WHERE id=$1', [row.reset_id]);
      await client.query('COMMIT');
      const msg = 'Too many incorrect PIN attempts. Request a new PIN.';
      return envelope ? errEnvelope(c, 400, 'PIN_LOCKED', msg) : json(c, { error: msg }, 400);
    }
    if (!timingSafeEqual(Buffer.from(hash(pin)), Buffer.from(row.pin_hash))) {
      await client.query('UPDATE admin_password_resets SET attempts=attempts+1 WHERE id=$1', [row.reset_id]);
      await client.query('COMMIT');
      const msg = 'Invalid or expired reset PIN';
      return envelope ? errEnvelope(c, 400, 'INVALID_PIN', msg) : json(c, { error: msg }, 400);
    }
    await client.query('UPDATE admin_password_resets SET verified_at=now() WHERE id=$1', [row.reset_id]);
    await client.query('COMMIT');
    return envelope ? okEnvelope(c, { ok: true, verified: true }, 'PIN verified') : json(c, { ok: true, verified: true });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
};
app.post('/api/v1/admin/auth/password-reset/verify', (c) => verifyPinHandler(c, false));
app.post('/api/admin/verify-pin', (c) => verifyPinHandler(c, true));

const resetConfirmHandler = async (c, envelope) => {
  if (limited(c, 'admin-password-reset-confirm', 8, 900000)) {
    const msg = 'Too many reset attempts';
    return envelope ? errEnvelope(c, 429, 'RATE_LIMITED', msg) : json(c, { error: msg }, 429);
  }
  const b = await getBody(c);
  const email = clean(b.email, 254).toLowerCase();
  const pin = clean(b.pin, 6);
  const password = String(b.newPassword || b.password || '');
  if (!/^\d{6}$/.test(pin) || password.length < 8 || password.length > 256) {
    const msg = 'Enter a valid six-digit PIN and a password of at least 8 characters';
    return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', msg) : json(c, { error: msg }, 400);
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query(
      `SELECT a.id,pr.id AS reset_id,pr.pin_hash,pr.attempts FROM admin_users a JOIN admin_password_resets pr ON pr.admin_id=a.id WHERE lower(a.username)=lower($1) AND a.active=true AND pr.expires_at>now() ORDER BY pr.created_at DESC LIMIT 1 FOR UPDATE OF pr`,
      [email]
    );
    if (!r.rowCount) {
      await client.query('ROLLBACK');
      const msg = 'Invalid or expired reset PIN';
      return envelope ? errEnvelope(c, 400, 'INVALID_PIN', msg) : json(c, { error: msg }, 400);
    }
    const row = r.rows[0];
    if (Number(row.attempts) >= 5) {
      await client.query('DELETE FROM admin_password_resets WHERE id=$1', [row.reset_id]);
      await client.query('COMMIT');
      const msg = 'Too many incorrect PIN attempts. Request a new PIN.';
      return envelope ? errEnvelope(c, 400, 'PIN_LOCKED', msg) : json(c, { error: msg }, 400);
    }
    if (!timingSafeEqual(Buffer.from(hash(pin)), Buffer.from(row.pin_hash))) {
      await client.query('UPDATE admin_password_resets SET attempts=attempts+1 WHERE id=$1', [row.reset_id]);
      await client.query('COMMIT');
      const msg = 'Invalid or expired reset PIN';
      return envelope ? errEnvelope(c, 400, 'INVALID_PIN', msg) : json(c, { error: msg }, 400);
    }
    await client.query('UPDATE admin_users SET password_hash=$1,updated_at=now() WHERE id=$2', [passHash(password), row.id]);
    await client.query('DELETE FROM admin_password_resets WHERE admin_id=$1', [row.id]);
    await client.query('UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=$1 AND revoked_at IS NULL', [row.id]);
    await client.query('COMMIT');
    await audit(row.id, 'admin.password_reset', 'Admin password reset via 6-digit PIN', c, 'admin_user', row.id);
    return envelope ? okEnvelope(c, { ok: true }, 'Password reset successfully') : json(c, { ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
};
app.post('/api/v1/admin/auth/password-reset/confirm', (c) => resetConfirmHandler(c, false));
app.post('/api/admin/reset-password', (c) => resetConfirmHandler(c, true));

// -----------------------------------------------------------------------------
// ADMIN CONFIGURATION, OVERVIEW, UPDATES, THEMES, ANNOUNCEMENTS, PUSH
// -----------------------------------------------------------------------------
app.get('/api/admin/config', auth, async (c) => {
  let backendBaseUrl = '';
  try {
    const val = await firebaseBackendUrl();
    backendBaseUrl = typeof val === 'string' ? val : '';
  } catch {}
  return okEnvelope(c, {
    backendBaseUrl,
    firebaseRtdbConfigured: firebaseRtdbConfigured(),
    firebaseDatabaseUrl: clean(process.env.FIREBASE_DATABASE_URL, 512),
    storage: 'neon'
  });
});

const getBackendUrlHandler = async (c, envelope) => {
  try {
    const value = await firebaseBackendUrl();
    const val = typeof value === 'string' ? value : '';
    return envelope ? okEnvelope(c, { backendBaseUrl: val }) : json(c, { backendBaseUrl: val });
  } catch (e) {
    const msg = e.message || 'Unable to read Firebase configuration';
    return envelope ? errEnvelope(c, 502, 'FIREBASE_ERROR', msg) : json(c, { error: msg }, 502);
  }
};
app.get('/api/v1/admin/config/backend-url', auth, (c) => getBackendUrlHandler(c, false));
app.get('/api/admin/config/backend-url', auth, (c) => getBackendUrlHandler(c, true));

const putBackendUrlHandler = async (c, envelope) => {
  const b = await getBody(c);
  const value = clean(b.backendBaseUrl, 2048).replace(/\/$/, '');
  if (!/^https:\/\//i.test(value)) {
    const msg = 'Backend URL must use HTTPS';
    return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', msg) : json(c, { error: msg }, 400);
  }
  try {
    await firebaseBackendUrl(value);
    await audit(c.get('admin').admin_id, 'config.backend_url.updated', `App backend URL updated to ${value}`, c, 'firebase_config', 'app_config/backend_base_url');
    return envelope ? okEnvelope(c, { ok: true, backendBaseUrl: value }, 'Backend URL updated') : json(c, { ok: true, backendBaseUrl: value });
  } catch (e) {
    const msg = e.message || 'Unable to update Firebase configuration';
    return envelope ? errEnvelope(c, 502, 'FIREBASE_ERROR', msg) : json(c, { error: msg }, 502);
  }
};
app.put('/api/v1/admin/config/backend-url', auth, (c) => putBackendUrlHandler(c, false));
app.put('/api/admin/config/backend-url', auth, (c) => putBackendUrlHandler(c, true));

app.get('/api/v1/admin/overview', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const [u, t, a, l, cr, fb, al, s, dt] = await Promise.all([
    pool.query('SELECT * FROM update_config WHERE id=1'),
    pool.query('SELECT * FROM remote_themes ORDER BY sort_order,name'),
    pool.query('SELECT * FROM announcements ORDER BY updated_at DESC'),
    pool.query('SELECT * FROM app_links WHERE id=1'),
    pool.query('SELECT * FROM crash_reports ORDER BY created_at DESC LIMIT 100'),
    pool.query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 100'),
    pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100'),
    pool.query('SELECT revision FROM app_state WHERE id=1'),
    pool.query('SELECT count(*)::int AS n FROM device_tokens WHERE is_active=true')
  ]);
  return json(c, {
    revision: Number(s.rows[0]?.revision || 1),
    activeDeviceTokensCount: Number(dt.rows[0]?.n || 0),
    storage: 'neon',
    firebaseRtdbConfigured: firebaseRtdbConfigured(),
    rtdbUrl: clean(process.env.FIREBASE_DATABASE_URL, 512),
    gmailConfigured: isGmailConfigured(),
    resendConfigured: isGmailConfigured(),
    updateConfig: updateJson(u.rows[0]),
    remoteThemes: t.rows.map(themeJson),
    announcements: a.rows.map(announcementJson),
    links: linksJson(l.rows[0]),
    crashes: cr.rows.map((x) => ({
      id: x.id,
      appVersion: x.app_version,
      versionCode: x.version_code,
      deviceModel: x.device_model,
      androidVersion: x.android_version,
      sdkInt: x.sdk_int,
      stackTrace: x.stack_trace,
      resolved: x.resolved,
      createdAt: new Date(x.created_at).getTime()
    })),
    feedback: fb.rows.map((x) => ({
      id: x.id,
      senderName: x.sender_name,
      contact: x.contact,
      category: x.category,
      message: x.message,
      appVersion: x.app_version,
      deviceModel: x.device_model,
      status: x.status,
      createdAt: new Date(x.created_at).getTime()
    })),
    auditLogs: al.rows.map((x) => ({
      id: x.id,
      action: x.action,
      summary: x.summary,
      createdAt: new Date(x.created_at).getTime()
    }))
  });
});

const saveUpdateHandler = async (c, envelope) => {
  const b = await getBody(c);
  const updateEnabled = asBool(b.updateEnabled ?? b.isAvailable ?? b.isPublished);
  const forceUpdate = b.forceUpdate !== undefined ? asBool(b.forceUpdate) : !asBool(b.cancelUpdate);
  const latestVersionCode = Math.max(1, asInt(b.latestVersionCode ?? b.versionCode, 4));
  const latestVersionName = clean(b.latestVersionName ?? b.versionName, 64) || '2.1.1';
  const minSupportedVersionCode = Math.max(1, asInt(b.minSupportedVersionCode, forceUpdate ? latestVersionCode : 1));
  const apkDownloadUrl = clean(b.apkDownloadUrl ?? b.apkUrl, 2048);
  const apkSha256 = clean(b.apkSha256, 64);
  const normalizeSha256 = (val) => String(val ?? '').trim().replace(/^sha256:/i, '').replace(/[:\s]/g, '').toLowerCase();
  const changelog = clean(b.changelog, 5000);
  const updateDialogTitle = clean(b.updateDialogTitle ?? b.dialogTitle, 180) || 'A new release of Vesper Music is ready to download & install.';
  const updateDialogMessage = clean(b.updateDialogMessage ?? b.dialogMessage, 500) || 'An updated version is available. Download it to get the latest improvements.';

  const fail = (status, code, msg) => (envelope ? errEnvelope(c, status, code, msg) : json(c, { error: msg }, status));
  if (apkSha256 && !/^[a-f0-9]{64}$/i.test(apkSha256)) return fail(400, 'VALIDATION_ERROR', 'APK SHA-256 must be 64 hexadecimal characters');
  await ensureExtendedSchemaAndSeed();
  let expectedSignerSha256;
  if (b.expectedSignerSha256 !== undefined) {
    expectedSignerSha256 = normalizeSha256(b.expectedSignerSha256);
    if (expectedSignerSha256 && !/^[a-f0-9]{64}$/i.test(expectedSignerSha256)) {
      return fail(400, 'VALIDATION_ERROR', 'App signature SHA-256 must be 64 hexadecimal characters');
    }
  } else {
    const curRow = await pool.query('SELECT expected_signer_sha256 FROM update_config WHERE id=1');
    expectedSignerSha256 = curRow.rows[0]?.expected_signer_sha256 ?? 'a9b3997b1221720671117c6e07a94c88f7ac9c2a513cfa973c45bce8852088f3';
  }
  if (apkDownloadUrl) {
    try {
      const parsed = new URL(apkDownloadUrl);
      if (parsed.protocol !== 'https:' || !parsed.hostname) throw new Error('invalid');
    } catch {
      return fail(400, 'VALIDATION_ERROR', 'Enter a valid direct HTTPS download URL');
    }
  }
  if (updateEnabled && !apkDownloadUrl) return fail(400, 'VALIDATION_ERROR', 'Add a direct HTTPS APK download URL before publishing an update');
  if (forceUpdate && !updateEnabled) return fail(400, 'VALIDATION_ERROR', 'Enable the update prompt before enabling Force Update');
  if (minSupportedVersionCode > latestVersionCode) return fail(400, 'VALIDATION_ERROR', 'Minimum supported build cannot be higher than the latest build');

  await pool.query(
    `UPDATE update_config SET update_enabled=$1,force_update=$2,latest_version_code=$3,latest_version_name=$4,min_supported_version_code=$5,apk_download_url=$6,apk_sha256=$7,expected_signer_sha256=$8,changelog=$9,update_dialog_title=$10,update_dialog_message=$11,updated_by=$12,updated_at=now() WHERE id=1`,
    [updateEnabled, forceUpdate, latestVersionCode, latestVersionName, minSupportedVersionCode, apkDownloadUrl, apkSha256, expectedSignerSha256, changelog, updateDialogTitle, updateDialogMessage, c.get('admin').admin_id]
  );
  if (updateEnabled && apkDownloadUrl) {
    const existing = await pool.query(
      `SELECT 1 FROM announcements WHERE notification_type='update' AND active=true AND cta_url=$1 AND message=$2 LIMIT 1`,
      [apkDownloadUrl, updateDialogMessage]
    );
    if (!existing.rowCount) {
      await pool.query(
        `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,'release','update','Download',$3,$4,true)`,
        ['New Update', updateDialogMessage, apkDownloadUrl, !forceUpdate]
      );
    }
  }
  const rev = await bumpRevision();
  await audit(c.get('admin').admin_id, 'update.config.saved', `Update policy changed to ${latestVersionName} (${latestVersionCode})`, c, 'update_config', '1');
  let push = { sent: false, reason: updateEnabled ? 'Update push not attempted' : 'Update campaign is disabled' };
  if (updateEnabled) {
    try {
      push = await sendFcmUpdate({ updateDialogTitle, updateDialogMessage, latestVersionCode, latestVersionName });
    } catch (error) {
      console.error('[vesper-fcm] Update saved but push failed', error);
      push = { sent: false, error: error.message || 'FCM send failed' };
    }
  }
  const u = await pool.query('SELECT * FROM update_config WHERE id=1');
  const payload = { ok: true, revision: rev, updateConfig: updateJson(u.rows[0]), push };
  return envelope ? okEnvelope(c, payload, 'Update settings saved') : json(c, payload);
};
app.get('/api/admin/updates', auth, async (c) => {
  const u = await pool.query('SELECT * FROM update_config WHERE id=1');
  return okEnvelope(c, { updates: [updateJson(u.rows[0])] });
});
app.post('/api/admin/updates', auth, (c) => saveUpdateHandler(c, true));
app.put('/api/admin/updates/:id', auth, (c) => saveUpdateHandler(c, true));
app.put('/api/v1/admin/update-config', auth, (c) => saveUpdateHandler(c, false));

app.delete('/api/admin/updates/:id', auth, async (c) => {
  await pool.query(`UPDATE update_config SET update_enabled=false,force_update=false,min_supported_version_code=1,updated_at=now() WHERE id=1`);
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'update.cancelled', 'Update policy cancelled', c, 'update_config', idFrom(c));
  return okEnvelope(c, { ok: true, revision }, 'Update disabled');
});

app.post('/api/admin/updates/:id/publish', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const u = await pool.query('SELECT * FROM update_config WHERE id=1');
  const cur = u.rows[0];
  if (!clean(cur.apk_download_url, 2048)) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'Set an HTTPS APK download URL before publishing');
  await pool.query('UPDATE update_config SET update_enabled=true,updated_by=$1,updated_at=now() WHERE id=1', [c.get('admin').admin_id]);
  const msg = cur.update_dialog_message || 'An updated version is available. Download it to get the latest improvements.';
  const existing = await pool.query(
    `SELECT 1 FROM announcements WHERE notification_type='update' AND active=true AND cta_url=$1 AND message=$2 LIMIT 1`,
    [cur.apk_download_url, msg]
  );
  if (!existing.rowCount) {
    await pool.query(
      `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES('New Update',$1,'release','update','Download',$2,$3,true)`,
      [msg, cur.apk_download_url, !cur.force_update]
    );
  }
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'update.published', `Published update ${cur.latest_version_name}`, c, 'update_config', idFrom(c));
  let push = { sent: false };
  try {
    push = await sendFcmUpdate(updateJson(cur));
  } catch (e) {
    push = { sent: false, error: e.message || 'FCM send failed' };
  }
  return okEnvelope(c, { revision, push }, 'Update published');
});

app.post('/api/v1/admin/update-config/cancel', auth, async (c) => {
  await pool.query(`UPDATE update_config SET update_enabled=false,force_update=false,min_supported_version_code=1,updated_at=now() WHERE id=1`);
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'update.cancelled', 'Update policy cancelled', c, 'update_config', '1');
  return json(c, { ok: true, revision, firebaseSync: { synced: false } });
});

app.get('/api/admin/themes', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const t = await pool.query('SELECT * FROM remote_themes ORDER BY sort_order,name');
  return okEnvelope(c, { themes: t.rows.map(themeJson) });
});

const createThemeHandler = async (c, envelope) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  if (!clean(b.name, 120)) return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', 'Theme name is required') : json(c, { error: 'Theme name is required' }, 400);
  const slug = themeSlug(b.slug) || themeSlug(b.name);
  if (!slug) return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', 'A valid theme name is required') : json(c, { error: 'A valid theme name is required' }, 400);
  const duplicate = await pool.query('SELECT 1 FROM remote_themes WHERE slug=$1', [slug]);
  if (duplicate.rowCount) {
    const msg = 'A theme with this name already exists. Choose a different name.';
    return envelope ? errEnvelope(c, 409, 'DUPLICATE_SLUG', msg) : json(c, { error: msg }, 409);
  }
  const enabled = b.enabled !== false;
  const isFullSolid = asBool(b.isFullSolid);
  const isGlass = asBool(b.isGlass);
  const showTopSheen = b.showTopSheen !== undefined ? b.showTopSheen !== false && b.showTopSheen !== 'false' : !isFullSolid;
  const isDynamic = asBool(b.isDynamic);
  const r = await pool.query(
    `INSERT INTO remote_themes(slug,name,subtitle,bg_top,bg_mid,bg_bottom,card_surface,solid_surface,accent,accent_secondary,is_full_solid,is_glass,show_top_sheen,is_dynamic,enabled,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
    [slug, clean(b.name, 120), clean(b.subtitle, 240), clean(b.bgTop, 9), clean(b.bgMid, 9), clean(b.bgBottom, 9), clean(b.cardSurface, 9), clean(b.solidSurface, 9), clean(b.accent, 9), clean(b.accentSecondary, 9), isFullSolid, isGlass, showTopSheen, isDynamic, enabled, asInt(b.sortOrder)]
  );
  let push = { sent: false, reason: enabled ? 'Push not attempted' : 'Theme saved as draft' };
  if (enabled) {
    const themeTitle = `New Theme: ${clean(b.name, 120)}`;
    const themeMsg = clean(b.subtitle, 240) || 'Try this new look in Settings → Theme & Appearance';
    const existingAnn = await pool.query(
      `SELECT id FROM announcements WHERE active=true AND lower(title)=lower($1) LIMIT 1`,
      [themeTitle]
    );
    const ann = existingAnn.rowCount
      ? await pool.query(
          `UPDATE announcements SET message=$1, notification_type='theme', cta_label='Try', updated_at=now() WHERE id=$2 RETURNING id`,
          [themeMsg, existingAnn.rows[0].id]
        )
      : await pool.query(
          `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,'info','theme','Try','',true,true) RETURNING id`,
          [themeTitle, themeMsg]
        );
    try {
      push = await sendFcmPayload({ topic: 'vesper_all', data: { type: 'theme', announcementId: String(ann.rows[0].id), title: themeTitle, message: themeMsg, severity: 'info', ctaLabel: 'Try' } });
    } catch (e) {
      push = { sent: false, error: e?.message || 'FCM send failed' };
    }
  }
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'theme.created', `Created theme ${clean(b.name, 120)}`, c, 'remote_theme', r.rows[0].id);
  const payload = { ok: true, id: r.rows[0].id, revision, published: Boolean(r.rows[0].enabled), push, theme: themeJson(r.rows[0]) };
  return envelope ? okEnvelope(c, payload, 'Theme created', 201) : json(c, payload, 201);
};
app.post('/api/v1/admin/themes', auth, (c) => createThemeHandler(c, false));
app.post('/api/admin/themes', auth, (c) => createThemeHandler(c, true));

const updateThemeHandler = async (c, envelope) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  const slug = themeSlug(b.slug) || themeSlug(b.name);
  if (!slug || !clean(b.name, 120)) return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', 'Theme name is required') : json(c, { error: 'Theme name is required' }, 400);
  const duplicate = await pool.query('SELECT 1 FROM remote_themes WHERE slug=$1 AND id<>$2', [slug, idFrom(c)]);
  if (duplicate.rowCount) {
    const msg = 'A theme with this name already exists. Choose a different name.';
    return envelope ? errEnvelope(c, 409, 'DUPLICATE_SLUG', msg) : json(c, { error: msg }, 409);
  }
  const prevRes = await pool.query('SELECT enabled FROM remote_themes WHERE id=$1 LIMIT 1', [idFrom(c)]);
  const wasEnabled = Boolean(prevRes.rows[0]?.enabled);
  const enabled = b.enabled !== false;
  const isFullSolid = asBool(b.isFullSolid);
  const isGlass = asBool(b.isGlass);
  const showTopSheen = b.showTopSheen !== undefined ? b.showTopSheen !== false && b.showTopSheen !== 'false' : !isFullSolid;
  const isDynamic = asBool(b.isDynamic);
  const r = await pool.query(
    `UPDATE remote_themes SET slug=$1,name=$2,subtitle=$3,bg_top=$4,bg_mid=$5,bg_bottom=$6,card_surface=$7,solid_surface=$8,accent=$9,accent_secondary=$10,is_full_solid=$11,is_glass=$12,show_top_sheen=$13,is_dynamic=$14,enabled=$15,sort_order=$16,updated_at=now() WHERE id=$17 RETURNING *`,
    [slug, clean(b.name, 120), clean(b.subtitle, 240), clean(b.bgTop, 9), clean(b.bgMid, 9), clean(b.bgBottom, 9), clean(b.cardSurface, 9), clean(b.solidSurface, 9), clean(b.accent, 9), clean(b.accentSecondary, 9), isFullSolid, isGlass, showTopSheen, isDynamic, enabled, asInt(b.sortOrder), idFrom(c)]
  );
  if (!r.rowCount) return envelope ? errEnvelope(c, 404, 'NOT_FOUND', 'Theme not found') : json(c, { error: 'Theme not found' }, 404);
  let push = { sent: false, reason: 'No new publish event' };
  if (!wasEnabled && enabled) {
    const themeTitle = `New Theme: ${clean(b.name, 120)}`;
    const themeMsg = clean(b.subtitle, 240) || 'Try this new look in Settings → Theme & Appearance';
    const existingAnn = await pool.query(
      `SELECT id FROM announcements WHERE active=true AND lower(title)=lower($1) LIMIT 1`,
      [themeTitle]
    );
    const ann = existingAnn.rowCount
      ? await pool.query(
          `UPDATE announcements SET message=$1, notification_type='theme', cta_label='Try', updated_at=now() WHERE id=$2 RETURNING id`,
          [themeMsg, existingAnn.rows[0].id]
        )
      : await pool.query(
          `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,'info','theme','Try','',true,true) RETURNING id`,
          [themeTitle, themeMsg]
        );
    try {
      push = await sendFcmPayload({ topic: 'vesper_all', data: { type: 'theme', announcementId: String(ann.rows[0].id), title: themeTitle, message: themeMsg, severity: 'info', ctaLabel: 'Try' } });
    } catch (e) {
      push = { sent: false, error: e?.message || 'FCM send failed' };
    }
  }
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'theme.updated', `Updated theme ${idFrom(c)}`, c, 'remote_theme', idFrom(c));
  const payload = { ok: true, id: r.rows[0].id, revision, published: Boolean(r.rows[0].enabled), push, theme: themeJson(r.rows[0]) };
  return envelope ? okEnvelope(c, payload, 'Theme updated') : json(c, payload);
};
app.put('/api/v1/admin/themes/:id', auth, (c) => updateThemeHandler(c, false));
app.put('/api/admin/themes/:id', auth, (c) => updateThemeHandler(c, true));

app.post('/api/admin/themes/:id/publish', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const prevRes = await pool.query('SELECT enabled FROM remote_themes WHERE id=$1 LIMIT 1', [idFrom(c)]);
  const wasEnabled = Boolean(prevRes.rows[0]?.enabled);
  const r = await pool.query('UPDATE remote_themes SET enabled=true,updated_at=now() WHERE id=$1 RETURNING *', [idFrom(c)]);
  if (!r.rowCount) return errEnvelope(c, 404, 'NOT_FOUND', 'Theme not found');
  let push = { sent: false, reason: wasEnabled ? 'Already published' : 'Push not attempted' };
  if (!wasEnabled) {
    const row = r.rows[0];
    const themeTitle = `New Theme: ${row.name}`;
    const themeMsg = row.subtitle || 'Try this new look in Settings → Theme & Appearance';
    const existingAnn = await pool.query(
      `SELECT id FROM announcements WHERE active=true AND lower(title)=lower($1) LIMIT 1`,
      [themeTitle]
    );
    const ann = existingAnn.rowCount
      ? await pool.query(
          `UPDATE announcements SET message=$1, notification_type='theme', cta_label='Try', updated_at=now() WHERE id=$2 RETURNING id`,
          [themeMsg, existingAnn.rows[0].id]
        )
      : await pool.query(
          `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,'info','theme','Try','',true,true) RETURNING id`,
          [themeTitle, themeMsg]
        );
    try {
      push = await sendFcmPayload({ topic: 'vesper_all', data: { type: 'theme', announcementId: String(ann.rows[0].id), title: themeTitle, message: themeMsg, severity: 'info', ctaLabel: 'Try' } });
    } catch (e) {
      push = { sent: false, error: e?.message || 'FCM send failed' };
    }
  }
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'theme.published', `Published theme ${idFrom(c)}`, c, 'remote_theme', idFrom(c));
  return okEnvelope(c, { revision, published: true, push, theme: themeJson(r.rows[0]) }, 'Theme published');
});

app.post('/api/admin/themes/:id/unpublish', auth, async (c) => {
  const r = await pool.query('UPDATE remote_themes SET enabled=false,updated_at=now() WHERE id=$1 RETURNING *', [idFrom(c)]);
  if (!r.rowCount) return errEnvelope(c, 404, 'NOT_FOUND', 'Theme not found');
  const revision = await bumpRevision();
  await audit(c.get('admin').admin_id, 'theme.unpublished', `Unpublished theme ${idFrom(c)}`, c, 'remote_theme', idFrom(c));
  return okEnvelope(c, { revision, published: false, theme: themeJson(r.rows[0]) }, 'Theme unpublished');
});

const deleteThemeHandler = async (c, envelope) => {
  const r = await pool.query('DELETE FROM remote_themes WHERE id=$1 RETURNING id', [idFrom(c)]);
  if (!r.rowCount) return envelope ? errEnvelope(c, 404, 'NOT_FOUND', 'Theme not found') : json(c, { error: 'Theme not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'theme.deleted', `Deleted theme ${idFrom(c)}`, c, 'remote_theme', idFrom(c));
  return envelope ? okEnvelope(c, { deleted: true }, 'Theme deleted') : json(c, { ok: true });
};
app.delete('/api/v1/admin/themes/:id', auth, (c) => deleteThemeHandler(c, false));
app.delete('/api/admin/themes/:id', auth, (c) => deleteThemeHandler(c, true));

app.get('/api/admin/announcements', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const a = await pool.query('SELECT * FROM announcements ORDER BY updated_at DESC');
  return okEnvelope(c, { announcements: a.rows.map(announcementJson) });
});

const createAnnouncementHandler = async (c, envelope) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  if (!clean(b.title, 180) || !clean(b.message, 12000)) {
    const msg = 'Title and message are required';
    return envelope ? errEnvelope(c, 400, 'VALIDATION_ERROR', msg) : json(c, { error: msg }, 400);
  }
  const active = b.active !== false;
  const rawType = clean(b.type ?? b.notificationType, 24);
  const type = rawType === 'update' || rawType === 'theme' ? rawType : 'announcement';
  const r = await pool.query(
    `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [clean(b.title, 180), clean(b.message, 12000), clean(b.severity, 16) || 'info', type, clean(b.ctaLabel, 80), clean(b.ctaUrl, 2048), b.dismissible !== false, active]
  );
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'announcement.created', `Created announcement ${clean(b.title, 180)}`, c, 'announcement', r.rows[0].id);
  let push = { sent: false, reason: 'Announcement is inactive' };
  if (active) {
    try {
      push = await sendFcmAnnouncement(r.rows[0]);
    } catch (error) {
      console.error('[vesper-fcm] Announcement saved but push failed', error);
      push = { sent: false, error: error.message || 'FCM send failed' };
    }
  }
  const payload = { id: r.rows[0].id, announcement: announcementJson(r.rows[0]), push };
  return envelope ? okEnvelope(c, payload, 'Announcement created', 201) : json(c, payload, 201);
};
app.post('/api/v1/admin/announcements', auth, (c) => createAnnouncementHandler(c, false));
app.post('/api/admin/announcements', auth, (c) => createAnnouncementHandler(c, true));

const updateAnnouncementHandler = async (c, envelope) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  const rawType = clean(b.type ?? b.notificationType, 24);
  const existing = await pool.query('SELECT notification_type FROM announcements WHERE id=$1 LIMIT 1', [idFrom(c)]);
  const type = rawType === 'update' || rawType === 'theme' || rawType === 'announcement'
    ? rawType
    : (existing.rows[0]?.notification_type || 'announcement');
  const r = await pool.query(
    `UPDATE announcements SET title=$1,message=$2,severity=$3,notification_type=$4,cta_label=$5,cta_url=$6,dismissible=$7,active=$8,updated_at=now() WHERE id=$9 RETURNING *`,
    [clean(b.title, 180), clean(b.message, 12000), clean(b.severity, 16) || 'info', type, clean(b.ctaLabel, 80), clean(b.ctaUrl, 2048), b.dismissible !== false, b.active !== false, idFrom(c)]
  );
  if (!r.rowCount) return envelope ? errEnvelope(c, 404, 'NOT_FOUND', 'Announcement not found') : json(c, { error: 'Announcement not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'announcement.updated', `Updated announcement ${idFrom(c)}`, c, 'announcement', idFrom(c));
  const payload = { ok: true, announcement: announcementJson(r.rows[0]) };
  return envelope ? okEnvelope(c, payload, 'Announcement updated') : json(c, payload);
};
app.put('/api/v1/admin/announcements/:id', auth, (c) => updateAnnouncementHandler(c, false));
app.put('/api/admin/announcements/:id', auth, (c) => updateAnnouncementHandler(c, true));

app.post('/api/admin/announcements/:id/publish', auth, async (c) => {
  const r = await pool.query('UPDATE announcements SET active=true,updated_at=now() WHERE id=$1 RETURNING *', [idFrom(c)]);
  if (!r.rowCount) return errEnvelope(c, 404, 'NOT_FOUND', 'Announcement not found');
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'announcement.published', `Published announcement ${idFrom(c)}`, c, 'announcement', idFrom(c));
  let push = { sent: false };
  try {
    push = await sendFcmAnnouncement(r.rows[0]);
  } catch (e) {
    push = { sent: false, error: e.message || 'FCM send failed' };
  }
  return okEnvelope(c, { announcement: announcementJson(r.rows[0]), push }, 'Announcement published');
});

const deleteAnnouncementHandler = async (c, envelope) => {
  const r = await pool.query('DELETE FROM announcements WHERE id=$1 RETURNING id', [idFrom(c)]);
  if (!r.rowCount) return envelope ? errEnvelope(c, 404, 'NOT_FOUND', 'Announcement not found') : json(c, { error: 'Announcement not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'announcement.deleted', `Deleted announcement ${idFrom(c)}`, c, 'announcement', idFrom(c));
  return envelope ? okEnvelope(c, { deleted: true }, 'Announcement deleted') : json(c, { ok: true });
};
app.delete('/api/v1/admin/announcements/:id', auth, (c) => deleteAnnouncementHandler(c, false));
app.delete('/api/admin/announcements/:id', auth, (c) => deleteAnnouncementHandler(c, true));

app.post('/api/admin/notifications/send', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  const title = clean(b.title, 180);
  const message = clean(b.message ?? b.body, 4000);
  const fcmToken = clean(b.fcmToken ?? b.token, 512);
  const topic = clean(b.topic, 100) || 'vesper_all';
  if (!title || !message) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'title and message are required');
  let announcementId = clean(b.announcementId, 80);
  if (!fcmToken && b.saveAnnouncement !== false) {
    const saved = await pool.query(
      `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,$3,'announcement',$4,$5,true,true) RETURNING id`,
      [title, message, clean(b.severity, 16) || 'info', clean(b.ctaLabel, 80), clean(b.ctaUrl, 2048)]
    );
    announcementId = String(saved.rows[0].id);
    await bumpRevision();
  }
  try {
    const push = await sendFcmPayload({
      token: fcmToken || undefined,
      topic: fcmToken ? undefined : topic,
      data: {
        type: 'announcement',
        announcementId: announcementId || `push_${Date.now()}`,
        title,
        message,
        severity: clean(b.severity, 16) || 'info'
      }
    });
    await audit(c.get('admin').admin_id, 'notification.sent', `Sent FCM push "${title}"`, c, 'fcm_notification', announcementId || (fcmToken ? 'device' : topic));
    return okEnvelope(c, { ...push, announcementId }, 'Notification delivered');
  } catch (e) {
    return errEnvelope(c, 502, 'FCM_ERROR', e.message || 'FCM send failed');
  }
});

app.post('/api/admin/notifications/topic', auth, async (c) => {
  await ensureExtendedSchemaAndSeed();
  const b = await getBody(c);
  const title = clean(b.title, 180);
  const message = clean(b.message ?? b.body, 4000);
  const topic = clean(b.topic, 100) || 'vesper_all';
  if (!title || !message) return errEnvelope(c, 400, 'VALIDATION_ERROR', 'title and message are required');
  let announcementId = clean(b.announcementId, 80);
  if (b.saveAnnouncement !== false) {
    const saved = await pool.query(
      `INSERT INTO announcements(title,message,severity,notification_type,cta_label,cta_url,dismissible,active) VALUES($1,$2,$3,'announcement',$4,$5,true,true) RETURNING id`,
      [title, message, clean(b.severity, 16) || 'info', clean(b.ctaLabel, 80), clean(b.ctaUrl, 2048)]
    );
    announcementId = String(saved.rows[0].id);
    await bumpRevision();
  }
  try {
    const push = await sendFcmPayload({
      topic,
      data: {
        type: 'announcement',
        announcementId: announcementId || `topic_${Date.now()}`,
        title,
        message,
        severity: clean(b.severity, 16) || 'info'
      }
    });
    await audit(c.get('admin').admin_id, 'notification.topic_sent', `Sent FCM topic(${topic}) "${title}"`, c, 'fcm_topic', topic);
    return okEnvelope(c, { ...push, announcementId }, 'Topic notification delivered');
  } catch (e) {
    return errEnvelope(c, 502, 'FCM_ERROR', e.message || 'FCM send failed');
  }
});

app.put('/api/v1/admin/links', auth, async (c) => {
  const b = await getBody(c);
  await pool.query(
    `UPDATE app_links SET rate_app_url=$1,share_app_text=$2,share_app_url=$3,telegram_url=$4,whatsapp_url=$5,updated_at=now() WHERE id=1`,
    [clean(b.rateAppUrl, 2048), clean(b.shareAppText, 500), clean(b.shareAppUrl, 2048), clean(b.telegramUrl, 2048), clean(b.whatsappUrl, 2048)]
  );
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'links.updated', 'App links updated', c, 'app_links', '1');
  return json(c, { ok: true });
});

app.patch('/api/v1/admin/crashes/:id', auth, async (c) => {
  const b = await getBody(c);
  const r = await pool.query('UPDATE crash_reports SET resolved=$1 WHERE id=$2 RETURNING id', [asBool(b.resolved), idFrom(c)]);
  if (!r.rowCount) return json(c, { error: 'Crash report not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'crash.updated', `Crash report ${idFrom(c)} updated`, c, 'crash_report', idFrom(c));
  return json(c, { ok: true });
});

app.delete('/api/v1/admin/crashes/:id', auth, async (c) => {
  const r = await pool.query('DELETE FROM crash_reports WHERE id=$1 RETURNING id', [idFrom(c)]);
  if (!r.rowCount) return json(c, { error: 'Crash report not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'crash.deleted', `Deleted crash report ${idFrom(c)}`, c, 'crash_report', idFrom(c));
  return json(c, { ok: true });
});

app.patch('/api/v1/admin/feedback/:id', auth, async (c) => {
  const b = await getBody(c);
  const status = clean(b.status, 24);
  if (!['new', 'reviewed', 'in_progress', 'resolved', 'closed'].includes(status)) {
    return json(c, { error: 'Invalid feedback status' }, 400);
  }
  const r = await pool.query('UPDATE feedback SET status=$1 WHERE id=$2 RETURNING id', [status, idFrom(c)]);
  if (!r.rowCount) return json(c, { error: 'Feedback not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'feedback.updated', `Feedback ${idFrom(c)} set to ${status}`, c, 'feedback', idFrom(c));
  return json(c, { ok: true });
});

app.delete('/api/v1/admin/feedback/:id', auth, async (c) => {
  const r = await pool.query('DELETE FROM feedback WHERE id=$1 RETURNING id', [idFrom(c)]);
  if (!r.rowCount) return json(c, { error: 'Feedback not found' }, 404);
  await bumpRevision();
  await audit(c.get('admin').admin_id, 'feedback.deleted', `Deleted feedback ${idFrom(c)}`, c, 'feedback', idFrom(c));
  return json(c, { ok: true });
});

app.notFound((c) => json(c, { success: false, error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
app.onError((err, c) => {
  console.error('[vesper-api]', err);
  return json(c, { success: false, error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } }, 500);
});

export default app;
