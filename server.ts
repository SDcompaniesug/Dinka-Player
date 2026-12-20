import crypto from 'node:crypto';
import http from 'node:http';
import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import nodemailer from 'nodemailer';
import path from 'node:path';
import {
  DEFAULT_UPDATE_MESSAGE,
  DEFAULT_UPDATE_TITLE,
  DuplicateSlugError,
  VesperBackendStore,
  sha256Hex,
  timingSafeEqualHex,
} from './server/db';
import {
  firebaseBackendUrl,
  getPublicFirebaseRtdbUrl,
  isFirebaseAdminConfigured,
  isFirebaseRtdbConfigured,
  pushSnapshotToFirebaseRtdb,
  sendFcmAnnouncement,
  sendFcmMessage,
  sendFcmUpdate,
} from './server/firebaseSync';
import type {PublicRuntimeSnapshot} from './server/types';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const store = new VesperBackendStore();
const sseClients = new Set<Response>();
const rateMap = new Map<string, {start: number; count: number}>();

interface AuthenticatedRequest extends Request {
  admin?: {
    sessionId: string;
    adminId: string;
    email: string;
    role: string;
  };
}

function clean(value: unknown, max = 12000): string {
  return String(value ?? '').trim().slice(0, max);
}

function asBool(value: unknown): boolean {
  return value === true || value === 'true';
}

function asInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function ipHash(req: Request): string {
  const forwarded = req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || req.ip || 'unknown';
  return sha256Hex(ip);
}

function isRateLimited(
  req: Request,
  bucket: string,
  max = 30,
  windowMs = 60_000,
): boolean {
  const key = `${bucket}:${ipHash(req)}`;
  const now = Date.now();
  const existing = rateMap.get(key);
  if (!existing || now - existing.start > windowMs) {
    rateMap.set(key, {start: now, count: 1});
    return false;
  }
  existing.count += 1;
  return existing.count > max;
}

function themeSlug(value: unknown): string {
  return clean(value, 120)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function safeHttpUrl(raw: unknown, allowEmpty = true, httpsOnly = false): string | null {
  if (typeof raw !== 'string') return allowEmpty ? '' : null;
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? '' : null;
  try {
    const u = new URL(trimmed);
    if (httpsOnly) {
      if (u.protocol !== 'https:' || !u.hostname) return null;
    } else if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname) {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

function safeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return fallback;
}

function signClientToken(payload: Record<string, unknown>, ttlMs: number): string {
  const body = Buffer.from(
    JSON.stringify({...payload, exp: Date.now() + ttlMs}),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function isGmailConfigured(): boolean {
  const user = (process.env.GMAIL_USER?.trim() || process.env.ADMIN_EMAIL?.trim() || '');
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();
  return Boolean(user && pass);
}

async function sendPasswordResetEmail(toGmail: string, pin: string): Promise<void> {
  const gmailUser = (process.env.GMAIL_USER?.trim() || process.env.ADMIN_EMAIL?.trim() || '');
  const gmailAppPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '').trim();
  const fromName = process.env.GMAIL_FROM_NAME?.trim() || 'Vesper Admin';
  if (!gmailUser || !gmailAppPass) {
    throw new Error('GMAIL_NOT_CONFIGURED');
  }
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailAppPass,
    },
  });
  await transporter.sendMail({
    from: `"${fromName}" <${gmailUser}>`,
    to: toGmail,
    subject: 'Your Vesper Admin 6-digit reset PIN',
    text: `Your Vesper Admin password reset PIN is: ${pin}\n\nThis 6-digit PIN expires in 10 minutes. If you did not request this reset, you can ignore this message.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#171717"><h2>Vesper Admin</h2><p>Use this 6-digit PIN to reset your administrator password:</p><div style="font-size:32px;letter-spacing:8px;font-weight:700;padding:18px;background:#f4f4f5;border-radius:12px;text-align:center">${pin}</div><p>This PIN expires in 10 minutes. If you did not request this reset, you can safely ignore this message.</p></div>`,
  });
}

async function broadcastPublicState(): Promise<{
  snapshot: PublicRuntimeSnapshot;
  firebaseSync: {synced: boolean; error?: string};
}> {
  const snapshot = await store.getPublicSnapshot();
  const firebaseSync = await pushSnapshotToFirebaseRtdb(snapshot);

  const payload = `event: sync\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
  return {snapshot, firebaseSync};
}

async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const header = req.header('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({
        success: false,
        error: {code: 'UNAUTHORIZED', message: 'Unauthorized'},
        message: 'Unauthorized',
      });
      return;
    }
    const session = await store.verifyAdminSession(token);
    if (!session) {
      res.status(401).json({
        success: false,
        error: {code: 'SESSION_EXPIRED', message: 'Session expired. Sign in again.'},
        message: 'Session expired. Sign in again.',
      });
      return;
    }
    req.admin = session;
    next();
  } catch (err) {
    next(err);
  }
}

function sendSuccess(res: Response, data: unknown, message = 'Operation completed successfully', status = 200) {
  res.status(status).json({
    success: true,
    data,
    message,
  });
}

function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}

async function start() {
  await store.init();
  await store.ensureConfiguredAdmin();
  await broadcastPublicState();

  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({limit: '128kb'}));

  // ---------------------------------------------------------------------------
  // HEALTH & STATUS
  // ---------------------------------------------------------------------------
  const handleHealth = async (_req: Request, res: Response) => {
    await store.ping();
    res.json({
      ok: true,
      success: true,
      service: 'vesper-api',
      storage: store.hasNeon() ? 'neon' : 'local-preview',
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
    });
  };
  app.get('/health', handleHealth);
  app.get('/api/health', handleHealth);

  app.get('/api/status', async (_req, res) => {
    const snap = await store.getPublicSnapshot();
    sendSuccess(
      res,
      {
        service: 'vesper-api',
        storage: store.hasNeon() ? 'neon' : 'local-preview',
        firebaseAdminConfigured: isFirebaseAdminConfigured(),
        firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
        revision: snap.revision,
        gmailConfigured: isGmailConfigured(),
        resendConfigured: isGmailConfigured(),
      },
      'Service is operational',
    );
  });

  // ---------------------------------------------------------------------------
  // PUBLIC APP ROUTES (Vesper Music Android App)
  // ---------------------------------------------------------------------------
  app.get('/api/app/config', async (_req, res) => {
    const snap = await store.getPublicSnapshot();
    sendSuccess(res, {
      revision: snap.revision,
      links: snap.links,
      updateEnabled: snap.updateConfig.updateEnabled,
      themesCount: snap.remoteThemes.length,
      announcementsCount: snap.announcements.length,
    });
  });

  app.get('/api/app/update', async (req, res) => {
    const snap = await store.getPublicSnapshot();
    const upd = snap.updateConfig;
    const rawVersionCode = req.query.versionCode;
    const versionCode = rawVersionCode !== undefined ? Number(rawVersionCode) : NaN;
    const hasDownload = Boolean(upd.apkDownloadUrl.trim());
    const effectiveMin = upd.forceUpdate
      ? Math.max(upd.minSupportedVersionCode, upd.latestVersionCode)
      : upd.minSupportedVersionCode;
    const isAvailable =
      upd.updateEnabled &&
      hasDownload &&
      (Number.isFinite(versionCode) ? versionCode < upd.latestVersionCode : true);
    const forceBlocked =
      upd.updateEnabled &&
      upd.forceUpdate &&
      hasDownload &&
      Number.isFinite(versionCode) &&
      versionCode < effectiveMin;

    sendSuccess(res, {
      versionName: upd.latestVersionName,
      versionCode: upd.latestVersionCode,
      minSupportedVersionCode: effectiveMin,
      apkUrl: upd.apkDownloadUrl,
      apkDownloadUrl: upd.apkDownloadUrl,
      apkSha256: upd.apkSha256,
      expectedSignerSha256: upd.expectedSignerSha256,
      changelog: upd.changelog,
      dialogTitle: upd.updateDialogTitle,
      updateDialogTitle: upd.updateDialogTitle,
      updateDialogMessage: upd.updateDialogMessage,
      forceUpdate: upd.forceUpdate,
      cancelUpdate: !upd.forceUpdate,
      isAvailable,
      updateAvailable: isAvailable,
      updateEnabled: upd.updateEnabled,
      blocked: forceBlocked,
      updatedAt: upd.updatedAt,
    });
  });

  app.get('/api/app/announcements', async (_req, res) => {
    const snap = await store.getPublicSnapshot();
    sendSuccess(res, {
      revision: snap.revision,
      announcements: snap.announcements,
    });
  });

  app.get('/api/app/themes', async (_req, res) => {
    const snap = await store.getPublicSnapshot();
    sendSuccess(res, {
      revision: snap.revision,
      themes: snap.remoteThemes,
    });
  });

  app.post('/api/app/devices/register', async (req, res) => {
    if (isRateLimited(req, 'device-register', 60)) {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests');
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const deviceId = clean(b.deviceId, 180);
    const fcmToken = clean(b.fcmToken, 512);
    const topic = clean(b.topic, 100) || 'vesper_all';
    if (!deviceId || !fcmToken) {
      sendError(res, 400, 'VALIDATION_ERROR', 'deviceId and fcmToken are required');
      return;
    }
    const record = await store.upsertDeviceToken({deviceId, fcmToken, topic});
    sendSuccess(res, {id: record.id, topic: record.topic, active: record.isActive}, 'Device registered', 201);
  });

  app.put('/api/app/devices/token', async (req, res) => {
    if (isRateLimited(req, 'device-token', 60)) {
      sendError(res, 429, 'RATE_LIMITED', 'Too many requests');
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const deviceId = clean(b.deviceId, 180);
    const fcmToken = clean(b.fcmToken, 512);
    const topic = clean(b.topic, 100) || 'vesper_all';
    if (!deviceId || !fcmToken) {
      sendError(res, 400, 'VALIDATION_ERROR', 'deviceId and fcmToken are required');
      return;
    }
    const record = await store.upsertDeviceToken({deviceId, fcmToken, topic});
    sendSuccess(res, {id: record.id, topic: record.topic, active: record.isActive}, 'Token refreshed');
  });

  app.delete('/api/app/devices/token', async (req, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const deviceId = clean(b.deviceId || req.query.deviceId, 180);
    const fcmToken = clean(b.fcmToken || req.query.fcmToken, 512);
    if (!deviceId && !fcmToken) {
      sendError(res, 400, 'VALIDATION_ERROR', 'deviceId or fcmToken is required');
      return;
    }
    await store.removeDeviceToken(deviceId || undefined, fcmToken || undefined);
    sendSuccess(res, {removed: true}, 'Token removed');
  });

  // ---------------------------------------------------------------------------
  // LEGACY + REALTIME STREAM / CLIENT BOOTSTRAP ROUTES (/api/v1/client/*)
  // ---------------------------------------------------------------------------
  app.post('/api/v1/client/bootstrap', async (req, res) => {
    try {
      if (isRateLimited(req, 'bootstrap', 90)) {
        res.status(429).json({error: 'Too many requests'});
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const deviceId = clean(b.deviceId, 180);
      if (!deviceId) {
        res.status(400).json({error: 'deviceId is required'});
        return;
      }
      const versionCode = asInt(b.versionCode);
      const versionName = clean(b.versionName, 64);
      const androidSdk = asInt(b.androidSdk);

      const snapshot = await store.getPublicSnapshot();
      const upd = snapshot.updateConfig;
      const hasDownload = Boolean(upd.apkDownloadUrl.trim());
      const effectiveMin = upd.forceUpdate
        ? Math.max(upd.minSupportedVersionCode, upd.latestVersionCode)
        : upd.minSupportedVersionCode;
      const updateAvailable = Boolean(
        upd.updateEnabled && hasDownload && versionCode < upd.latestVersionCode,
      );
      const blocked = Boolean(
        upd.updateEnabled &&
          upd.forceUpdate &&
          hasDownload &&
          versionCode < effectiveMin,
      );

      const sessionGrant = signClientToken(
        {role: 'client', deviceId, versionCode},
        1000 * 60 * 60 * 6,
      );

      await store.recordDeviceSession({
        deviceId,
        versionName,
        versionCode,
        androidSdk,
        allowed: !blocked,
        blockedReason: blocked ? 'minimum supported version required' : '',
        grant: sessionGrant,
      });

      res.status(blocked ? 426 : 200).json({
        allowed: !blocked,
        blocked,
        updateAvailable,
        sessionGrant: blocked ? '' : sessionGrant,
        revision: snapshot.revision,
        rtdbUrl: getPublicFirebaseRtdbUrl(),
        updateConfig: upd,
        remoteThemes: snapshot.remoteThemes,
        announcements: snapshot.announcements,
        links: snapshot.links,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Bootstrap check failed',
      });
    }
  });

  app.get('/api/v1/client/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const initial = await store.getPublicSnapshot();
    res.write(`event: sync\ndata: ${JSON.stringify(initial)}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/v1/client/crashes', async (req, res) => {
    try {
      if (isRateLimited(req, 'crash', 12)) {
        res.status(429).json({error: 'Rate limit exceeded'});
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const stackTrace = clean(b.stackTrace, 12000);
      if (!stackTrace) {
        res.status(400).json({error: 'stackTrace is required'});
        return;
      }
      const item = await store.addCrashReport({
        appVersion: clean(b.appVersion, 64) || 'unknown',
        versionCode: Math.max(0, asInt(b.versionCode)),
        deviceModel: clean(b.deviceModel, 160) || 'Android',
        androidVersion: clean(b.androidVersion, 64) || '?',
        sdkInt: Math.max(0, asInt(b.sdkInt)),
        stackTrace,
      });
      res.status(201).json({ok: true, id: item.id});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Crash upload failed',
      });
    }
  });

  app.post('/api/v1/client/feedback', async (req, res) => {
    try {
      if (isRateLimited(req, 'feedback', 8)) {
        res.status(429).json({error: 'Rate limit exceeded'});
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const message = clean(b.message, 10000);
      if (message.length < 3) {
        res.status(400).json({error: 'Message must be at least 3 characters'});
        return;
      }
      const catRaw = clean(b.category, 32);
      const category =
        catRaw === 'bug' || catRaw === 'feature' ? catRaw : 'general';
      const item = await store.addFeedback({
        senderName: clean(b.senderName, 120) || 'Vesper Listener',
        contact: clean(b.contact, 240),
        category,
        message,
        appVersion: clean(b.appVersion, 64) || '2.0.0',
        deviceModel: clean(b.deviceModel, 160) || 'Android',
      });
      res.status(201).json({ok: true, id: item.id});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Feedback submit failed',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN AUTHENTICATION ROUTES (Email + Password + 6-digit PIN reset)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/auth/status', async (_req, res) => {
    await store.ensureConfiguredAdmin();
    const count = await store.getAdminCount();
    res.json({
      mode: count > 0 ? 'claimed' : 'unclaimed',
      configured:
        count > 0 || Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_INITIAL_PASSWORD),
      storage: store.hasNeon() ? 'neon' : 'local-preview',
      firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
      rtdbUrl: getPublicFirebaseRtdbUrl(),
      gmailConfigured: isGmailConfigured(),
      resendConfigured: isGmailConfigured(),
    });
  });

  app.post('/api/v1/admin/auth/bootstrap', async (req, res) => {
    try {
      if (isRateLimited(req, 'admin-bootstrap', 5, 300_000)) {
        res.status(429).json({error: 'Try again later'});
        return;
      }
      const b = (req.body || {}) as Record<string, unknown>;
      const pass = clean(b.passcode || b.password, 256);
      const email = clean(b.email, 254).toLowerCase() ||
        clean(process.env.ADMIN_EMAIL, 254).toLowerCase() ||
        'owner';
      const expected = clean(process.env.ADMIN_BOOTSTRAP_CODE, 256);
      if (!expected || !timingSafeEqualHex(pass, expected)) {
        res.status(403).json({error: 'Invalid initial setup code'});
        return;
      }
      const created = await store.bootstrapInitialAdmin(email, pass);
      if (!created) {
        res.status(409).json({error: 'Admin has already been claimed'});
        return;
      }
      const sessionToken = await store.createAdminSession(
        created.id,
        ipHash(req),
        clean(req.header('user-agent'), 512),
      );
      await store.addAuditLog('admin.claimed', 'Initial owner account created', {
        adminId: created.id,
        resourceType: 'admin_user',
        resourceId: created.id,
        ipHash: ipHash(req),
      });
      res.status(201).json({token: sessionToken, email: created.username, role: created.role});
    } catch (err) {
      res.status(500).json({error: err instanceof Error ? err.message : 'Bootstrap failed'});
    }
  });

  const handleLogin = async (req: Request, res: Response, wrapEnvelope: boolean) => {
    if (isRateLimited(req, 'admin-login', 8, 300_000)) {
      if (wrapEnvelope) sendError(res, 429, 'RATE_LIMITED', 'Too many login attempts');
      else res.status(429).json({error: 'Too many login attempts'});
      return;
    }
    await store.ensureConfiguredAdmin();
    const b = (req.body || {}) as Record<string, unknown>;
    const email = clean(b.email || b.username, 254).toLowerCase();
    const password = String(b.password || '');
    if (!email || !password) {
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', 'Email and password are required');
      else res.status(400).json({error: 'Email and password are required'});
      return;
    }
    const admin = await store.authenticateAdmin(email, password);
    if (!admin) {
      if (wrapEnvelope) sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      else res.status(401).json({error: 'Invalid email or password'});
      return;
    }
    const sessionToken = await store.createAdminSession(
      admin.id,
      ipHash(req),
      clean(req.header('user-agent'), 512),
    );
    await store.addAuditLog('admin.login', `Signed in (${admin.username})`, {
      adminId: admin.id,
      resourceType: 'admin_session',
      ipHash: ipHash(req),
    });
    const payload = {token: sessionToken, email: admin.username, role: admin.role};
    if (wrapEnvelope) sendSuccess(res, payload, 'Signed in');
    else res.json(payload);
  };
  app.post('/api/v1/admin/auth/login', (req, res) => handleLogin(req, res, false));
  app.post('/api/admin/login', (req, res) => handleLogin(req, res, true));

  const handleLogout = async (req: AuthenticatedRequest, res: Response, wrapEnvelope: boolean) => {
    if (req.admin) {
      await store.revokeAdminSession(req.admin.sessionId);
    }
    if (wrapEnvelope) sendSuccess(res, {ok: true}, 'Signed out');
    else res.json({ok: true});
  };
  app.post('/api/v1/admin/auth/logout', requireAdminAuth, (req, res) =>
    handleLogout(req as AuthenticatedRequest, res, false),
  );
  app.post('/api/admin/logout', requireAdminAuth, (req, res) =>
    handleLogout(req as AuthenticatedRequest, res, true),
  );

  const handleMe = (req: AuthenticatedRequest, res: Response, wrapEnvelope: boolean) => {
    const data = {
      id: req.admin!.adminId,
      email: req.admin!.email,
      role: req.admin!.role,
    };
    if (wrapEnvelope) sendSuccess(res, data);
    else res.json(data);
  };
  app.get('/api/admin/me', requireAdminAuth, (req, res) =>
    handleMe(req as AuthenticatedRequest, res, true),
  );
  app.get('/api/v1/admin/auth/me', requireAdminAuth, (req, res) =>
    handleMe(req as AuthenticatedRequest, res, false),
  );

  const handleResetRequest = async (req: Request, res: Response, wrapEnvelope: boolean) => {
    if (isRateLimited(req, 'admin-password-reset', 4, 900_000)) {
      const msg = 'Please wait before requesting another reset PIN';
      if (wrapEnvelope) sendError(res, 429, 'RATE_LIMITED', msg);
      else res.status(429).json({error: msg});
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const email = clean(b.email, 254).toLowerCase();
    if (!email.includes('@')) {
      const msg = 'Enter a valid Gmail address';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    if (!isGmailConfigured()) {
      const msg =
        'Gmail SMTP is not configured on the server. Set GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password).';
      if (wrapEnvelope) sendError(res, 503, 'GMAIL_NOT_CONFIGURED', msg);
      else res.status(503).json({error: msg});
      return;
    }
    await store.ensureConfiguredAdmin();
    const admin = await store.findActiveAdminByEmail(email);
    if (!admin) {
      // Do not disclose whether arbitrary Gmail belongs to an administrator
      if (wrapEnvelope) sendSuccess(res, {ok: true}, 'If this Gmail is registered, a 6-digit PIN has been sent.');
      else res.json({ok: true});
      return;
    }
    const pin = String(crypto.randomInt(100_000, 1_000_000));
    await store.createPasswordResetPin(admin.id, pin);
    try {
      await sendPasswordResetEmail(admin.email, pin);
    } catch (err) {
      await store.deletePasswordResetsForAdmin(admin.id);
      const errMsg = err instanceof Error ? err.message : 'SMTP error';
      console.error('[vesper-gmail-reset]', errMsg);
      const msg =
        errMsg === 'GMAIL_NOT_CONFIGURED'
          ? 'Gmail SMTP is not configured on the server. Set GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password).'
          : 'Unable to send 6-digit PIN via Gmail. Verify GMAIL_USER and GMAIL_APP_PASSWORD on the server.';
      if (wrapEnvelope) sendError(res, 503, 'GMAIL_UNAVAILABLE', msg);
      else res.status(503).json({error: msg});
      return;
    }
    if (wrapEnvelope) sendSuccess(res, {ok: true}, 'If this Gmail is registered, a 6-digit PIN has been sent.');
    else res.json({ok: true});
  };
  app.post('/api/v1/admin/auth/password-reset/request', (req, res) =>
    handleResetRequest(req, res, false),
  );
  app.post('/api/admin/forgot-password', (req, res) =>
    handleResetRequest(req, res, true),
  );

  const handleVerifyPin = async (req: Request, res: Response, wrapEnvelope: boolean) => {
    if (isRateLimited(req, 'admin-verify-pin', 8, 900_000)) {
      const msg = 'Too many verification attempts';
      if (wrapEnvelope) sendError(res, 429, 'RATE_LIMITED', msg);
      else res.status(429).json({error: msg});
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const email = clean(b.email, 254).toLowerCase();
    const pin = clean(b.pin, 6);
    if (!email.includes('@') || !/^\d{6}$/.test(pin)) {
      const msg = 'Enter your email and six-digit PIN';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const result = await store.verifyPasswordResetPin(email, pin);
    if (!result.valid) {
      const msg = result.error || 'Invalid or expired reset PIN';
      if (wrapEnvelope) sendError(res, 400, 'INVALID_PIN', msg);
      else res.status(400).json({error: msg});
      return;
    }
    if (wrapEnvelope) sendSuccess(res, {ok: true, verified: true}, 'PIN verified');
    else res.json({ok: true, verified: true});
  };
  app.post('/api/v1/admin/auth/password-reset/verify', (req, res) =>
    handleVerifyPin(req, res, false),
  );
  app.post('/api/admin/verify-pin', (req, res) =>
    handleVerifyPin(req, res, true),
  );

  const handleResetConfirm = async (req: Request, res: Response, wrapEnvelope: boolean) => {
    if (isRateLimited(req, 'admin-password-reset-confirm', 8, 900_000)) {
      const msg = 'Too many reset attempts';
      if (wrapEnvelope) sendError(res, 429, 'RATE_LIMITED', msg);
      else res.status(429).json({error: msg});
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    const email = clean(b.email, 254).toLowerCase();
    const pin = clean(b.pin, 6);
    const password = String(b.newPassword || b.password || '');
    if (!email.includes('@') || !/^\d{6}$/.test(pin) || password.length < 8 || password.length > 256) {
      const msg = 'Enter a valid six-digit PIN and a password of at least 8 characters';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const outcome = await store.confirmPasswordReset(email, pin, password);
    if (!outcome.ok) {
      const msg = outcome.error || 'Invalid or expired reset PIN';
      if (wrapEnvelope) sendError(res, 400, 'INVALID_PIN', msg);
      else res.status(400).json({error: msg});
      return;
    }
    await store.addAuditLog('admin.password_reset', 'Admin password reset via 6-digit PIN', {
      adminId: outcome.adminId || null,
      resourceType: 'admin_user',
      resourceId: outcome.adminId || '',
      ipHash: ipHash(req),
    });
    if (wrapEnvelope) sendSuccess(res, {ok: true}, 'Password reset successfully');
    else res.json({ok: true});
  };
  app.post('/api/v1/admin/auth/password-reset/confirm', (req, res) =>
    handleResetConfirm(req, res, false),
  );
  app.post('/api/admin/reset-password', (req, res) =>
    handleResetConfirm(req, res, true),
  );

  // ---------------------------------------------------------------------------
  // PROTECTED ADMIN CONFIGURATION & OVERVIEW
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/overview', requireAdminAuth, async (_req, res) => {
    try {
      const overview = await store.getAdminOverview();
      res.json({
        ...overview,
        storage: store.hasNeon() ? 'neon' : 'local-preview',
        firebaseAdminConfigured: isFirebaseAdminConfigured(),
        firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
        rtdbUrl: getPublicFirebaseRtdbUrl(),
        gmailConfigured: isGmailConfigured(),
        resendConfigured: isGmailConfigured(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load overview',
      });
    }
  });

  app.get('/api/admin/config', requireAdminAuth, async (_req, res) => {
    let backendBaseUrl = '';
    let firebaseError = '';
    try {
      backendBaseUrl = await firebaseBackendUrl();
    } catch (err) {
      firebaseError = err instanceof Error ? err.message : 'Unable to read Firebase RTDB';
    }
    sendSuccess(res, {
      backendBaseUrl,
      firebaseDatabaseUrl: getPublicFirebaseRtdbUrl(),
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
      firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
      firebaseError: firebaseError || undefined,
      storage: store.hasNeon() ? 'neon' : 'local-preview',
    });
  });

  const handleGetBackendUrl = async (_req: Request, res: Response, wrapEnvelope: boolean) => {
    try {
      const value = await firebaseBackendUrl();
      if (wrapEnvelope) sendSuccess(res, {backendBaseUrl: value});
      else res.json({backendBaseUrl: value});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to read Firebase configuration';
      if (wrapEnvelope) sendError(res, 502, 'FIREBASE_ERROR', msg);
      else res.status(502).json({error: msg});
    }
  };
  app.get('/api/v1/admin/config/backend-url', requireAdminAuth, (req, res) =>
    handleGetBackendUrl(req, res, false),
  );
  app.get('/api/admin/config/backend-url', requireAdminAuth, (req, res) =>
    handleGetBackendUrl(req, res, true),
  );

  const handlePutBackendUrl = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const normalized = safeHttpUrl(b.backendBaseUrl, false, true)?.replace(/\/+$/, '');
    if (!normalized) {
      const msg = 'Backend URL must use HTTPS';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    try {
      await firebaseBackendUrl(normalized);
      await store.addAuditLog('config.backend_url.updated', `App backend URL updated to ${normalized}`, {
        adminId: req.admin!.adminId,
        resourceType: 'firebase_config',
        resourceId: 'app_config/backend_base_url',
        ipHash: ipHash(req),
      });
      if (wrapEnvelope) sendSuccess(res, {ok: true, backendBaseUrl: normalized}, 'Backend URL updated');
      else res.json({ok: true, backendBaseUrl: normalized});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update Firebase configuration';
      if (wrapEnvelope) sendError(res, 502, 'FIREBASE_ERROR', msg);
      else res.status(502).json({error: msg});
    }
  };
  app.put('/api/v1/admin/config/backend-url', requireAdminAuth, (req, res) =>
    handlePutBackendUrl(req as AuthenticatedRequest, res, false),
  );
  app.put('/api/admin/config/backend-url', requireAdminAuth, (req, res) =>
    handlePutBackendUrl(req as AuthenticatedRequest, res, true),
  );

  // ---------------------------------------------------------------------------
  // UPDATES MANAGEMENT
  // ---------------------------------------------------------------------------
  const handleSaveUpdateConfig = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const updateEnabled = asBool(b.updateEnabled ?? b.isAvailable ?? b.isPublished);
    const forceUpdate = asBool(b.forceUpdate);
    const cancelUpdate = b.cancelUpdate !== undefined ? asBool(b.cancelUpdate) : !forceUpdate;
    const effectiveForce = b.forceUpdate !== undefined ? forceUpdate : !cancelUpdate;
    const latestVersionCode = Math.max(1, asInt(b.latestVersionCode ?? b.versionCode, 2));
    const latestVersionName = clean(b.latestVersionName ?? b.versionName, 64) || '2.1.0';
    const minSupportedVersionCode = Math.max(
      1,
      asInt(b.minSupportedVersionCode, effectiveForce ? latestVersionCode : 1),
    );
    const rawApkUrl = clean(b.apkDownloadUrl ?? b.apkUrl, 2048);
    const apkDownloadUrl = safeHttpUrl(rawApkUrl, true, true);
    const apkSha256 = clean(b.apkSha256, 64);
    const normalizeSha256 = (val: unknown) =>
      String(val ?? '')
        .trim()
        .replace(/^sha256:/i, '')
        .replace(/[:\s]/g, '')
        .toLowerCase();
    const currentSnap = await store.getPublicSnapshot();
    const expectedSignerSha256 =
      b.expectedSignerSha256 !== undefined
        ? normalizeSha256(b.expectedSignerSha256)
        : currentSnap.updateConfig.expectedSignerSha256;
    const changelog = clean(b.changelog, 5000);
    const updateDialogTitle =
      clean(b.updateDialogTitle ?? b.dialogTitle, 180) || DEFAULT_UPDATE_TITLE;
    const updateDialogMessage =
      clean(b.updateDialogMessage ?? b.dialogMessage, 500) || DEFAULT_UPDATE_MESSAGE;

    const fail = (status: number, code: string, msg: string) => {
      if (wrapEnvelope) sendError(res, status, code, msg);
      else res.status(status).json({error: msg});
    };

    if (apkSha256 && !/^[a-f0-9]{64}$/i.test(apkSha256)) {
      fail(400, 'VALIDATION_ERROR', 'APK SHA-256 must be 64 hexadecimal characters');
      return;
    }
    if (expectedSignerSha256 && !/^[a-f0-9]{64}$/i.test(expectedSignerSha256)) {
      fail(400, 'VALIDATION_ERROR', 'App signature SHA-256 must be 64 hexadecimal characters');
      return;
    }
    if (apkDownloadUrl === null) {
      fail(400, 'VALIDATION_ERROR', 'Enter a valid HTTPS APK download URL');
      return;
    }
    if (updateEnabled && !apkDownloadUrl) {
      fail(400, 'VALIDATION_ERROR', 'Add an HTTPS APK download URL before publishing an update');
      return;
    }
    if (effectiveForce && !updateEnabled) {
      fail(400, 'VALIDATION_ERROR', 'Enable the update prompt before enabling Force Update');
      return;
    }
    if (minSupportedVersionCode > latestVersionCode) {
      fail(400, 'VALIDATION_ERROR', 'Minimum supported build cannot be higher than the latest build');
      return;
    }

    const {updateConfig, revision} = await store.saveUpdateConfig({
      updateEnabled,
      forceUpdate: effectiveForce,
      latestVersionCode,
      latestVersionName,
      minSupportedVersionCode,
      apkDownloadUrl,
      apkSha256,
      expectedSignerSha256,
      changelog,
      updateDialogTitle,
      updateDialogMessage,
      updatedBy: req.admin!.adminId,
    });

    if (updateEnabled && apkDownloadUrl) {
      const existing = (await store.listAllAnnouncements()).find(
        (a) =>
          a.type === 'update' &&
          a.active &&
          a.ctaUrl === apkDownloadUrl &&
          a.message === updateDialogMessage,
      );
      if (!existing) {
        await store.upsertAnnouncement({
          title: 'New Update',
          message: updateDialogMessage,
          severity: 'release',
          type: 'update',
          ctaLabel: 'Download',
          ctaUrl: apkDownloadUrl,
          dismissible: !effectiveForce,
          active: true,
        });
      }
    }

    await store.addAuditLog(
      effectiveForce && updateEnabled ? 'FORCE_UPDATE_PUSHED' : 'update.config.saved',
      `Update policy changed to ${latestVersionName} (${latestVersionCode}), force=${effectiveForce}, enabled=${updateEnabled}`,
      {
        adminId: req.admin!.adminId,
        resourceType: 'update_config',
        resourceId: '1',
        ipHash: ipHash(req),
      },
    );

    const sync = await broadcastPublicState();
    let push: {sent: boolean; messageName?: string; error?: string; reason?: string} = {
      sent: false,
      reason: updateEnabled ? 'Update push not attempted' : 'Update campaign is disabled',
    };
    if (updateEnabled) {
      push = await sendFcmUpdate(updateConfig);
    }

    const body = {
      ok: true,
      revision,
      updateConfig,
      firebaseSync: sync.firebaseSync,
      push,
    };
    if (wrapEnvelope) sendSuccess(res, body, 'Update settings saved');
    else res.json(body);
  };

  app.get('/api/admin/updates', requireAdminAuth, async (_req, res) => {
    const snap = await store.getPublicSnapshot();
    sendSuccess(res, {updates: [snap.updateConfig]});
  });
  app.post('/api/admin/updates', requireAdminAuth, (req, res) =>
    handleSaveUpdateConfig(req as AuthenticatedRequest, res, true),
  );
  app.put('/api/admin/updates/:id', requireAdminAuth, (req, res) =>
    handleSaveUpdateConfig(req as AuthenticatedRequest, res, true),
  );
  app.put('/api/v1/admin/update-config', requireAdminAuth, (req, res) =>
    handleSaveUpdateConfig(req as AuthenticatedRequest, res, false),
  );

  app.delete('/api/admin/updates/:id', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const {updateConfig, revision} = await store.cancelUpdate();
    await store.addAuditLog('update.deleted', `Update campaign ${req.params.id} disabled`, {
      adminId: req.admin!.adminId,
      resourceType: 'update_config',
      resourceId: String(req.params.id),
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    sendSuccess(res, {updateConfig, revision, firebaseSync: sync.firebaseSync}, 'Update disabled');
  });

  app.post('/api/admin/updates/:id/publish', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const cur = (await store.getPublicSnapshot()).updateConfig;
    if (!cur.apkDownloadUrl) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Set an HTTPS APK download URL before publishing');
      return;
    }
    const {updateConfig, revision} = await store.publishUpdate();
    const existing = (await store.listAllAnnouncements()).find(
      (a) =>
        a.type === 'update' &&
        a.active &&
        a.ctaUrl === updateConfig.apkDownloadUrl &&
        a.message === updateConfig.updateDialogMessage,
    );
    if (!existing) {
      await store.upsertAnnouncement({
        title: 'New Update',
        message: updateConfig.updateDialogMessage || DEFAULT_UPDATE_MESSAGE,
        severity: 'release',
        type: 'update',
        ctaLabel: 'Download',
        ctaUrl: updateConfig.apkDownloadUrl,
        dismissible: !updateConfig.forceUpdate,
        active: true,
      });
    }
    await store.addAuditLog('update.published', `Published update v${updateConfig.latestVersionName}`, {
      adminId: req.admin!.adminId,
      resourceType: 'update_config',
      resourceId: String(req.params.id),
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    const push = await sendFcmUpdate(updateConfig);
    sendSuccess(res, {updateConfig, revision, firebaseSync: sync.firebaseSync, push}, 'Update published');
  });

  app.post('/api/v1/admin/update-config/cancel', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const {updateConfig, revision} = await store.cancelUpdate();
    await store.addAuditLog('update.cancelled', 'Active/forced app update cancelled by admin', {
      adminId: req.admin!.adminId,
      resourceType: 'update_config',
      resourceId: '1',
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    res.json({ok: true, revision, updateConfig, firebaseSync: sync.firebaseSync});
  });

  // ---------------------------------------------------------------------------
  // REMOTE THEMES MANAGEMENT
  // ---------------------------------------------------------------------------
  app.get('/api/admin/themes', requireAdminAuth, async (_req, res) => {
    const themes = await store.listAllThemes();
    sendSuccess(res, {themes});
  });

  const handleUpsertTheme = async (
    req: AuthenticatedRequest,
    res: Response,
    id: string | undefined,
    wrapEnvelope: boolean,
  ) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const name = clean(b.name, 120);
    const slug = themeSlug(b.slug) || themeSlug(name);
    if (!name || !slug) {
      const msg = 'A valid theme name is required';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    try {
      const previous = id ? await store.getRemoteThemeById(id) : null;
      const {theme, revision} = await store.upsertRemoteTheme({
        id,
        slug,
        name,
        subtitle: clean(b.subtitle ?? b.description, 240) || 'Vesper Studio theme',
        bgTop: safeHexColor(b.bgTop, '#121829'),
        bgMid: safeHexColor(b.bgMid, '#090C14'),
        bgBottom: safeHexColor(b.bgBottom, '#05060A'),
        cardSurface: safeHexColor(b.cardSurface, '#192033'),
        solidSurface: safeHexColor(b.solidSurface, '#161C2C'),
        accent: safeHexColor(b.accent, '#E5A478'),
        accentSecondary: safeHexColor(b.accentSecondary, '#60A5FA'),
        isFullSolid: asBool(b.isFullSolid),
        isGlass: asBool(b.isGlass),
        showTopSheen: b.showTopSheen !== undefined ? b.showTopSheen !== false && b.showTopSheen !== 'false' : !asBool(b.isFullSolid),
        isDynamic: asBool(b.isDynamic),
        enabled: b.enabled !== undefined ? b.enabled !== false : b.isPublished !== false,
        sortOrder: asInt(b.sortOrder),
      });

      const becameNewlyPublished =
        theme.enabled && (!previous || (!previous.enabled && theme.enabled));
      let push: {sent: boolean; messageName?: string; error?: string; reason?: string} = {
        sent: false,
        reason: becameNewlyPublished ? 'Push not attempted' : 'No new publish event',
      };
      if (becameNewlyPublished) {
        const themeTitle = `New Theme: ${theme.name}`;
        const themeMessage = theme.subtitle || 'Try this new look in Settings → Theme & Appearance';
        const existingNotice = (await store.listAllAnnouncements()).find(
          (a) =>
            a.active &&
            (a.type === 'theme' || a.title.toLowerCase().startsWith('new theme:')) &&
            a.title.toLowerCase() === themeTitle.toLowerCase(),
        );
        const notice = await store.upsertAnnouncement({
          id: existingNotice?.id,
          title: themeTitle,
          message: themeMessage,
          severity: 'info',
          type: 'theme',
          ctaLabel: 'Try',
          ctaUrl: '',
          dismissible: true,
          active: true,
        });
        push = await sendFcmMessage({
          topic: 'vesper_all',
          data: {
            type: 'theme',
            announcementId: notice.id,
            title: themeTitle,
            message: themeMessage,
            severity: 'info',
            ctaLabel: 'Try',
          },
        });
      }

      await store.addAuditLog(
        id ? 'theme.updated' : 'theme.created',
        `${id ? 'Updated' : 'Created'} theme "${theme.name}" (published=${theme.enabled})`,
        {
          adminId: req.admin!.adminId,
          resourceType: 'remote_theme',
          resourceId: theme.id,
          ipHash: ipHash(req),
        },
      );
      const sync = await broadcastPublicState();
      const body = {
        ok: true,
        id: theme.id,
        revision,
        published: theme.enabled,
        theme,
        push,
        firebaseSync: sync.firebaseSync,
      };
      if (wrapEnvelope) sendSuccess(res, body, id ? 'Theme updated' : 'Theme created', id ? 200 : 201);
      else res.status(id ? 200 : 201).json(body);
    } catch (err) {
      if (err instanceof DuplicateSlugError) {
        if (wrapEnvelope) sendError(res, 409, 'DUPLICATE_SLUG', err.message);
        else res.status(409).json({error: err.message});
        return;
      }
      throw err;
    }
  };
  app.post('/api/v1/admin/themes', requireAdminAuth, (req, res) =>
    handleUpsertTheme(req as AuthenticatedRequest, res, undefined, false),
  );
  app.post('/api/admin/themes', requireAdminAuth, (req, res) =>
    handleUpsertTheme(req as AuthenticatedRequest, res, undefined, true),
  );
  app.put('/api/v1/admin/themes/:id', requireAdminAuth, (req, res) =>
    handleUpsertTheme(req as AuthenticatedRequest, res, clean(req.params.id, 80), false),
  );
  app.put('/api/admin/themes/:id', requireAdminAuth, (req, res) =>
    handleUpsertTheme(req as AuthenticatedRequest, res, clean(req.params.id, 80), true),
  );

  const handleToggleTheme = async (
    req: AuthenticatedRequest,
    res: Response,
    enabled: boolean,
  ) => {
    const id = clean(req.params.id, 80);
    const previous = await store.getRemoteThemeById(id);
    const out = await store.setThemePublished(id, enabled);
    if (!out) {
      sendError(res, 404, 'NOT_FOUND', 'Theme not found');
      return;
    }
    let push: {sent: boolean; messageName?: string; error?: string; reason?: string} = {
      sent: false,
      reason: enabled ? 'Already published' : 'Theme unpublished',
    };
    if (enabled && (!previous || !previous.enabled)) {
      const themeTitle = `New Theme: ${out.theme.name}`;
      const themeMessage = out.theme.subtitle || 'Try this new look in Settings → Theme & Appearance';
      const existingNotice = (await store.listAllAnnouncements()).find(
        (a) =>
          a.active &&
          (a.type === 'theme' || a.title.toLowerCase().startsWith('new theme:')) &&
          a.title.toLowerCase() === themeTitle.toLowerCase(),
      );
      const notice = await store.upsertAnnouncement({
        id: existingNotice?.id,
        title: themeTitle,
        message: themeMessage,
        severity: 'info',
        type: 'theme',
        ctaLabel: 'Try',
        ctaUrl: '',
        dismissible: true,
        active: true,
      });
      push = await sendFcmMessage({
        topic: 'vesper_all',
        data: {
          type: 'theme',
          announcementId: notice.id,
          title: themeTitle,
          message: themeMessage,
          severity: 'info',
          ctaLabel: 'Try',
        },
      });
    }
    await store.addAuditLog(
      enabled ? 'theme.published' : 'theme.unpublished',
      `${enabled ? 'Published' : 'Unpublished'} theme "${out.theme.name}"`,
      {
        adminId: req.admin!.adminId,
        resourceType: 'remote_theme',
        resourceId: id,
        ipHash: ipHash(req),
      },
    );
    const sync = await broadcastPublicState();
    sendSuccess(
      res,
      {theme: out.theme, revision: out.revision, published: enabled, push, firebaseSync: sync.firebaseSync},
      enabled ? 'Theme published' : 'Theme unpublished',
    );
  };
  app.post('/api/admin/themes/:id/publish', requireAdminAuth, (req, res) =>
    handleToggleTheme(req as AuthenticatedRequest, res, true),
  );
  app.post('/api/admin/themes/:id/unpublish', requireAdminAuth, (req, res) =>
    handleToggleTheme(req as AuthenticatedRequest, res, false),
  );

  const handleDeleteTheme = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const id = clean(req.params.id, 80);
    const ok = await store.deleteRemoteTheme(id);
    if (!ok) {
      if (wrapEnvelope) sendError(res, 404, 'NOT_FOUND', 'Theme not found');
      else res.status(404).json({error: 'Theme not found'});
      return;
    }
    await store.addAuditLog('theme.deleted', `Deleted theme ${id}`, {
      adminId: req.admin!.adminId,
      resourceType: 'remote_theme',
      resourceId: id,
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    if (wrapEnvelope) sendSuccess(res, {deleted: true, firebaseSync: sync.firebaseSync}, 'Theme deleted');
    else res.json({ok: true, deleted: true, firebaseSync: sync.firebaseSync});
  };
  app.delete('/api/v1/admin/themes/:id', requireAdminAuth, (req, res) =>
    handleDeleteTheme(req as AuthenticatedRequest, res, false),
  );
  app.delete('/api/admin/themes/:id', requireAdminAuth, (req, res) =>
    handleDeleteTheme(req as AuthenticatedRequest, res, true),
  );

  // ---------------------------------------------------------------------------
  // ANNOUNCEMENTS & FCM PUSH NOTIFICATIONS
  // ---------------------------------------------------------------------------
  app.get('/api/admin/announcements', requireAdminAuth, async (_req, res) => {
    const announcements = await store.listAllAnnouncements();
    sendSuccess(res, {announcements});
  });

  const handleCreateAnnouncement = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = clean(b.title, 180);
    const message = clean(b.message, 12000);
    if (!title || !message) {
      const msg = 'Title and message are required';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const ctaUrl = safeHttpUrl(b.ctaUrl, true, false);
    if (ctaUrl === null) {
      const msg = 'Action URL must use http:// or https://';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const sev = clean(b.severity, 16);
    const rawType = clean(b.type ?? b.notificationType, 24);
    const type =
      rawType === 'update' || rawType === 'theme' ? rawType : 'announcement';
    const active = b.active !== undefined ? b.active !== false : b.isPublished !== false;
    const item = await store.upsertAnnouncement({
      title,
      message,
      severity: sev === 'warning' || sev === 'release' ? sev : 'info',
      type,
      ctaLabel: clean(b.ctaLabel, 80),
      ctaUrl,
      dismissible: b.dismissible !== false,
      active,
    });
    await store.addAuditLog('announcement.created', `Created announcement "${item.title}"`, {
      adminId: req.admin!.adminId,
      resourceType: 'announcement',
      resourceId: item.id,
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    let push: {sent: boolean; messageName?: string; error?: string; reason?: string} = {
      sent: false,
      reason: 'Announcement is inactive',
    };
    if (active) {
      push = await sendFcmAnnouncement(item);
    }
    const payload = {id: item.id, announcement: item, push, firebaseSync: sync.firebaseSync};
    if (wrapEnvelope) sendSuccess(res, payload, 'Announcement created', 201);
    else res.status(201).json(payload);
  };
  app.post('/api/v1/admin/announcements', requireAdminAuth, (req, res) =>
    handleCreateAnnouncement(req as AuthenticatedRequest, res, false),
  );
  app.post('/api/admin/announcements', requireAdminAuth, (req, res) =>
    handleCreateAnnouncement(req as AuthenticatedRequest, res, true),
  );

  const handleUpdateAnnouncement = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const id = clean(req.params.id, 80);
    const b = (req.body || {}) as Record<string, unknown>;
    const title = clean(b.title, 180);
    const message = clean(b.message, 12000);
    if (!id || !title || !message) {
      const msg = 'Id, title, and message are required';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const ctaUrl = safeHttpUrl(b.ctaUrl, true, false);
    if (ctaUrl === null) {
      const msg = 'Action URL must use http:// or https://';
      if (wrapEnvelope) sendError(res, 400, 'VALIDATION_ERROR', msg);
      else res.status(400).json({error: msg});
      return;
    }
    const sev = clean(b.severity, 16);
    const rawType = clean(b.type ?? b.notificationType, 24);
    const existing = (await store.listAllAnnouncements()).find((a) => a.id === id);
    const type =
      rawType === 'update' || rawType === 'theme' || rawType === 'announcement'
        ? rawType
        : existing?.type || 'announcement';
    const active = b.active !== undefined ? b.active !== false : b.isPublished !== false;
    const item = await store.upsertAnnouncement({
      id,
      title,
      message,
      severity: sev === 'warning' || sev === 'release' ? sev : 'info',
      type,
      ctaLabel: clean(b.ctaLabel, 80),
      ctaUrl,
      dismissible: b.dismissible !== false,
      active,
    });
    await store.addAuditLog('announcement.updated', `Updated announcement "${item.title}"`, {
      adminId: req.admin!.adminId,
      resourceType: 'announcement',
      resourceId: item.id,
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    const payload = {ok: true, announcement: item, firebaseSync: sync.firebaseSync};
    if (wrapEnvelope) sendSuccess(res, payload, 'Announcement updated');
    else res.json(payload);
  };
  app.put('/api/v1/admin/announcements/:id', requireAdminAuth, (req, res) =>
    handleUpdateAnnouncement(req as AuthenticatedRequest, res, false),
  );
  app.put('/api/admin/announcements/:id', requireAdminAuth, (req, res) =>
    handleUpdateAnnouncement(req as AuthenticatedRequest, res, true),
  );

  app.post('/api/admin/announcements/:id/publish', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const id = clean(req.params.id, 80);
    const item = await store.publishAnnouncementById(id);
    if (!item) {
      sendError(res, 404, 'NOT_FOUND', 'Announcement not found');
      return;
    }
    await store.addAuditLog('announcement.published', `Published announcement "${item.title}"`, {
      adminId: req.admin!.adminId,
      resourceType: 'announcement',
      resourceId: item.id,
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    const push = await sendFcmAnnouncement(item);
    sendSuccess(res, {announcement: item, push, firebaseSync: sync.firebaseSync}, 'Announcement published');
  });

  const handleDeleteAnnouncement = async (
    req: AuthenticatedRequest,
    res: Response,
    wrapEnvelope: boolean,
  ) => {
    const id = clean(req.params.id, 80);
    const ok = await store.deleteAnnouncement(id);
    if (!ok) {
      if (wrapEnvelope) sendError(res, 404, 'NOT_FOUND', 'Announcement not found');
      else res.status(404).json({error: 'Announcement not found'});
      return;
    }
    await store.addAuditLog('announcement.deleted', `Deleted announcement ${id}`, {
      adminId: req.admin!.adminId,
      resourceType: 'announcement',
      resourceId: id,
      ipHash: ipHash(req),
    });
    const sync = await broadcastPublicState();
    if (wrapEnvelope) sendSuccess(res, {deleted: true, firebaseSync: sync.firebaseSync}, 'Announcement deleted');
    else res.json({ok: true, deleted: true, firebaseSync: sync.firebaseSync});
  };
  app.delete('/api/v1/admin/announcements/:id', requireAdminAuth, (req, res) =>
    handleDeleteAnnouncement(req as AuthenticatedRequest, res, false),
  );
  app.delete('/api/admin/announcements/:id', requireAdminAuth, (req, res) =>
    handleDeleteAnnouncement(req as AuthenticatedRequest, res, true),
  );

  app.post('/api/admin/notifications/send', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = clean(b.title, 180);
    const message = clean(b.message ?? b.body, 4000);
    const fcmToken = clean(b.fcmToken ?? b.token, 512);
    const topic = clean(b.topic, 100) || 'vesper_all';
    if (!title || !message) {
      sendError(res, 400, 'VALIDATION_ERROR', 'title and message are required');
      return;
    }
    const sev = clean(b.severity, 16);
    const ctaLabel = clean(b.ctaLabel, 80);
    const ctaUrl = safeHttpUrl(b.ctaUrl, true, false) || '';
    let announcementId = clean(b.announcementId, 80);
    if (!fcmToken && b.saveAnnouncement !== false) {
      const saved = await store.upsertAnnouncement({
        id: announcementId || undefined,
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        type: 'announcement',
        ctaLabel,
        ctaUrl,
        dismissible: true,
        active: true,
      });
      announcementId = saved.id;
      await broadcastPublicState();
    }
    const push = await sendFcmMessage({
      token: fcmToken || undefined,
      topic: fcmToken ? undefined : topic,
      data: {
        type: 'announcement',
        announcementId: announcementId || `push_${Date.now()}`,
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        ctaLabel,
        ctaUrl,
      },
    });
    await store.addAuditLog(
      'notification.sent',
      `Sent FCM notification "${title}" (sent=${push.sent})`,
      {
        adminId: req.admin!.adminId,
        resourceType: 'fcm_notification',
        resourceId: announcementId,
        ipHash: ipHash(req),
      },
    );
    if (!push.sent) {
      sendError(res, 502, 'FCM_ERROR', push.error || 'Failed to deliver FCM notification');
      return;
    }
    sendSuccess(res, {...push, announcementId}, 'Notification delivered');
  });

  app.post('/api/admin/notifications/topic', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const b = (req.body || {}) as Record<string, unknown>;
    const title = clean(b.title, 180);
    const message = clean(b.message ?? b.body, 4000);
    const topic = clean(b.topic, 100) || 'vesper_all';
    if (!title || !message) {
      sendError(res, 400, 'VALIDATION_ERROR', 'title and message are required');
      return;
    }
    const sev = clean(b.severity, 16);
    const ctaLabel = clean(b.ctaLabel, 80);
    const ctaUrl = safeHttpUrl(b.ctaUrl, true, false) || '';
    let announcementId = clean(b.announcementId, 80);
    if (b.saveAnnouncement !== false) {
      const saved = await store.upsertAnnouncement({
        id: announcementId || undefined,
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        type: 'announcement',
        ctaLabel,
        ctaUrl,
        dismissible: true,
        active: true,
      });
      announcementId = saved.id;
      await broadcastPublicState();
    }
    const push = await sendFcmMessage({
      topic,
      data: {
        type: 'announcement',
        announcementId: announcementId || `topic_${Date.now()}`,
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        ctaLabel,
        ctaUrl,
      },
    });
    await store.addAuditLog(
      'notification.topic_sent',
      `Sent FCM topic(${topic}) notification "${title}" (sent=${push.sent})`,
      {
        adminId: req.admin!.adminId,
        resourceType: 'fcm_topic',
        resourceId: topic,
        ipHash: ipHash(req),
      },
    );
    if (!push.sent) {
      sendError(res, 502, 'FCM_ERROR', push.error || 'Failed to deliver FCM topic notification');
      return;
    }
    sendSuccess(res, {...push, announcementId}, 'Topic notification delivered');
  });

  // ---------------------------------------------------------------------------
  // APP LINKS, CRASHES & FEEDBACK
  // ---------------------------------------------------------------------------
  app.put('/api/v1/admin/links', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const rateAppUrl = safeHttpUrl(b.rateAppUrl, false, false);
      const shareAppUrl = safeHttpUrl(b.shareAppUrl, false, false);
      const telegramUrl = safeHttpUrl(b.telegramUrl, false, false);
      const whatsappUrl = safeHttpUrl(b.whatsappUrl, false, false);
      if (!rateAppUrl || !shareAppUrl || !telegramUrl || !whatsappUrl) {
        res.status(400).json({error: 'All links must be valid http:// or https:// URLs'});
        return;
      }
      const saved = await store.saveLinks({
        rateAppUrl,
        shareAppText: clean(b.shareAppText, 500) || 'Listen with Vesper Music!',
        shareAppUrl,
        telegramUrl,
        whatsappUrl,
      });
      await store.addAuditLog('links.updated', 'App links updated', {
        adminId: req.admin!.adminId,
        resourceType: 'app_links',
        resourceId: '1',
        ipHash: ipHash(req),
      });
      const sync = await broadcastPublicState();
      res.json({ok: true, links: saved, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update links',
      });
    }
  });

  app.patch('/api/v1/admin/crashes/:id', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const id = clean(req.params.id, 80);
    const resolved = asBool((req.body as Record<string, unknown>)?.resolved);
    const ok = await store.setCrashResolved(id, resolved);
    if (!ok) {
      res.status(404).json({error: 'Crash report not found'});
      return;
    }
    await store.addAuditLog('crash.updated', `Crash report ${id} resolved=${resolved}`, {
      adminId: req.admin!.adminId,
      resourceType: 'crash_report',
      resourceId: id,
      ipHash: ipHash(req),
    });
    res.json({ok: true});
  });

  app.delete('/api/v1/admin/crashes/:id', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const id = clean(req.params.id, 80);
    const ok = await store.deleteCrash(id);
    if (!ok) {
      res.status(404).json({error: 'Crash report not found'});
      return;
    }
    await store.addAuditLog('crash.deleted', `Deleted crash report ${id}`, {
      adminId: req.admin!.adminId,
      resourceType: 'crash_report',
      resourceId: id,
      ipHash: ipHash(req),
    });
    res.json({ok: true, deleted: true});
  });

  app.patch('/api/v1/admin/feedback/:id', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const id = clean(req.params.id, 80);
    const raw = clean((req.body as Record<string, unknown>)?.status, 24);
    const status = raw === 'resolved' || raw === 'new' ? raw : 'reviewed';
    const ok = await store.setFeedbackStatus(id, status);
    if (!ok) {
      res.status(404).json({error: 'Feedback item not found'});
      return;
    }
    await store.addAuditLog('feedback.updated', `Feedback ${id} set to ${status}`, {
      adminId: req.admin!.adminId,
      resourceType: 'feedback',
      resourceId: id,
      ipHash: ipHash(req),
    });
    res.json({ok: true});
  });

  app.delete('/api/v1/admin/feedback/:id', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const id = clean(req.params.id, 80);
    const ok = await store.deleteFeedback(id);
    if (!ok) {
      res.status(404).json({error: 'Feedback item not found'});
      return;
    }
    await store.addAuditLog('feedback.deleted', `Deleted feedback ${id}`, {
      adminId: req.admin!.adminId,
      resourceType: 'feedback',
      resourceId: id,
      ipHash: ipHash(req),
    });
    res.json({ok: true, deleted: true});
  });

  app.all('/api/*', (_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Endpoint not found');
  });

  // ---------------------------------------------------------------------------
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
  // ---------------------------------------------------------------------------
  const server = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : {server},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[vesper-server]', err);
    sendError(res, 500, 'INTERNAL_ERROR', 'Internal server error');
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Vesper backend & server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Vesper server:', err);
  process.exit(1);
});
