import React, {useCallback, useEffect, useState} from 'react';
import {
  Ban,
  Bug,
  CheckCircle2,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  cancelAdminUpdate,
  claimAdminPasscode,
  deleteAdminAnnouncement,
  deleteAdminCrash,
  deleteAdminFeedback,
  deleteAdminTheme,
  getAdminAuthStatus,
  getAdminOverview,
  getSavedAdminToken,
  loginAdminPasscode,
  saveAdminAnnouncement,
  saveAdminLinks,
  saveAdminTheme,
  saveAdminToken,
  saveAdminUpdateConfig,
  setAdminCrashResolved,
  setAdminFeedbackStatus,
} from '../lib/backendApi';
import type {
  AdminAuthStatus,
  AdminOverview,
  Announcement,
  AppLinksConfig,
  RemoteTheme,
  UpdateConfig,
} from '../types/audio';

interface AdminConsoleModalProps {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

type AdminTab = 'updates' | 'themes' | 'notices' | 'inbox' | 'security';

export const AdminConsoleModal: React.FC<AdminConsoleModalProps> = ({
  visible,
  accentColor,
  onClose,
  onShowToast,
}) => {
  const [token, setToken] = useState<string | null>(() => getSavedAdminToken());
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('updates');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [busy, setBusy] = useState(false);

  // Update Form
  const [updateForm, setUpdateForm] = useState<Omit<UpdateConfig, 'updatedAt'>>({
    updateEnabled: false,
    forceUpdate: false,
    latestVersionCode: 201,
    latestVersionName: '2.1.0',
    minSupportedVersionCode: 200,
    apkDownloadUrl: '',
    apkSha256: '',
    changelog: '',
  });

  // Theme Form
  const [editingThemeId, setEditingThemeId] = useState<string | null>(null);
  const [themeForm, setThemeForm] = useState<
    Omit<RemoteTheme, 'id' | 'updatedAt'>
  >({
    slug: '',
    name: '',
    subtitle: 'Remote studio theme',
    bgTop: '#121829',
    bgMid: '#090C14',
    bgBottom: '#05060A',
    cardSurface: '#192033',
    solidSurface: '#161C2C',
    accent: '#E5A478',
    accentSecondary: '#60A5FA',
    isFullSolid: false,
    enabled: true,
    sortOrder: 0,
  });

  // Notice Form
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState<
    Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>
  >({
    title: '',
    message: '',
    severity: 'info',
    ctaLabel: '',
    ctaUrl: '',
    dismissible: true,
    active: true,
  });

  // Links Form
  const [linksForm, setLinksForm] = useState<Omit<AppLinksConfig, 'updatedAt'>>({
    rateAppUrl: '',
    shareAppText: '',
    shareAppUrl: '',
    telegramUrl: '',
    whatsappUrl: '',
  });

  const refreshAll = useCallback(
    async (activeToken: string) => {
      setLoadingOverview(true);
      try {
        const data = await getAdminOverview(activeToken);
        setOverview(data);
        setUpdateForm({
          updateEnabled: data.updateConfig.updateEnabled,
          forceUpdate: data.updateConfig.forceUpdate,
          latestVersionCode: data.updateConfig.latestVersionCode,
          latestVersionName: data.updateConfig.latestVersionName,
          minSupportedVersionCode: data.updateConfig.minSupportedVersionCode,
          apkDownloadUrl: data.updateConfig.apkDownloadUrl,
          apkSha256: data.updateConfig.apkSha256,
          changelog: data.updateConfig.changelog,
        });
        setLinksForm({
          rateAppUrl: data.links.rateAppUrl,
          shareAppText: data.links.shareAppText,
          shareAppUrl: data.links.shareAppUrl,
          telegramUrl: data.links.telegramUrl,
          whatsappUrl: data.links.whatsappUrl,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Session expired';
        if (/unauthorized|session|401/i.test(msg)) {
          saveAdminToken(null);
          setToken(null);
        }
        onShowToast(msg);
      } finally {
        setLoadingOverview(false);
      }
    },
    [onShowToast],
  );

  useEffect(() => {
    if (!visible) return;
    void getAdminAuthStatus()
      .then(setAuthStatus)
      .catch(() => setAuthStatus(null));
    if (token) {
      void refreshAll(token);
    }
  }, [visible, token, refreshAll]);

  if (!visible) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcode.trim()) {
      setAuthError('Enter your admin passcode.');
      return;
    }
    const isClaim = authStatus?.mode === 'unclaimed';
    if (isClaim) {
      if (passcode.trim().length < 6) {
        setAuthError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcode.trim() !== confirmPasscode.trim()) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      const nextToken = isClaim
        ? await claimAdminPasscode(passcode.trim())
        : await loginAdminPasscode(passcode.trim());
      setToken(nextToken);
      setPasscode('');
      setConfirmPasscode('');
      onShowToast(isClaim ? 'Admin access claimed.' : 'Signed in to Vesper Admin.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    saveAdminToken(null);
    setToken(null);
    setOverview(null);
  };

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    if (!token) return;
    setBusy(true);
    try {
      await fn();
      await refreshAll(token);
      onShowToast(successMsg);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[28px] bg-[#0B0D14] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Vesper Admin
            </h2>
            <p className="text-[11px] text-zinc-400">
              {overview
                ? `Revision #${overview.revision} · ${
                    overview.storage === 'neon' ? 'Neon PostgreSQL' : 'Local Store'
                  }${overview.firebaseRtdbConfigured ? ' + Firebase Bridge' : ''}`
                : 'Neon Backend & Realtime App Bridge'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {token && (
              <button
                type="button"
                disabled={loadingOverview}
                onClick={() => void refreshAll(token)}
                aria-label="Refresh overview"
                className="p-2 rounded-full text-zinc-300 hover:bg-white/10"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingOverview ? 'animate-spin' : ''}`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Console"
              className="p-2 rounded-full text-zinc-300 hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {!token ? (
          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{backgroundColor: `${accentColor}20`, color: accentColor}}
              >
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  {authStatus?.mode === 'unclaimed'
                    ? 'Claim Vesper Admin Passcode'
                    : 'Sign In to Vesper Admin'}
                </h3>
                <p className="text-xs text-zinc-400">
                  {authStatus?.mode === 'unclaimed'
                    ? 'Set your first-run admin passcode to lock control of updates, themes, and links.'
                    : 'Enter your admin passcode to manage Vesper Music.'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Admin passcode"
                className="w-full rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
              />
              {authStatus?.mode === 'unclaimed' && (
                <input
                  type="password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Confirm admin passcode"
                  className="w-full rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
              )}
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-2xl text-sm font-semibold text-[#080A10] disabled:opacity-60"
              style={{backgroundColor: accentColor}}
            >
              {authLoading
                ? 'Verifying...'
                : authStatus?.mode === 'unclaimed'
                  ? 'Claim Admin Access'
                  : 'Sign In'}
            </button>
          </form>
        ) : (
          <>
            <nav className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.08] overflow-x-auto shrink-0">
              {(
                [
                  {id: 'updates', label: 'Updates', icon: UploadCloud},
                  {id: 'themes', label: 'Themes', icon: Palette},
                  {id: 'notices', label: 'Notices & Links', icon: Megaphone},
                  {id: 'inbox', label: 'Inbox', icon: Bug},
                  {id: 'security', label: 'Security', icon: ShieldCheck},
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors"
                    style={
                      active
                        ? {backgroundColor: accentColor, color: '#09090B'}
                        : {
                            backgroundColor: 'rgba(255,255,255,0.06)',
                            color: '#d4d4d8',
                          }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* UPDATES TAB */}
              {tab === 'updates' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {updateForm.updateEnabled
                          ? updateForm.forceUpdate
                            ? 'Force Update Gate Active'
                            : 'Optional Update Prompt Active'
                          : 'Updates Disabled (All Versions Unlocked)'}
                      </div>
                      <div className="text-xs text-zinc-400">
                        Minimum supported version code: {updateForm.minSupportedVersionCode}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          async () => {
                            await cancelAdminUpdate(token);
                          },
                          'Update cancelled — all devices unlocked live.',
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Cancel Update</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3.5 py-2.5 text-xs text-white">
                      <span>Enable Update Gate</span>
                      <input
                        type="checkbox"
                        checked={updateForm.updateEnabled}
                        onChange={(e) =>
                          setUpdateForm({
                            ...updateForm,
                            updateEnabled: e.target.checked,
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between rounded-2xl bg-white/[0.04] px-3.5 py-2.5 text-xs text-white">
                      <span>Force Update (Server 426 Lock)</span>
                      <input
                        type="checkbox"
                        checked={updateForm.forceUpdate}
                        onChange={(e) =>
                          setUpdateForm({
                            ...updateForm,
                            forceUpdate: e.target.checked,
                          })
                        }
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        Latest Code
                      </label>
                      <input
                        type="number"
                        value={updateForm.latestVersionCode}
                        onChange={(e) =>
                          setUpdateForm({
                            ...updateForm,
                            latestVersionCode: Number(e.target.value) || 1,
                          })
                        }
                        className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        Version Name
                      </label>
                      <input
                        type="text"
                        value={updateForm.latestVersionName}
                        onChange={(e) =>
                          setUpdateForm({
                            ...updateForm,
                            latestVersionName: e.target.value,
                          })
                        }
                        className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">
                        Min Supported
                      </label>
                      <input
                        type="number"
                        value={updateForm.minSupportedVersionCode}
                        onChange={(e) =>
                          setUpdateForm({
                            ...updateForm,
                            minSupportedVersionCode: Number(e.target.value) || 1,
                          })
                        }
                        className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <input
                    type="url"
                    value={updateForm.apkDownloadUrl}
                    onChange={(e) =>
                      setUpdateForm({...updateForm, apkDownloadUrl: e.target.value})
                    }
                    placeholder="Official APK Download URL (https://...)"
                    className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={updateForm.apkSha256}
                    onChange={(e) =>
                      setUpdateForm({...updateForm, apkSha256: e.target.value})
                    }
                    placeholder="Optional APK SHA-256 checksum"
                    className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                  />

                  <textarea
                    rows={3}
                    value={updateForm.changelog}
                    onChange={(e) =>
                      setUpdateForm({...updateForm, changelog: e.target.value})
                    }
                    placeholder="Release notes / update message shown to users"
                    className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => {
                          await saveAdminUpdateConfig(token, updateForm);
                        },
                        'Update configuration saved and synced live.',
                      )
                    }
                    className="w-full py-2.5 rounded-2xl text-xs font-semibold text-[#080A10]"
                    style={{backgroundColor: accentColor}}
                  >
                    Save &amp; Push Update Config
                  </button>
                </div>
              )}

              {/* THEMES TAB */}
              {tab === 'themes' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-3">
                    <div className="text-xs font-semibold text-white">
                      {editingThemeId ? 'Edit Server Theme' : 'Publish New Server Theme'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={themeForm.name}
                        onChange={(e) =>
                          setThemeForm({...themeForm, name: e.target.value})
                        }
                        placeholder="Theme name (e.g., Velvet Gold)"
                        className="rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={themeForm.subtitle}
                        onChange={(e) =>
                          setThemeForm({...themeForm, subtitle: e.target.value})
                        }
                        placeholder="Subtitle"
                        className="rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {(
                        [
                          ['bgTop', 'Top'],
                          ['bgMid', 'Mid'],
                          ['bgBottom', 'Bottom'],
                          ['solidSurface', 'Card'],
                          ['accent', 'Accent'],
                          ['accentSecondary', 'Accent 2'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field} className="space-y-1">
                          <span className="block text-[10px] text-zinc-400">
                            {label}
                          </span>
                          <input
                            type="text"
                            value={themeForm[field]}
                            onChange={(e) =>
                              setThemeForm({...themeForm, [field]: e.target.value})
                            }
                            className="w-full rounded-lg bg-white/[0.06] px-2 py-1.5 text-[11px] font-mono text-white focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs text-zinc-300">
                        <input
                          type="checkbox"
                          checked={themeForm.isFullSolid}
                          onChange={(e) =>
                            setThemeForm({
                              ...themeForm,
                              isFullSolid: e.target.checked,
                            })
                          }
                        />
                        <span>Full Solid Surface</span>
                      </label>
                      <div className="flex items-center gap-2">
                        {editingThemeId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingThemeId(null);
                              setThemeForm({
                                slug: '',
                                name: '',
                                subtitle: 'Remote studio theme',
                                bgTop: '#121829',
                                bgMid: '#090C14',
                                bgBottom: '#05060A',
                                cardSurface: '#192033',
                                solidSurface: '#161C2C',
                                accent: '#E5A478',
                                accentSecondary: '#60A5FA',
                                isFullSolid: false,
                                enabled: true,
                                sortOrder: 0,
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white/10 text-xs text-zinc-200"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy || !themeForm.name.trim()}
                          onClick={() =>
                            void runAction(
                              async () => {
                                await saveAdminTheme(token, {
                                  ...themeForm,
                                  id: editingThemeId || undefined,
                                  slug:
                                    themeForm.slug ||
                                    themeForm.name
                                      .toLowerCase()
                                      .replace(/[^a-z0-9]+/g, '-'),
                                });
                                setEditingThemeId(null);
                                setThemeForm({
                                  ...themeForm,
                                  name: '',
                                  slug: '',
                                });
                              },
                              'Server theme published live.',
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#080A10]"
                          style={{backgroundColor: accentColor}}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{editingThemeId ? 'Update Theme' : 'Publish Theme'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {(overview?.remoteThemes || []).map((th) => (
                      <div
                        key={th.id}
                        className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg shrink-0 border border-white/15"
                            style={{
                              background: `linear-gradient(135deg, ${th.bgTop}, ${th.accent})`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {th.name} {!th.enabled && '(Hidden)'}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {th.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await saveAdminTheme(token, {
                                    ...th,
                                    enabled: !th.enabled,
                                  });
                                },
                                th.enabled ? 'Theme hidden.' : 'Theme enabled.',
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-white/[0.08] text-[11px] text-zinc-200"
                          >
                            {th.enabled ? 'Hide' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingThemeId(th.id);
                              setThemeForm({
                                slug: th.slug,
                                name: th.name,
                                subtitle: th.subtitle,
                                bgTop: th.bgTop,
                                bgMid: th.bgMid,
                                bgBottom: th.bgBottom,
                                cardSurface: th.cardSurface,
                                solidSurface: th.solidSurface,
                                accent: th.accent,
                                accentSecondary: th.accentSecondary,
                                isFullSolid: th.isFullSolid,
                                enabled: th.enabled,
                                sortOrder: th.sortOrder,
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/[0.08] text-[11px] text-zinc-200"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(
                                async () => {
                                  await deleteAdminTheme(token, th.id);
                                },
                                'Theme deleted.',
                              )
                            }
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* NOTICES & LINKS TAB */}
              {tab === 'notices' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-3">
                    <div className="text-xs font-semibold text-white">
                      {editingNoticeId ? 'Edit Launch Notice' : 'Post Launch Notice'}
                    </div>
                    <input
                      type="text"
                      value={noticeForm.title}
                      onChange={(e) =>
                        setNoticeForm({...noticeForm, title: e.target.value})
                      }
                      placeholder="Notice title"
                      className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={noticeForm.message}
                      onChange={(e) =>
                        setNoticeForm({...noticeForm, message: e.target.value})
                      }
                      placeholder="Message shown on Vesper Music Home screen"
                      className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={noticeForm.severity}
                        onChange={(e) =>
                          setNoticeForm({
                            ...noticeForm,
                            severity: e.target.value as Announcement['severity'],
                          })
                        }
                        className="rounded-xl bg-[#161A26] px-2.5 py-2 text-xs text-white focus:outline-none"
                      >
                        <option value="info">Info</option>
                        <option value="release">Release</option>
                        <option value="warning">Warning</option>
                      </select>
                      <input
                        type="text"
                        value={noticeForm.ctaLabel}
                        onChange={(e) =>
                          setNoticeForm({...noticeForm, ctaLabel: e.target.value})
                        }
                        placeholder="CTA Label"
                        className="rounded-xl bg-white/[0.06] px-2.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                      />
                      <input
                        type="url"
                        value={noticeForm.ctaUrl}
                        onChange={(e) =>
                          setNoticeForm({...noticeForm, ctaUrl: e.target.value})
                        }
                        placeholder="CTA URL"
                        className="rounded-xl bg-white/[0.06] px-2.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={
                        busy ||
                        !noticeForm.title.trim() ||
                        !noticeForm.message.trim()
                      }
                      onClick={() =>
                        void runAction(
                          async () => {
                            await saveAdminAnnouncement(token, {
                              ...noticeForm,
                              id: editingNoticeId || undefined,
                            });
                            setEditingNoticeId(null);
                            setNoticeForm({
                              title: '',
                              message: '',
                              severity: 'info',
                              ctaLabel: '',
                              ctaUrl: '',
                              dismissible: true,
                              active: true,
                            });
                          },
                          'Announcement published live.',
                        )
                      }
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-[#080A10]"
                      style={{backgroundColor: accentColor}}
                    >
                      {editingNoticeId ? 'Update Notice' : 'Publish Notice'}
                    </button>
                  </div>

                  {(overview?.announcements || []).map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {a.title} {!a.active && '(Inactive)'}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {a.message}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoticeId(a.id);
                            setNoticeForm({
                              title: a.title,
                              message: a.message,
                              severity: a.severity,
                              ctaLabel: a.ctaLabel,
                              ctaUrl: a.ctaUrl,
                              dismissible: a.dismissible,
                              active: a.active,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.08] text-[11px] text-zinc-200"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(
                              async () => {
                                await deleteAdminAnnouncement(token, a.id);
                              },
                              'Announcement deleted.',
                            )
                          }
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Link2 className="w-4 h-4" style={{color: accentColor}} />
                      <span>App &amp; Contact Links</span>
                    </div>
                    {(
                      [
                        ['rateAppUrl', 'Rate / Store URL'],
                        ['shareAppText', 'Share App Message'],
                        ['shareAppUrl', 'Share App URL'],
                        ['telegramUrl', 'Telegram URL'],
                        ['whatsappUrl', 'WhatsApp URL'],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          {label}
                        </label>
                        <input
                          type="text"
                          value={linksForm[field]}
                          onChange={(e) =>
                            setLinksForm({...linksForm, [field]: e.target.value})
                          }
                          className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          async () => {
                            await saveAdminLinks(token, linksForm);
                          },
                          'App links updated live.',
                        )
                      }
                      className="w-full py-2.5 rounded-xl text-xs font-semibold text-[#080A10]"
                      style={{backgroundColor: accentColor}}
                    >
                      Save App &amp; Contact Links
                    </button>
                  </div>
                </div>
              )}

              {/* INBOX TAB */}
              {tab === 'inbox' && (
                <div className="space-y-4">
                  <div className="text-xs font-semibold text-white flex items-center gap-2">
                    <Bug className="w-4 h-4" style={{color: accentColor}} />
                    <span>Crash Logs ({overview?.crashReports.length || 0})</span>
                  </div>
                  {(overview?.crashReports || []).length === 0 ? (
                    <div className="text-xs text-zinc-400">No crash reports logged.</div>
                  ) : (
                    overview?.crashReports.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl bg-white/[0.04] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">
                            v{c.appVersion} · {c.deviceModel} (Android {c.androidVersion})
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await setAdminCrashResolved(token, c.id, !c.resolved);
                                  },
                                  c.resolved ? 'Reopened crash.' : 'Marked resolved.',
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-zinc-200"
                            >
                              {c.resolved ? 'Resolved' : 'Resolve'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await deleteAdminCrash(token, c.id);
                                  },
                                  'Crash deleted.',
                                )
                              }
                              className="p-1 text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <pre className="text-[10px] font-mono text-zinc-400 max-h-24 overflow-auto whitespace-pre-wrap">
                          {c.stackTrace}
                        </pre>
                      </div>
                    ))
                  )}

                  <div className="text-xs font-semibold text-white flex items-center gap-2 pt-2">
                    <MessageSquare className="w-4 h-4" style={{color: accentColor}} />
                    <span>User Feedback ({overview?.feedback.length || 0})</span>
                  </div>
                  {(overview?.feedback || []).length === 0 ? (
                    <div className="text-xs text-zinc-400">No user feedback yet.</div>
                  ) : (
                    overview?.feedback.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-2xl bg-white/[0.04] p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">
                            {f.senderName} ({f.category}) · {f.status}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await setAdminFeedbackStatus(
                                      token,
                                      f.id,
                                      f.status === 'resolved' ? 'reviewed' : 'resolved',
                                    );
                                  },
                                  'Feedback status updated.',
                                )
                              }
                              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-zinc-200"
                            >
                              <CheckCircle2 className="w-3 h-3 inline mr-1" />
                              {f.status === 'resolved' ? 'Reopen' : 'Resolve'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await deleteAdminFeedback(token, f.id);
                                  },
                                  'Feedback deleted.',
                                )
                              }
                              className="p-1 text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-300">{f.message}</p>
                        {f.contact && (
                          <div className="text-[11px] text-zinc-500">
                            Contact: {f.contact}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* SECURITY TAB */}
              {tab === 'security' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Backend Storage &amp; Bridge
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Primary DB:{' '}
                        {overview?.storage === 'neon'
                          ? 'Neon PostgreSQL'
                          : 'Local Preview Store'}{' '}
                        · Firebase Bridge:{' '}
                        {overview?.firebaseRtdbConfigured ? 'Connected' : 'Pending Secret'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold text-zinc-200"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">
                      Recent Audit Trail
                    </div>
                    {(overview?.auditLogs || []).map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl bg-white/[0.03] px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span
                            className="font-semibold mr-2"
                            style={{color: accentColor}}
                          >
                            {log.action}
                          </span>
                          <span className="text-zinc-300">{log.summary}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
