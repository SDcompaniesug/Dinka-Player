import crypto from 'crypto';
import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import path from 'path';
import {VesperBackendStore} from './server/db';
import {
  getPublicFirebaseRtdbUrl,
  isFirebaseRtdbConfigured,
  pushSnapshotToFirebaseRtdb,
} from './server/firebaseSync';
import type {PublicRuntimeSnapshot} from './server/types';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const store = new VesperBackendStore();
const sseClients = new Set<Response>();

function signToken(payload: Record<string, unknown>, ttlMs: number): string {
  const body = Buffer.from(
    JSON.stringify({...payload, exp: Date.now() + ttlMs}),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function safeHttpUrl(raw: unknown, allowEmpty = true): string | null {
  if (typeof raw !== 'string') return allowEmpty ? '' : null;
  const trimmed = raw.trim();
  if (!trimmed) return allowEmpty ? '' : null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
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

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({error: 'Admin authorization required.'});
    return;
  }
  const claims = verifyToken(token);
  if (!claims || claims.role !== 'admin') {
    res.status(401).json({error: 'Invalid or expired admin session.'});
    return;
  }
  next();
}

async function start() {
  await store.init();
  // Push initial state to Firebase RTDB if configured so both apps stay aligned
  await broadcastPublicState();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '256kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: store.hasNeon() ? 'neon' : 'local-preview',
      firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC CLIENT ROUTES (Vesper Music user app - server-enforced source of truth)
  // ---------------------------------------------------------------------------
  app.post('/api/v1/client/bootstrap', async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const versionCode = Number(body.versionCode ?? 0);
      const deviceId = String(body.deviceId ?? 'unknown').slice(0, 128);
      const snapshot = await store.getPublicSnapshot();
      const upd = snapshot.updateConfig;

      const needsUpdate =
        upd.updateEnabled &&
        Number.isFinite(versionCode) &&
        versionCode < upd.latestVersionCode;
      const isForcedBlock =
        upd.updateEnabled &&
        upd.forceUpdate &&
        (!Number.isFinite(versionCode) ||
          versionCode < upd.minSupportedVersionCode);

      if (isForcedBlock) {
        // Server enforces block: withhold sessionGrant, themes, announcements, and links
        res.status(426).json({
          allowed: false,
          blocked: true,
          reason: 'UPDATE_REQUIRED',
          revision: snapshot.revision,
          rtdbUrl: getPublicFirebaseRtdbUrl(),
          updateConfig: upd,
        });
        return;
      }

      const sessionGrant = signToken(
        {role: 'client', deviceId, versionCode},
        1000 * 60 * 60 * 6,
      );

      res.json({
        allowed: true,
        blocked: false,
        updateAvailable: needsUpdate,
        sessionGrant,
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
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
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
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/v1/client/crashes', async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const stackTrace = String(b.stackTrace ?? '').trim().slice(0, 12000);
      if (!stackTrace) {
        res.status(400).json({error: 'stackTrace is required'});
        return;
      }
      const item = await store.addCrashReport({
        appVersion: String(b.appVersion ?? 'unknown').slice(0, 40),
        versionCode: Math.max(0, Number(b.versionCode ?? 0) || 0),
        deviceModel: String(b.deviceModel ?? 'Android').slice(0, 100),
        androidVersion: String(b.androidVersion ?? '?').slice(0, 32),
        sdkInt: Math.max(0, Number(b.sdkInt ?? 0) || 0),
        stackTrace,
      });
      res.status(201).json({id: item.id});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Crash upload failed',
      });
    }
  });

  app.post('/api/v1/client/feedback', async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const message = String(b.message ?? '').trim().slice(0, 2000);
      if (message.length < 3) {
        res.status(400).json({error: 'Please enter at least 3 characters.'});
        return;
      }
      const catRaw = String(b.category ?? 'general');
      const category =
        catRaw === 'bug' || catRaw === 'feature' ? catRaw : 'general';
      const item = await store.addFeedback({
        senderName: String(b.senderName ?? 'Vesper User').trim().slice(0, 80) || 'Vesper User',
        contact: String(b.contact ?? '').trim().slice(0, 120),
        category,
        message,
        appVersion: String(b.appVersion ?? '2.0.0').slice(0, 40),
        deviceModel: String(b.deviceModel ?? 'Android').slice(0, 100),
      });
      res.status(201).json({id: item.id});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Feedback submit failed',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN AUTH ROUTES (Vesper Admin app)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/auth/status', async (_req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const dbCred = await store.getAdminCredential();
    const mode = envPass ? 'env' : dbCred ? 'claimed' : 'unclaimed';
    res.json({
      mode,
      configured: mode !== 'unclaimed',
      storage: store.hasNeon() ? 'neon' : 'local-preview',
      firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
      rtdbUrl: getPublicFirebaseRtdbUrl(),
    });
  });

  app.post('/api/v1/admin/auth/bootstrap', async (req, res) => {
    try {
      if (process.env.ADMIN_PASSCODE?.trim()) {
        res.status(403).json({
          error: 'Admin passcode is managed by server environment secret.',
        });
        return;
      }
      const passcode = String((req.body as Record<string, unknown>)?.passcode ?? '').trim();
      if (passcode.length < 6 || passcode.length > 128) {
        res.status(400).json({
          error: 'Choose an admin passcode between 6 and 128 characters.',
        });
        return;
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashPasscode(passcode, salt);
      const claimed = await store.claimAdminCredentialOnce(hash, salt);
      if (!claimed) {
        res.status(409).json({
          error: 'Admin access has already been claimed. Please sign in.',
        });
        return;
      }
      await store.addAuditLog('ADMIN_SETUP', 'Initial admin passcode claimed.');
      const token = signToken({role: 'admin'}, 1000 * 60 * 60 * 24 * 7);
      res.status(201).json({token});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Admin setup failed',
      });
    }
  });

  app.post('/api/v1/admin/auth/login', async (req, res) => {
    try {
      const passcode = String((req.body as Record<string, unknown>)?.passcode ?? '').trim();
      if (!passcode) {
        res.status(400).json({error: 'Passcode is required.'});
        return;
      }
      const envPass = process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        if (!constantTimeMatch(passcode, envPass)) {
          res.status(401).json({error: 'Incorrect admin passcode.'});
          return;
        }
      } else {
        const dbCred = await store.getAdminCredential();
        if (!dbCred) {
          res.status(428).json({
            error: 'Admin passcode has not been claimed yet.',
          });
          return;
        }
        const computed = hashPasscode(passcode, dbCred.salt);
        if (!constantTimeMatch(computed, dbCred.passwordHash)) {
          res.status(401).json({error: 'Incorrect admin passcode.'});
          return;
        }
      }

      const token = signToken({role: 'admin'}, 1000 * 60 * 60 * 24 * 7);
      res.json({token});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Sign-in failed',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // PROTECTED ADMIN MUTATION & INBOX ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/overview', requireAdminAuth, async (_req, res) => {
    try {
      const overview = await store.getAdminOverview();
      res.json({
        ...overview,
        storage: store.hasNeon() ? 'neon' : 'local-preview',
        firebaseRtdbConfigured: isFirebaseRtdbConfigured(),
        rtdbUrl: getPublicFirebaseRtdbUrl(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load overview',
      });
    }
  });

  app.put('/api/v1/admin/update-config', requireAdminAuth, async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const apkUrl = safeHttpUrl(b.apkDownloadUrl, true);
      if (apkUrl === null) {
        res.status(400).json({error: 'APK Download URL must use http:// or https://'});
        return;
      }
      const latestCode = Math.max(1, Math.round(Number(b.latestVersionCode ?? 2) || 2));
      const minCode = Math.max(
        1,
        Math.min(latestCode, Math.round(Number(b.minSupportedVersionCode ?? latestCode) || latestCode)),
      );
      const forceUpdate = Boolean(b.forceUpdate);
      const updateEnabled = Boolean(b.updateEnabled);

      const saved = await store.saveUpdateConfig({
        updateEnabled,
        forceUpdate,
        latestVersionCode: latestCode,
        latestVersionName:
          String(b.latestVersionName ?? '2.1.0').trim().slice(0, 32) || '2.1.0',
        minSupportedVersionCode: minCode,
        apkDownloadUrl: apkUrl,
        apkSha256: String(b.apkSha256 ?? '').trim().slice(0, 128),
        changelog: String(b.changelog ?? '').trim().slice(0, 2000),
      });
      await store.addAuditLog(
        forceUpdate && updateEnabled ? 'FORCE_UPDATE_PUSHED' : 'UPDATE_CONFIG_SAVED',
        `v${saved.latestVersionName} (code ${saved.latestVersionCode}), min ${saved.minSupportedVersionCode}, force=${saved.forceUpdate}, enabled=${saved.updateEnabled}`,
      );
      const sync = await broadcastPublicState();
      res.json({updateConfig: saved, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save update config',
      });
    }
  });

  app.post('/api/v1/admin/update-config/cancel', requireAdminAuth, async (_req, res) => {
    try {
      const saved = await store.cancelUpdate();
      await store.addAuditLog(
        'UPDATE_CANCELLED',
        'Active/forced app update cancelled by admin.',
      );
      const sync = await broadcastPublicState();
      res.json({updateConfig: saved, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to cancel update',
      });
    }
  });

  app.post('/api/v1/admin/themes', requireAdminAuth, async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const name = String(b.name ?? '').trim().slice(0, 48);
      if (!name) {
        res.status(400).json({error: 'Theme name is required.'});
        return;
      }
      const slugBase = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const item = await store.upsertRemoteTheme({
        slug: String(b.slug ?? slugBase).slice(0, 48) || `theme-${Date.now()}`,
        name,
        subtitle: String(b.subtitle ?? 'Remote Vesper theme').trim().slice(0, 80),
        bgTop: safeHexColor(b.bgTop, '#121829'),
        bgMid: safeHexColor(b.bgMid, '#090C14'),
        bgBottom: safeHexColor(b.bgBottom, '#05060A'),
        cardSurface: safeHexColor(b.cardSurface, '#192033'),
        solidSurface: safeHexColor(b.solidSurface, '#161C2C'),
        accent: safeHexColor(b.accent, '#E5A478'),
        accentSecondary: safeHexColor(b.accentSecondary, '#60A5FA'),
        isFullSolid: Boolean(b.isFullSolid),
        enabled: b.enabled !== false,
        sortOrder: Number(b.sortOrder ?? 0) || 0,
      });
      await store.addAuditLog('THEME_PUBLISHED', `Created remote theme "${item.name}".`);
      const sync = await broadcastPublicState();
      res.status(201).json({theme: item, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create theme',
      });
    }
  });

  app.put('/api/v1/admin/themes/:id', requireAdminAuth, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const b = (req.body || {}) as Record<string, unknown>;
      const name = String(b.name ?? '').trim().slice(0, 48);
      if (!id || !name) {
        res.status(400).json({error: 'Theme id and name are required.'});
        return;
      }
      const item = await store.upsertRemoteTheme({
        id,
        slug: String(b.slug ?? id).slice(0, 48),
        name,
        subtitle: String(b.subtitle ?? 'Remote Vesper theme').trim().slice(0, 80),
        bgTop: safeHexColor(b.bgTop, '#121829'),
        bgMid: safeHexColor(b.bgMid, '#090C14'),
        bgBottom: safeHexColor(b.bgBottom, '#05060A'),
        cardSurface: safeHexColor(b.cardSurface, '#192033'),
        solidSurface: safeHexColor(b.solidSurface, '#161C2C'),
        accent: safeHexColor(b.accent, '#E5A478'),
        accentSecondary: safeHexColor(b.accentSecondary, '#60A5FA'),
        isFullSolid: Boolean(b.isFullSolid),
        enabled: b.enabled !== false,
        sortOrder: Number(b.sortOrder ?? 0) || 0,
      });
      await store.addAuditLog('THEME_UPDATED', `Updated remote theme "${item.name}" (enabled=${item.enabled}).`);
      const sync = await broadcastPublicState();
      res.json({theme: item, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update theme',
      });
    }
  });

  app.delete('/api/v1/admin/themes/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const ok = await store.deleteRemoteTheme(id);
    if (!ok) {
      res.status(404).json({error: 'Theme not found.'});
      return;
    }
    await store.addAuditLog('THEME_DELETED', `Deleted remote theme ${id}.`);
    const sync = await broadcastPublicState();
    res.json({deleted: true, firebaseSync: sync.firebaseSync});
  });

  app.post('/api/v1/admin/announcements', requireAdminAuth, async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const title = String(b.title ?? '').trim().slice(0, 120);
      const message = String(b.message ?? '').trim().slice(0, 1000);
      if (!title || !message) {
        res.status(400).json({error: 'Title and message are required.'});
        return;
      }
      const ctaUrl = safeHttpUrl(b.ctaUrl, true);
      if (ctaUrl === null) {
        res.status(400).json({error: 'Action URL must use http:// or https://'});
        return;
      }
      const sev = String(b.severity ?? 'info');
      const item = await store.upsertAnnouncement({
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        ctaLabel: String(b.ctaLabel ?? '').trim().slice(0, 40),
        ctaUrl,
        dismissible: b.dismissible !== false,
        active: b.active !== false,
      });
      await store.addAuditLog('ANNOUNCEMENT_SAVED', `Published notice "${item.title}".`);
      const sync = await broadcastPublicState();
      res.status(201).json({announcement: item, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save announcement',
      });
    }
  });

  app.put('/api/v1/admin/announcements/:id', requireAdminAuth, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      const b = (req.body || {}) as Record<string, unknown>;
      const title = String(b.title ?? '').trim().slice(0, 120);
      const message = String(b.message ?? '').trim().slice(0, 1000);
      if (!id || !title || !message) {
        res.status(400).json({error: 'Id, title, and message are required.'});
        return;
      }
      const ctaUrl = safeHttpUrl(b.ctaUrl, true);
      if (ctaUrl === null) {
        res.status(400).json({error: 'Action URL must use http:// or https://'});
        return;
      }
      const sev = String(b.severity ?? 'info');
      const item = await store.upsertAnnouncement({
        id,
        title,
        message,
        severity: sev === 'warning' || sev === 'release' ? sev : 'info',
        ctaLabel: String(b.ctaLabel ?? '').trim().slice(0, 40),
        ctaUrl,
        dismissible: b.dismissible !== false,
        active: b.active !== false,
      });
      await store.addAuditLog('ANNOUNCEMENT_UPDATED', `Updated notice "${item.title}" (active=${item.active}).`);
      const sync = await broadcastPublicState();
      res.json({announcement: item, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update announcement',
      });
    }
  });

  app.delete('/api/v1/admin/announcements/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const ok = await store.deleteAnnouncement(id);
    if (!ok) {
      res.status(404).json({error: 'Announcement not found.'});
      return;
    }
    await store.addAuditLog('ANNOUNCEMENT_DELETED', `Deleted notice ${id}.`);
    const sync = await broadcastPublicState();
    res.json({deleted: true, firebaseSync: sync.firebaseSync});
  });

  app.put('/api/v1/admin/links', requireAdminAuth, async (req, res) => {
    try {
      const b = (req.body || {}) as Record<string, unknown>;
      const rateAppUrl = safeHttpUrl(b.rateAppUrl, false);
      const shareAppUrl = safeHttpUrl(b.shareAppUrl, false);
      const telegramUrl = safeHttpUrl(b.telegramUrl, false);
      const whatsappUrl = safeHttpUrl(b.whatsappUrl, false);
      if (!rateAppUrl || !shareAppUrl || !telegramUrl || !whatsappUrl) {
        res.status(400).json({error: 'All links must be valid http:// or https:// URLs.'});
        return;
      }
      const saved = await store.saveLinks({
        rateAppUrl,
        shareAppText: String(b.shareAppText ?? '').trim().slice(0, 280) || 'Listen with Vesper Music!',
        shareAppUrl,
        telegramUrl,
        whatsappUrl,
      });
      await store.addAuditLog('LINKS_UPDATED', 'Updated Store, Share, Telegram, and WhatsApp links.');
      const sync = await broadcastPublicState();
      res.json({links: saved, firebaseSync: sync.firebaseSync});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update links',
      });
    }
  });

  app.patch('/api/v1/admin/crashes/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const resolved = Boolean((req.body as Record<string, unknown>)?.resolved);
    const ok = await store.setCrashResolved(id, resolved);
    if (!ok) {
      res.status(404).json({error: 'Crash report not found.'});
      return;
    }
    res.json({ok: true});
  });

  app.delete('/api/v1/admin/crashes/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const ok = await store.deleteCrash(id);
    if (!ok) {
      res.status(404).json({error: 'Crash report not found.'});
      return;
    }
    res.json({deleted: true});
  });

  app.patch('/api/v1/admin/feedback/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const raw = String((req.body as Record<string, unknown>)?.status ?? 'reviewed');
    const status = raw === 'resolved' || raw === 'new' ? raw : 'reviewed';
    const ok = await store.setFeedbackStatus(id, status);
    if (!ok) {
      res.status(404).json({error: 'Feedback item not found.'});
      return;
    }
    res.json({ok: true});
  });

  app.delete('/api/v1/admin/feedback/:id', requireAdminAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const ok = await store.deleteFeedback(id);
    if (!ok) {
      res.status(404).json({error: 'Feedback item not found.'});
      return;
    }
    res.json({deleted: true});
  });

  // ---------------------------------------------------------------------------
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vesper backend & server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Vesper server:', err);
  process.exit(1);
});
