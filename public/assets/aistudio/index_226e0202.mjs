import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { Pool } from 'pg';
import { createHash, createSign, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

const pool = new Pool({ connectionString: process.env.VESPER_DATABASE_URL || process.env.DATABASE_URL, max: 5, ssl: { rejectUnauthorized: false } });
const app = new Hono();
app.use('*', secureHeaders());
app.use('*', bodyLimit({ maxSize: 128 * 1024 }));
const json = (c, value, status=200) => c.json(value, status);
const nowMs = () => Date.now();
const hash = (v) => createHash('sha256').update(String(v)).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const passHash = (v, salt=randomBytes(16).toString('hex')) => `${salt}:${scryptSync(v, salt, 64).toString('hex')}`;
const passVerify = (v, stored) => { try { const [salt, key] = stored.split(':'); const a=scryptSync(v,salt,64), b=Buffer.from(key,'hex'); return a.length===b.length && timingSafeEqual(a,b); } catch { return false; } };
const asBool = (v) => v === true || v === 'true';
const asInt = (v, fallback=0) => Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : fallback;
const clean = (v, max=12000) => String(v ?? '').trim().slice(0,max);
const idFrom = (c) => clean(c.req.param('id'),80);
const getBody = async (c) => { try { return await c.req.json(); } catch { return {}; } };
const ipKey = (c) => hash(c.req.header('x-forwarded-for')?.split(',')[0] || 'unknown');
const attempts = new Map();

let firebaseTokenCache = { token: '', expiresAt: 0 };
function firebaseServiceAccount() {
  try { return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}'); } catch { return {}; }
}
function firebaseRtdbConfigured() {
  const sa = firebaseServiceAccount();
  return /^https:\/\//i.test(clean(process.env.FIREBASE_DATABASE_URL, 512)) && !!sa.client_email && !!sa.private_key;
}
async function firebaseAccessToken() {
  if (firebaseTokenCache.token && firebaseTokenCache.expiresAt > Date.now() + 60000) return firebaseTokenCache.token;
  const sa = firebaseServiceAccount();
  if (!sa.client_email || !sa.private_key) throw new Error('Firebase service account is not configured');
  const b64 = value => Buffer.from(value).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64(JSON.stringify({alg:'RS256',typ:'JWT'}))}.${b64(JSON.stringify({iss:sa.client_email,scope:'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600}))}`;
  const signer = createSign('RSA-SHA256'); signer.update(unsigned); signer.end();
  const assertion = `${unsigned}.${signer.sign(sa.private_key,'base64url')}`;
  const response = await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error('Unable to authenticate with Firebase');
  firebaseTokenCache = {token:data.access_token,expiresAt:Date.now()+Number(data.expires_in||3600)*1000};
  return data.access_token;
}

async function sendFcmAnnouncement(announcement) {
  const sa = firebaseServiceAccount();
  if (!sa.project_id) throw new Error('Firebase service account project_id is missing');
  const accessToken = await firebaseAccessToken();
  const payload = {
    message: {
      topic: 'vesper_all',
      data: {
        type: 'announcement',
        announcementId: String(announcement.id),
        title: clean(announcement.title, 180),
        message: clean(announcement.message, 4000),
        severity: clean(announcement.severity, 16) || 'info'
      },
      android: { priority: 'HIGH' }
    }
  };
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('[vesper-fcm] Send failed', response.status, result);
    throw new Error(`FCM send failed (${response.status})`);
  }
  return { sent: true, messageName: result.name || '' };
}

async function sendFcmUpdate(update) {
  const sa = firebaseServiceAccount();
  if (!sa.project_id) throw new Error('Firebase service account project_id is missing');
  const accessToken = await firebaseAccessToken();
  const payload = {
    message: {
      topic: 'vesper_all',
      data: {
        type: 'update',
        title: clean(update.updateDialogTitle, 180) || 'A new release of Vesper Music is ready to download & install.',
        message: clean(update.updateDialogMessage, 500),
        latestVersionCode: String(update.latestVersionCode),
        latestVersionName: clean(update.latestVersionName, 64)
      },
      android: { priority: 'HIGH' }
    }
  };
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('[vesper-fcm] Update push failed', response.status, result);
    throw new Error(`FCM update push failed (${response.status})`);
  }
  return { sent: true, messageName: result.name || '' };
}

function themeSlug(value) {
  return clean(value, 120).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

async function firebaseBackendUrl(value) {
  const base = clean(process.env.FIREBASE_DATABASE_URL,512).replace(/\/$/,'');
  if (!/^https:\/\//i.test(base)) throw new Error('FIREBASE_DATABASE_URL is not configured');
  const token = await firebaseAccessToken();
  const url = `${base}/app_config/backend_base_url.json`;
  const response = await fetch(url,{method:value===undefined?'GET':'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(value===undefined?{}:{body:JSON.stringify(value)})});
  if (!response.ok) throw new Error(`Firebase Realtime Database request failed (${response.status})`);
  return response.json();
}

function limited(c, key, max=30, windowMs=60000) { const k=key+':'+ipKey(c), t=nowMs(), old=attempts.get(k); if (!old || t-old.start>windowMs) attempts.set(k,{start:t,count:1}); else { old.count++; if(old.count>max) return true; } return false; }
async function ensureConfiguredAdmin() {
  const email=clean(process.env.ADMIN_EMAIL,254).toLowerCase();
  const password=String(process.env.ADMIN_INITIAL_PASSWORD||'');
  if(!email || !password) return;
  const found=await pool.query('SELECT id,password_hash,active FROM admin_users WHERE lower(username)=lower($1) LIMIT 1',[email]);
  if(found.rowCount) {
    const current=found.rows[0];
    // The Vercel-configured credentials are authoritative for the admin account.
    if(!current.active || !passVerify(password,current.password_hash)) {
      await pool.query('UPDATE admin_users SET password_hash=$1,active=true,updated_at=now() WHERE id=$2',[passHash(password),current.id]);
    }
    return;
  }
  const legacy=await pool.query("SELECT id FROM admin_users WHERE username='owner' AND active=true LIMIT 1");
  if(legacy.rowCount) {
    await pool.query('UPDATE admin_users SET username=$1,password_hash=$2,updated_at=now() WHERE id=$3',[email,passHash(password),legacy.rows[0].id]);
    return;
  }
  const count=await pool.query('SELECT count(*)::int AS n FROM admin_users');
  if(count.rows[0].n===0) await pool.query(`INSERT INTO admin_users(username,password_hash,role) VALUES($1,$2,'owner')`,[email,passHash(password)]);
}
async function sendPasswordResetEmail(email,pin) {
  const key=process.env.RESEND_API_KEY, from=process.env.RESEND_FROM_EMAIL;
  if(!key || !from) throw new Error('Password reset email is not configured');
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from,to:[email],subject:'Your Vesper Admin password reset PIN',html:`<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#171717"><h2>Vesper Admin</h2><p>Use this six-digit PIN to reset your administrator password:</p><div style="font-size:32px;letter-spacing:8px;font-weight:700;padding:18px;background:#f4f4f5;border-radius:12px;text-align:center">${pin}</div><p>This PIN expires in 10 minutes. If you did not request this reset, you can ignore this email.</p></div>`})});
  if(!response.ok) { const detail=await response.text(); console.error('[vesper-email] Resend rejected reset mail',response.status,detail); throw new Error('Unable to deliver reset email'); }
}
async function bumpRevision(client=pool) { const r=await client.query('UPDATE app_state SET revision=revision+1, updated_at=now() WHERE id=1 RETURNING revision'); return Number(r.rows[0]?.revision || 1); }
async function audit(adminId, action, summary, c) { await pool.query('INSERT INTO audit_logs(admin_id,action,summary,ip_hash) VALUES($1,$2,$3,$4)',[adminId,action,clean(summary,1000),ipKey(c)]); }
async function auth(c, next) { const raw=(c.req.header('authorization')||'').replace(/^Bearer\s+/i,''); if(!raw) return json(c,{error:'Unauthorized'},401); const r=await pool.query(`SELECT s.id,s.admin_id,u.username,u.role FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true`,[hash(raw)]); if(!r.rowCount) return json(c,{error:'Session expired. Sign in again.'},401); c.set('admin',r.rows[0]); await pool.query('UPDATE admin_sessions SET last_seen_at=now() WHERE id=$1',[r.rows[0].id]); return next(); }
async function createAdminSession(c, admin) { const raw=token(); await pool.query(`INSERT INTO admin_sessions(admin_id,token_hash,expires_at,ip_hash,user_agent) VALUES($1,$2,now()+interval '12 hours',$3,$4)`,[admin.id,hash(raw),ipKey(c),clean(c.req.header('user-agent'),512)]); await pool.query('UPDATE admin_users SET last_login_at=now() WHERE id=$1',[admin.id]); return raw; }
const updateJson = (r) => ({ updateEnabled:r.update_enabled, forceUpdate:r.force_update, latestVersionCode:r.latest_version_code, latestVersionName:r.latest_version_name, minSupportedVersionCode:r.min_supported_version_code, apkDownloadUrl:r.apk_download_url, apkSha256:r.apk_sha256, changelog:r.changelog, updateDialogTitle:r.update_dialog_title || 'A new release of Vesper Music is ready to download & install.', updateDialogMessage:r.update_dialog_message || 'An updated version is available. Download it to get the latest improvements.', updatedAt:new Date(r.updated_at).getTime() });
const themeJson = (r) => ({ id:r.id, slug:r.slug, name:r.name, subtitle:r.subtitle, bgTop:r.bg_top, bgMid:r.bg_mid, bgBottom:r.bg_bottom, cardSurface:r.card_surface, solidSurface:r.solid_surface, accent:r.accent, accentSecondary:r.accent_secondary, isFullSolid:r.is_full_solid, enabled:r.enabled, sortOrder:r.sort_order, updatedAt:new Date(r.updated_at).getTime() });
const announcementJson = (r) => ({ id:r.id, title:r.title, message:r.message, severity:r.severity, ctaLabel:r.cta_label, ctaUrl:r.cta_url, dismissible:r.dismissible, active:r.active, createdAt:new Date(r.created_at).getTime(), updatedAt:new Date(r.updated_at).getTime() });
const linksJson = (r) => ({ rateAppUrl:r.rate_app_url, shareAppText:r.share_app_text, shareAppUrl:r.share_app_url, telegramUrl:r.telegram_url, whatsappUrl:r.whatsapp_url, updatedAt:new Date(r.updated_at).getTime() });
app.get('/health', async c => { await pool.query('SELECT 1'); return json(c,{ok:true,service:'vesper-api',storage:'neon'}); });

app.post('/api/v1/client/bootstrap', async c => {
  if(limited(c,'bootstrap',90)) return json(c,{error:'Too many requests'},429);
  const b=await getBody(c), device=clean(b.deviceId,180); if(!device) return json(c,{error:'deviceId is required'},400);
  const versionCode=asInt(b.versionCode), versionName=clean(b.versionName,64), sdk=asInt(b.androidSdk);
  const [u,t,a,l,s] = await Promise.all([
    pool.query('SELECT * FROM update_config WHERE id=1'),
    pool.query('SELECT * FROM remote_themes WHERE enabled=true ORDER BY sort_order,name'),
    pool.query('SELECT * FROM announcements WHERE active=true ORDER BY updated_at DESC'),
    pool.query('SELECT * FROM app_links WHERE id=1'),
    pool.query('SELECT revision FROM app_state WHERE id=1')
  ]);
  const upd=u.rows[0], hasDownload=Boolean(clean(upd.apk_download_url,2048)), blocked=Boolean(upd.update_enabled && upd.force_update && hasDownload && versionCode < upd.min_supported_version_code);
  const grant=token();
  await pool.query(`INSERT INTO device_sessions(device_id_hash,app_version,version_code,android_sdk,allowed,blocked_reason,session_token_hash,last_seen_at) VALUES($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT(device_id_hash) DO UPDATE SET app_version=EXCLUDED.app_version,version_code=EXCLUDED.version_code,android_sdk=EXCLUDED.android_sdk,allowed=EXCLUDED.allowed,blocked_reason=EXCLUDED.blocked_reason,session_token_hash=EXCLUDED.session_token_hash,last_seen_at=now()`,[hash(device),versionName,versionCode,sdk,!blocked,blocked?'minimum supported version required':'',hash(grant)]);
  return json(c,{allowed:!blocked,blocked,updateAvailable:upd.update_enabled && hasDownload && versionCode<upd.latest_version_code,sessionGrant:grant,revision:Number(s.rows[0]?.revision||1),rtdbUrl:'',updateConfig:updateJson(upd),remoteThemes:t.rows.map(themeJson),announcements:a.rows.map(announcementJson),links:linksJson(l.rows[0])},blocked?426:200);
});
app.post('/api/v1/client/crashes', async c => { if(limited(c,'crash',12)) return json(c,{error:'Rate limit exceeded'},429); const b=await getBody(c); const r=await pool.query(`INSERT INTO crash_reports(app_version,version_code,device_model,android_version,sdk_int,stack_trace) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,[clean(b.appVersion,64),asInt(b.versionCode),clean(b.deviceModel,160),clean(b.androidVersion,64),asInt(b.sdkInt),clean(b.stackTrace,12000)]); await bumpRevision(); return json(c,{ok:true,id:r.rows[0].id},201); });
app.post('/api/v1/client/feedback', async c => { if(limited(c,'feedback',8)) return json(c,{error:'Rate limit exceeded'},429); const b=await getBody(c); if(!clean(b.message,10000)) return json(c,{error:'Message is required'},400); const r=await pool.query(`INSERT INTO feedback(sender_name,contact,category,message,app_version,device_model) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,[clean(b.senderName,120)||'Vesper Listener',clean(b.contact,240),clean(b.category,80)||'general',clean(b.message,10000),clean(b.appVersion,64),clean(b.deviceModel,160)]); await bumpRevision(); return json(c,{ok:true,id:r.rows[0].id},201); });
app.get('/api/v1/client/stream', async c => {
  const stream=new ReadableStream({start(controller){ const enc=new TextEncoder(); let last=-1, closed=false; const send=async()=>{ if(closed)return; try { const r=await pool.query('SELECT revision FROM app_state WHERE id=1'); const rev=Number(r.rows[0]?.revision||1); if(rev!==last){last=rev;controller.enqueue(enc.encode(`event: sync\ndata: ${JSON.stringify({revision:rev})}\n\n`));} else controller.enqueue(enc.encode(': keepalive\n\n')); } catch { controller.enqueue(enc.encode(': retry\n\n')); } }; send(); const timer=setInterval(send,5000); c.req.raw.signal.addEventListener('abort',()=>{closed=true;clearInterval(timer);try{controller.close()}catch{}}); },cancel(){}});
  return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'}});
});

app.get('/api/v1/admin/config/backend-url',auth,async c=>{ try { const value=await firebaseBackendUrl(); return json(c,{backendBaseUrl:typeof value==='string'?value:''}); } catch(e) { return json(c,{error:e.message||'Unable to read Firebase configuration'},502); } });
app.put('/api/v1/admin/config/backend-url',auth,async c=>{ const b=await getBody(c), value=clean(b.backendBaseUrl,2048).replace(/\/$/,''); if(!/^https:\/\//i.test(value)) return json(c,{error:'Backend URL must use HTTPS'},400); try { await firebaseBackendUrl(value); await audit(c.get('admin').admin_id,'config.backend_url.updated','App backend URL updated',c); return json(c,{ok:true,backendBaseUrl:value}); } catch(e) { return json(c,{error:e.message||'Unable to update Firebase configuration'},502); } });
app.get('/api/v1/admin/auth/status', async c => { await ensureConfiguredAdmin(); const r=await pool.query('SELECT count(*)::int AS n FROM admin_users'); return json(c,{mode:r.rows[0].n?'claimed':'unclaimed',configured:Boolean(process.env.ADMIN_EMAIL&&process.env.ADMIN_INITIAL_PASSWORD),storage:'neon',firebaseRtdbConfigured:firebaseRtdbConfigured(),rtdbUrl:clean(process.env.FIREBASE_DATABASE_URL,512)}); });
app.post('/api/v1/admin/auth/bootstrap', async c => { if(limited(c,'admin-bootstrap',5,300000)) return json(c,{error:'Try again later'},429); const b=await getBody(c), pass=clean(b.passcode,256); const expected=Buffer.from(process.env.ADMIN_BOOTSTRAP_CODE||''); const supplied=Buffer.from(pass); if(!expected.length || supplied.length!==expected.length || !timingSafeEqual(supplied,expected)) return json(c,{error:'Invalid initial setup code'},403); const client=await pool.connect(); try { await client.query('BEGIN'); const count=await client.query('SELECT count(*)::int AS n FROM admin_users'); if(count.rows[0].n) { await client.query('ROLLBACK'); return json(c,{error:'Admin has already been claimed'},409); } const r=await client.query(`INSERT INTO admin_users(username,password_hash,role) VALUES('owner',$1,'owner') RETURNING id,username,role`,[passHash(pass)]); await client.query('COMMIT'); const session=await createAdminSession(c,r.rows[0]); await audit(r.rows[0].id,'admin.claimed','Initial owner account created',c); return json(c,{token:session}); } catch(e){await client.query('ROLLBACK');throw e;} finally{client.release();} });
app.post('/api/v1/admin/auth/login', async c => {
  if(limited(c,'admin-login',8,300000)) return json(c,{error:'Too many login attempts'},429);
  await ensureConfiguredAdmin();
  const b=await getBody(c), email=clean(b.email,254).toLowerCase(), password=String(b.password||'');
  const r=await pool.query('SELECT * FROM admin_users WHERE lower(username)=lower($1) AND active=true LIMIT 1',[email]);
  if(!r.rowCount || !passVerify(password,r.rows[0].password_hash)) return json(c,{error:'Invalid email or password'},401);
  return json(c,{token:await createAdminSession(c,r.rows[0])});
});
app.post('/api/v1/admin/auth/password-reset/request', async c => {
  if(limited(c,'admin-password-reset',4,900000)) return json(c,{error:'Please wait before requesting another reset PIN'},429);
  const b=await getBody(c), email=clean(b.email,254).toLowerCase();
  if(!email.includes('@')) return json(c,{error:'Enter a valid email address'},400);
  const r=await pool.query('SELECT id FROM admin_users WHERE lower(username)=lower($1) AND active=true LIMIT 1',[email]);
  if(!r.rowCount) return json(c,{ok:true});
  const pin=String(randomInt(100000,1000000));
  await pool.query('DELETE FROM admin_password_resets WHERE admin_id=$1',[r.rows[0].id]);
  await pool.query(`INSERT INTO admin_password_resets(admin_id,pin_hash,expires_at) VALUES($1,$2,now()+interval '10 minutes')`,[r.rows[0].id,hash(pin)]);
  try { await sendPasswordResetEmail(email,pin); }
  catch(e) { await pool.query('DELETE FROM admin_password_resets WHERE admin_id=$1',[r.rows[0].id]); console.error('[vesper-reset]',e); return json(c,{error:'Password reset email is temporarily unavailable'},503); }
  return json(c,{ok:true});
});
app.post('/api/v1/admin/auth/password-reset/confirm', async c => {
  if(limited(c,'admin-password-reset-confirm',8,900000)) return json(c,{error:'Too many reset attempts'},429);
  const b=await getBody(c), email=clean(b.email,254).toLowerCase(), pin=clean(b.pin,6), password=String(b.newPassword||'');
  if(!/^\d{6}$/.test(pin) || password.length<8 || password.length>256) return json(c,{error:'Enter a valid six-digit PIN and a password of at least 8 characters'},400);
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const r=await client.query(`SELECT a.id,pr.id AS reset_id,pr.pin_hash FROM admin_users a JOIN admin_password_resets pr ON pr.admin_id=a.id WHERE lower(a.username)=lower($1) AND a.active=true AND pr.expires_at>now() ORDER BY pr.created_at DESC LIMIT 1 FOR UPDATE OF pr`,[email]);
    if(!r.rowCount || !timingSafeEqual(Buffer.from(hash(pin)),Buffer.from(r.rows[0].pin_hash))) { await client.query('ROLLBACK'); return json(c,{error:'Invalid or expired reset PIN'},400); }
    await client.query('UPDATE admin_users SET password_hash=$1,updated_at=now() WHERE id=$2',[passHash(password),r.rows[0].id]);
    await client.query('DELETE FROM admin_password_resets WHERE admin_id=$1',[r.rows[0].id]);
    await client.query('UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=$1 AND revoked_at IS NULL',[r.rows[0].id]);
    await client.query('COMMIT');
    return json(c,{ok:true});
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
});
app.post('/api/v1/admin/auth/logout',auth,async c=>{await pool.query('UPDATE admin_sessions SET revoked_at=now() WHERE id=$1',[c.get('admin').id]);return json(c,{ok:true});});
app.get('/api/v1/admin/overview',auth,async c=>{ const [u,t,a,l,cr,fb,al,s]=await Promise.all([pool.query('SELECT * FROM update_config WHERE id=1'),pool.query('SELECT * FROM remote_themes ORDER BY sort_order,name'),pool.query('SELECT * FROM announcements ORDER BY updated_at DESC'),pool.query('SELECT * FROM app_links WHERE id=1'),pool.query('SELECT * FROM crash_reports ORDER BY created_at DESC LIMIT 100'),pool.query('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 100'),pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100'),pool.query('SELECT revision FROM app_state WHERE id=1')]); return json(c,{revision:Number(s.rows[0]?.revision||1),storage:'neon',firebaseRtdbConfigured:firebaseRtdbConfigured(),rtdbUrl:clean(process.env.FIREBASE_DATABASE_URL,512),updateConfig:updateJson(u.rows[0]),remoteThemes:t.rows.map(themeJson),announcements:a.rows.map(announcementJson),links:linksJson(l.rows[0]),crashes:cr.rows.map(x=>({id:x.id,appVersion:x.app_version,versionCode:x.version_code,deviceModel:x.device_model,androidVersion:x.android_version,sdkInt:x.sdk_int,stackTrace:x.stack_trace,resolved:x.resolved,createdAt:new Date(x.created_at).getTime()})),feedback:fb.rows.map(x=>({id:x.id,senderName:x.sender_name,contact:x.contact,category:x.category,message:x.message,appVersion:x.app_version,deviceModel:x.device_model,status:x.status,createdAt:new Date(x.created_at).getTime()})),auditLogs:al.rows.map(x=>({id:x.id,action:x.action,summary:x.summary,createdAt:new Date(x.created_at).getTime()}))}); });
app.put('/api/v1/admin/update-config',auth,async c=>{
  const b=await getBody(c);
  const vals=[asBool(b.updateEnabled),asBool(b.forceUpdate),Math.max(1,asInt(b.latestVersionCode,4)),clean(b.latestVersionName,64)||'2.1.1',Math.max(1,asInt(b.minSupportedVersionCode,4)),clean(b.apkDownloadUrl,2048),clean(b.apkSha256,64),clean(b.changelog,5000),clean(b.updateDialogTitle,180)||'A new release of Vesper Music is ready to download & install.',clean(b.updateDialogMessage,500),c.get('admin').admin_id];
  if(vals[6]&&!/^[a-f0-9]{64}$/i.test(vals[6]))return json(c,{error:'APK SHA-256 must be 64 hexadecimal characters'},400);
  if(vals[5]){try{const parsed=new URL(vals[5]);if(parsed.protocol!=='https:'||!parsed.hostname)throw new Error('invalid');}catch{return json(c,{error:'Enter a valid direct HTTPS download URL'},400);}}
  if(vals[0]&&!vals[5])return json(c,{error:'Add a direct HTTPS APK download URL before publishing an update'},400);
  if(vals[1]&&!vals[0])return json(c,{error:'Enable the update prompt before enabling Force Update'},400);
  if(vals[4]>vals[2])return json(c,{error:'Minimum supported build cannot be higher than the latest build'},400);
  await pool.query(`UPDATE update_config SET update_enabled=$1,force_update=$2,latest_version_code=$3,latest_version_name=$4,min_supported_version_code=$5,apk_download_url=$6,apk_sha256=$7,changelog=$8,update_dialog_title=$9,update_dialog_message=$10,updated_by=$11 WHERE id=1`,vals);
  const rev=await bumpRevision();
  await audit(c.get('admin').admin_id,'update.config.saved',`Update policy changed to ${vals[3]} (${vals[2]})`,c);
  let push={sent:false,reason:vals[0]?'Update push not attempted':'Update campaign is disabled'};
  if(vals[0]){try{push=await sendFcmUpdate({updateDialogTitle:vals[8],updateDialogMessage:vals[9],latestVersionCode:vals[2],latestVersionName:vals[3]});}catch(error){console.error('[vesper-fcm] Update saved but push failed',error);push={sent:false,error:error.message||'FCM send failed'};}}
  return json(c,{ok:true,revision:rev,push});
});
app.post('/api/v1/admin/update-config/cancel',auth,async c=>{await pool.query(`UPDATE update_config SET update_enabled=false,force_update=false,min_supported_version_code=1 WHERE id=1`);const revision=await bumpRevision();await audit(c.get('admin').admin_id,'update.cancelled','Update policy cancelled',c);return json(c,{ok:true,revision,firebaseSync:{synced:false}});});
app.post('/api/v1/admin/themes',auth,async c=>{const b=await getBody(c);if(!clean(b.name,120))return json(c,{error:'Theme name is required'},400);const slug=themeSlug(b.slug)||themeSlug(b.name);if(!slug)return json(c,{error:'A valid theme name is required'},400);const duplicate=await pool.query('SELECT 1 FROM remote_themes WHERE slug=$1',[slug]);if(duplicate.rowCount)return json(c,{error:'A theme with this name already exists. Choose a different name.'},409);const r=await pool.query(`INSERT INTO remote_themes(slug,name,subtitle,bg_top,bg_mid,bg_bottom,card_surface,solid_surface,accent,accent_secondary,is_full_solid,enabled,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,[slug,clean(b.name,120),clean(b.subtitle,240),clean(b.bgTop,7),clean(b.bgMid,7),clean(b.bgBottom,7),clean(b.cardSurface,7),clean(b.solidSurface,7),clean(b.accent,7),clean(b.accentSecondary,7),asBool(b.isFullSolid),b.enabled!==false,asInt(b.sortOrder)]);if(!r.rowCount)return json(c,{error:'Theme could not be published'},500);const revision=await bumpRevision();await audit(c.get('admin').admin_id,'theme.created',`Created theme ${clean(b.name,120)}`,c);return json(c,{ok:true,id:r.rows[0].id,revision,published:true},201);});
app.put('/api/v1/admin/themes/:id',auth,async c=>{const b=await getBody(c);const slug=themeSlug(b.slug)||themeSlug(b.name);if(!slug||!clean(b.name,120))return json(c,{error:'Theme name is required'},400);const duplicate=await pool.query('SELECT 1 FROM remote_themes WHERE slug=$1 AND id<>$2',[slug,idFrom(c)]);if(duplicate.rowCount)return json(c,{error:'A theme with this name already exists. Choose a different name.'},409);const r=await pool.query(`UPDATE remote_themes SET slug=$1,name=$2,subtitle=$3,bg_top=$4,bg_mid=$5,bg_bottom=$6,card_surface=$7,solid_surface=$8,accent=$9,accent_secondary=$10,is_full_solid=$11,enabled=$12,sort_order=$13 WHERE id=$14 RETURNING id`,[slug,clean(b.name,120),clean(b.subtitle,240),clean(b.bgTop,7),clean(b.bgMid,7),clean(b.bgBottom,7),clean(b.cardSurface,7),clean(b.solidSurface,7),clean(b.accent,7),clean(b.accentSecondary,7),asBool(b.isFullSolid),b.enabled!==false,asInt(b.sortOrder),idFrom(c)]);if(!r.rowCount)return json(c,{error:'Theme not found'},404);const revision=await bumpRevision();await audit(c.get('admin').admin_id,'theme.updated',`Updated theme ${idFrom(c)}`,c);return json(c,{ok:true,id:r.rows[0].id,revision,published:true});});
app.delete('/api/v1/admin/themes/:id',auth,async c=>{const r=await pool.query('DELETE FROM remote_themes WHERE id=$1 RETURNING id',[idFrom(c)]);if(!r.rowCount)return json(c,{error:'Theme not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'theme.deleted',`Deleted theme ${idFrom(c)}`,c);return json(c,{ok:true});});
app.post('/api/v1/admin/announcements',auth,async c=>{
  const b=await getBody(c);
  if(!clean(b.title,180)||!clean(b.message,12000))return json(c,{error:'Title and message are required'},400);
  const active=b.active!==false;
  const r=await pool.query(`INSERT INTO announcements(title,message,severity,cta_label,cta_url,dismissible,active) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,title,message,severity,active`,[clean(b.title,180),clean(b.message,12000),clean(b.severity,16)||'info',clean(b.ctaLabel,80),clean(b.ctaUrl,2048),b.dismissible!==false,active]);
  await bumpRevision();
  await audit(c.get('admin').admin_id,'announcement.created',`Created announcement ${clean(b.title,180)}`,c);
  let push={sent:false,reason:'Announcement is inactive'};
  if(active){try{push=await sendFcmAnnouncement(r.rows[0]);}catch(error){console.error('[vesper-fcm] Announcement saved but push failed',error);push={sent:false,error:error.message||'FCM send failed'};}}
  return json(c,{id:r.rows[0].id,push},201);
});
app.put('/api/v1/admin/announcements/:id',auth,async c=>{const b=await getBody(c);const r=await pool.query(`UPDATE announcements SET title=$1,message=$2,severity=$3,cta_label=$4,cta_url=$5,dismissible=$6,active=$7 WHERE id=$8 RETURNING id`,[clean(b.title,180),clean(b.message,12000),clean(b.severity,16)||'info',clean(b.ctaLabel,80),clean(b.ctaUrl,2048),b.dismissible!==false,b.active!==false,idFrom(c)]);if(!r.rowCount)return json(c,{error:'Announcement not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'announcement.updated',`Updated announcement ${idFrom(c)}`,c);return json(c,{ok:true});});
app.delete('/api/v1/admin/announcements/:id',auth,async c=>{const r=await pool.query('DELETE FROM announcements WHERE id=$1 RETURNING id',[idFrom(c)]);if(!r.rowCount)return json(c,{error:'Announcement not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'announcement.deleted',`Deleted announcement ${idFrom(c)}`,c);return json(c,{ok:true});});
app.put('/api/v1/admin/links',auth,async c=>{const b=await getBody(c);await pool.query(`UPDATE app_links SET rate_app_url=$1,share_app_text=$2,share_app_url=$3,telegram_url=$4,whatsapp_url=$5 WHERE id=1`,[clean(b.rateAppUrl,2048),clean(b.shareAppText,500),clean(b.shareAppUrl,2048),clean(b.telegramUrl,2048),clean(b.whatsappUrl,2048)]);await bumpRevision();await audit(c.get('admin').admin_id,'links.updated','App links updated',c);return json(c,{ok:true});});
app.patch('/api/v1/admin/crashes/:id',auth,async c=>{const b=await getBody(c);const r=await pool.query('UPDATE crash_reports SET resolved=$1 WHERE id=$2 RETURNING id',[asBool(b.resolved),idFrom(c)]);if(!r.rowCount)return json(c,{error:'Crash report not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'crash.updated',`Crash report ${idFrom(c)} updated`,c);return json(c,{ok:true});});
app.delete('/api/v1/admin/crashes/:id',auth,async c=>{const r=await pool.query('DELETE FROM crash_reports WHERE id=$1 RETURNING id',[idFrom(c)]);if(!r.rowCount)return json(c,{error:'Crash report not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'crash.deleted',`Deleted crash report ${idFrom(c)}`,c);return json(c,{ok:true});});
app.patch('/api/v1/admin/feedback/:id',auth,async c=>{const b=await getBody(c),status=clean(b.status,24);if(!['new','in_progress','resolved','closed'].includes(status))return json(c,{error:'Invalid feedback status'},400);const r=await pool.query('UPDATE feedback SET status=$1 WHERE id=$2 RETURNING id',[status,idFrom(c)]);if(!r.rowCount)return json(c,{error:'Feedback not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'feedback.updated',`Feedback ${idFrom(c)} set to ${status}`,c);return json(c,{ok:true});});
app.delete('/api/v1/admin/feedback/:id',auth,async c=>{const r=await pool.query('DELETE FROM feedback WHERE id=$1 RETURNING id',[idFrom(c)]);if(!r.rowCount)return json(c,{error:'Feedback not found'},404);await bumpRevision();await audit(c.get('admin').admin_id,'feedback.deleted',`Deleted feedback ${idFrom(c)}`,c);return json(c,{ok:true});});
app.notFound(c=>json(c,{error:'Not found'},404));
app.onError((err,c)=>{console.error('[vesper-api]',err);return json(c,{error:'Internal server error'},500);});
export default app;
