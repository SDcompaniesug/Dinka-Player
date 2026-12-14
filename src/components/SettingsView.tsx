import React, {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  AudioLines,
  CheckCircle2,
  ChevronRight,
  Disc3,
  FolderOpen,
  History,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Info,
  MessageSquare,
  Music,
  Palette,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Waves,
} from 'lucide-react';
import {DEFAULT_APP_LINKS, submitUserFeedback} from '../lib/backendApi';
import {THEME_OPTIONS} from '../lib/themeEngine';
import type {
  AppLinksConfig,
  AudioEngineSettings,
  RemoteTheme,
} from '../types/audio';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  settings: AudioEngineSettings;
  hasCustomWallpaper: boolean;
  isScanning: boolean;
  accentColor: string;
  isGlass: boolean;
  solidSurfaceColor: string;
  remoteThemes?: RemoteTheme[];
  appLinks?: AppLinksConfig;
  onUpdateSettings: (next: AudioEngineSettings) => void;
  onSelectWallpaperFile: (file: File) => void;
  onClearWallpaper: () => void;
  onRescanLibrary: () => void;
  onShowToast: (msg: string) => void;
  onOpenAdminConsole?: () => void;
  onBack: () => void;
}

type InfoDialogKind = 'about' | 'privacy' | null;

const SettingsExpressiveSlider: React.FC<{
  value: number;
  min: number;
  max: number;
  step?: number;
  dots?: number;
  accentColor: string;
  ariaLabel: string;
  onChange: (val: number) => void;
}> = ({
  value,
  min,
  max,
  step = 1,
  dots = 18,
  accentColor,
  ariaLabel,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const span = Math.max(0.0001, max - min);
  const pct = Math.min(100, Math.max(0, ((value - min) / span) * 100));

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 4;
    const usable = Math.max(1, rect.width - pad * 2);
    const frac = Math.min(1, Math.max(0, (clientX - rect.left - pad) / usable));
    const raw = min + frac * span;
    const snapped = Math.min(max, Math.max(min, Math.round(raw / step) * step));
    onChange(snapped);
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        updateFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      className="relative w-full h-9 flex items-center cursor-pointer touch-none select-none"
    >
      {/* Left Active Capsule */}
      <div
        className="h-3.5 rounded-full transition-none"
        style={{
          width: `calc(${pct}% - 6px)`,
          minWidth: pct > 3 ? '8px' : '0px',
          backgroundColor: accentColor,
        }}
      />

      {/* Right Inactive Soft Tinted Capsule */}
      <div
        className="h-3.5 rounded-full ml-auto transition-none"
        style={{
          width: `calc(${100 - pct}% - 6px)`,
          minWidth: pct < 97 ? '8px' : '0px',
          backgroundColor: `${accentColor}38`,
        }}
      />

      {/* Evenly Spaced Dots Across Active & Inactive Tracks */}
      <div className="pointer-events-none absolute inset-x-1.5 flex items-center justify-between">
        {Array.from({length: dots}).map((_, idx) => {
          const dotPct = (idx / Math.max(1, dots - 1)) * 100;
          const distFromThumb = Math.abs(dotPct - pct);
          if (distFromThumb < 3.5) {
            return <span key={idx} className="w-1 h-1 opacity-0" />;
          }
          const isBefore = dotPct < pct;
          return (
            <span
              key={idx}
              className="w-1 h-1 rounded-full"
              style={{
                backgroundColor: isBefore
                  ? 'rgba(11, 13, 20, 0.45)'
                  : `${accentColor}D9`,
              }}
            />
          );
        })}
      </div>

      {/* Vertical Pill Thumb */}
      <div
        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1 h-8 rounded-full"
        style={{
          left: `calc(${pct}% * 0.98 + 1%)`,
          backgroundColor: accentColor,
        }}
      />
    </div>
  );
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  hasCustomWallpaper,
  isScanning,
  accentColor,
  isGlass,
  solidSurfaceColor,
  remoteThemes = [],
  appLinks = DEFAULT_APP_LINKS,
  onUpdateSettings,
  onSelectWallpaperFile,
  onClearWallpaper,
  onRescanLibrary,
  onShowToast,
  onOpenAdminConsole,
  onBack,
}) => {
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const [infoModal, setInfoModal] = useState<InfoDialogKind>(null);
  const [themeDialogOpen, setThemeDialogOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [fbName, setFbName] = useState('');
  const [fbContact, setFbContact] = useState('');
  const [fbCategory, setFbCategory] = useState<'general' | 'bug' | 'feature'>('general');
  const [fbMessage, setFbMessage] = useState('');
  const [fbSending, setFbSending] = useState(false);

  const enabledRemoteThemes = remoteThemes.filter((t) => t.enabled);
  const activeRemoteTheme = enabledRemoteThemes.find(
    (t) => t.id === settings.remoteThemeId,
  );
  const activeThemeLabel =
    activeRemoteTheme?.name ??
    THEME_OPTIONS.find((t) => t.id === settings.themeStyle)?.label ??
    'Pitch Black';

  const dialogBg = isGlass ? 'rgba(22, 29, 48, 0.92)' : solidSurfaceColor;

  const handleShareApp = async () => {
    const shareText = `${appLinks.shareAppText} ${appLinks.shareAppUrl}`.trim();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Vesper Music',
          text: appLinks.shareAppText,
          url: appLinks.shareAppUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      onShowToast('Share link copied to clipboard.');
    } catch {
      onShowToast('Vesper Music by AndroidCus.');
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fbMessage.trim().length < 3) {
      onShowToast('Please write at least 3 characters.');
      return;
    }
    setFbSending(true);
    const result = await submitUserFeedback({
      senderName: fbName.trim() || 'Vesper User',
      contact: fbContact.trim(),
      category: fbCategory,
      message: fbMessage.trim(),
    });
    setFbSending(false);
    if (result.ok) {
      setFbMessage('');
      setFeedbackOpen(false);
      onShowToast('Feedback sent to AndroidCus.');
    } else {
      onShowToast(result.error || 'Could not send feedback.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-2xl mx-auto w-full pt-safe pb-safe">
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectWallpaperFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      <header className="flex items-center gap-2 px-4 h-14 sticky top-0 z-20 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 -ml-1 flex items-center justify-center rounded-full text-zinc-100 hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-xl font-semibold text-white">
          Settings
        </h1>
      </header>

      {/* Borderless, flat Android-native Settings layout without boxed section wrappers */}
      <div className="px-5 pb-14 space-y-6">
        {/* Themes & Appearance */}
        <section className="space-y-1.5 pt-2">
          <h2
            className="text-xs font-semibold tracking-wide pb-1"
            style={{color: accentColor}}
          >
            Themes &amp; Appearance
          </h2>

          <button
            type="button"
            onClick={() => setThemeDialogOpen(true)}
            className="w-full flex items-center gap-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors"
          >
            <Palette className="w-4 h-4 shrink-0" style={{color: accentColor}} />
            <div className="flex-1 text-left min-w-0">
              <div className="text-sm font-medium text-white truncate">Theme</div>
              <div className="text-xs text-zinc-400 truncate">
                Choose app look and surface
              </div>
            </div>
            <span className="text-xs text-zinc-400">{activeThemeLabel}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <Palette
                className="w-4 h-4 shrink-0"
                style={{color: accentColor}}
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-white truncate">
                  Dynamic Wallpaper &amp; Art Colors
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  Match accents to album artwork
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.dynamicColorsEnabled}
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  dynamicColorsEnabled: !settings.dynamicColorsEnabled,
                })
              }
              className="w-12 h-7 rounded-full p-1 transition-colors shrink-0"
              style={{
                backgroundColor: settings.dynamicColorsEnabled
                  ? accentColor
                  : 'rgba(255,255,255,0.18)',
              }}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#0B0D14] transition-transform ${
                  settings.dynamicColorsEnabled ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* Custom Gallery Wallpaper */}
        <section className="space-y-3">
          <h2
            className="text-xs font-semibold tracking-wide"
            style={{color: accentColor}}
          >
            Custom Gallery Wallpaper
          </h2>

          <div className="flex items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-3.5 min-w-0">
              <ImageIcon
                className="w-4 h-4 shrink-0"
                style={{color: accentColor}}
              />
              <div className="min-w-0">
                <div className="text-sm font-medium text-white truncate">
                  Choose Wallpaper
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {hasCustomWallpaper
                    ? 'Custom background enabled'
                    : 'Pick image from your gallery'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hasCustomWallpaper}
              onClick={() => {
                if (hasCustomWallpaper) {
                  onClearWallpaper();
                } else {
                  wallpaperInputRef.current?.click();
                }
              }}
              className="w-12 h-7 rounded-full p-1 transition-colors shrink-0"
              style={{
                backgroundColor: hasCustomWallpaper
                  ? accentColor
                  : 'rgba(255,255,255,0.18)',
              }}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#0B0D14] transition-transform ${
                  hasCustomWallpaper ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          {hasCustomWallpaper && (
            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Wallpaper Blur</span>
                  <span className="font-mono-nums">
                    {settings.wallpaperBlur}px
                  </span>
                </div>
                <SettingsExpressiveSlider
                  value={settings.wallpaperBlur}
                  min={0}
                  max={40}
                  step={1}
                  dots={18}
                  accentColor={accentColor}
                  ariaLabel="Wallpaper Blur"
                  onChange={(val) =>
                    onUpdateSettings({...settings, wallpaperBlur: val})
                  }
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Background Dim</span>
                  <span className="font-mono-nums">
                    {Math.round(settings.wallpaperDim * 100)}%
                  </span>
                </div>
                <SettingsExpressiveSlider
                  value={Math.round(settings.wallpaperDim * 100)}
                  min={20}
                  max={85}
                  step={1}
                  dots={18}
                  accentColor={accentColor}
                  ariaLabel="Background Dim"
                  onChange={(val) =>
                    onUpdateSettings({...settings, wallpaperDim: val / 100})
                  }
                />
              </div>
            </div>
          )}
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* Playback & Player */}
        <section className="space-y-2.5">
          <h2
            className="text-xs font-semibold tracking-wide pb-1"
            style={{color: accentColor}}
          >
            Playback &amp; Player
          </h2>

          <div className="space-y-1.5 py-1">
            <div className="flex items-center justify-between text-sm font-medium text-white">
              <div className="flex items-center gap-3.5">
                <ArrowLeftRight
                  className="w-4 h-4 shrink-0"
                  style={{color: accentColor}}
                />
                <span>Seamless Crossfade</span>
              </div>
              <span
                className="font-mono-nums text-xs"
                style={{color: accentColor}}
              >
                {settings.crossfadeSeconds === 0
                  ? 'Off'
                  : `${settings.crossfadeSeconds}s`}
              </span>
            </div>
            <SettingsExpressiveSlider
              value={settings.crossfadeSeconds}
              min={0}
              max={12}
              step={1}
              dots={13}
              accentColor={accentColor}
              ariaLabel="Seamless Crossfade"
              onChange={(val) =>
                onUpdateSettings({...settings, crossfadeSeconds: val})
              }
            />
          </div>

          {[
            {
              title: 'Mini Player',
              subtitle: 'Show bottom player bar on library',
              icon: Music,
              checked: settings.miniPlayerEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  miniPlayerEnabled: !settings.miniPlayerEnabled,
                }),
            },
            {
              title: 'Live Audio Visualizer',
              subtitle: 'Show animated spectrum on Home',
              icon: AudioLines,
              checked: settings.visualizerEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  visualizerEnabled: !settings.visualizerEnabled,
                }),
            },
            {
              title: 'Wave Progress Bar',
              subtitle: 'Animated wave seekbar in player',
              icon: Waves,
              checked: settings.waveProgressEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  waveProgressEnabled: !settings.waveProgressEnabled,
                }),
            },
            {
              title: 'Rotating Artwork',
              subtitle: 'Spin artwork disc while playing',
              icon: Disc3,
              checked: settings.artworkRotationEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  artworkRotationEnabled: !settings.artworkRotationEnabled,
                }),
            },
            {
              title: 'Gapless Transitions',
              subtitle: 'Play album tracks without pauses',
              icon: InfinityIcon,
              checked: settings.gaplessEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  gaplessEnabled: !settings.gaplessEnabled,
                }),
            },
            {
              title: 'Resume Last Track on Launch',
              subtitle: 'Continue from where you stopped',
              icon: History,
              checked: settings.resumeOnLaunch,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  resumeOnLaunch: !settings.resumeOnLaunch,
                }),
            },
          ].map((row) => {
            const RowIcon = row.icon;
            return (
              <div
                key={row.title}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <RowIcon
                    className="w-4 h-4 shrink-0"
                    style={{color: accentColor}}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {row.title}
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {row.subtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.checked}
                  onClick={row.toggle}
                  className="w-12 h-7 rounded-full p-1 transition-colors shrink-0"
                  style={{
                    backgroundColor: row.checked
                      ? accentColor
                      : 'rgba(255,255,255,0.18)',
                  }}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#0B0D14] transition-transform ${
                      row.checked ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* Library & Storage (No slider/progress line, no subtext) */}
        <section className="space-y-3">
          <h2
            className="text-xs font-semibold tracking-wide"
            style={{color: accentColor}}
          >
            Library &amp; Storage
          </h2>

          <button
            type="button"
            disabled={isScanning}
            onClick={onRescanLibrary}
            className="w-full flex items-center gap-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors text-left"
          >
            <FolderOpen className="w-4 h-4 shrink-0" style={{color: accentColor}} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-white truncate">
                {isScanning ? 'Scanning...' : 'Rescan Audio Library'}
              </div>
              <div className="text-xs text-zinc-400 truncate">
                Refresh songs, folders, and tags
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          <OfflineIndicator />
          <PWAInstallButton />
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* App & Info with left icons, simple subtexts + small right chevron */}
        <section className="space-y-1">
          <h2
            className="text-xs font-semibold tracking-wide pb-1"
            style={{color: accentColor}}
          >
            App &amp; Info
          </h2>

          {[
            {
              id: 'about',
              label: 'About',
              subtitle: 'Version 2.0.0 · Developer AndroidCus',
              icon: Info,
              onClick: () => setInfoModal('about'),
            },
            {
              id: 'privacy',
              label: 'Privacy & Policy',
              subtitle: 'Offline playback & local data',
              icon: ShieldCheck,
              onClick: () => setInfoModal('privacy'),
            },
            {
              id: 'rate',
              label: 'Rate App',
              subtitle: 'Support Vesper Music on store',
              icon: Star,
              onClick: () => {
                const a = document.createElement('a');
                a.href = appLinks.rateAppUrl;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.click();
              },
            },
            {
              id: 'share',
              label: 'Share App',
              subtitle: 'Send app link to friends',
              icon: Share2,
              onClick: () => void handleShareApp(),
            },
            {
              id: 'feedback',
              label: 'Send Feedback',
              subtitle: 'Report bugs or request features',
              icon: MessageSquare,
              onClick: () => setFeedbackOpen(true),
            },
            ...(onOpenAdminConsole
              ? [
                  {
                    id: 'admin',
                    label: 'Vesper Admin Console',
                    subtitle: 'Manage updates, themes, notices & inbox',
                    icon: SlidersHorizontal,
                    onClick: onOpenAdminConsole,
                  },
                ]
              : []),
          ].map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="w-full flex items-center gap-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors"
              >
                <IconComp
                  className="w-4 h-4 shrink-0"
                  style={{color: accentColor}}
                />
                <div className="flex-1 text-left min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {item.label}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {item.subtitle}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            );
          })}
        </section>
      </div>

      {/* Centered Theme & Appearance AlertDialog styled like About */}
      {themeDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6"
          onClick={() => setThemeDialogOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-[28px] p-6 shadow-2xl"
            style={{backgroundColor: dialogBg}}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-xl font-semibold text-white leading-snug">
                Theme &amp; Appearance
              </h3>
              <p
                className="mt-0.5 text-xs font-medium"
                style={{color: accentColor}}
              >
                {THEME_OPTIONS.length + enabledRemoteThemes.length} visual styles · {activeThemeLabel}
              </p>
            </div>

            <div className="mt-4 max-h-[60vh] overflow-y-auto space-y-1.5 pr-1">
              {enabledRemoteThemes.length > 0 && (
                <div className="pb-2 space-y-1.5">
                  <div
                    className="px-2 text-[11px] font-semibold uppercase tracking-wider"
                    style={{color: accentColor}}
                  >
                    Published Server Themes
                  </div>
                  {enabledRemoteThemes.map((rt) => {
                    const selected = settings.remoteThemeId === rt.id;
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({...settings, remoteThemeId: rt.id});
                          setThemeDialogOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-colors"
                        style={
                          selected
                            ? {backgroundColor: `${accentColor}24`}
                            : undefined
                        }
                      >
                        <span
                          className="w-7 h-7 rounded-lg shrink-0 border border-white/15"
                          style={{
                            background: `linear-gradient(135deg, ${rt.bgTop}, ${rt.accent})`,
                          }}
                        />
                        <span className="flex-1 min-w-0">
                          <span
                            className="block text-sm truncate"
                            style={{
                              color: selected ? accentColor : '#ffffff',
                              fontWeight: selected ? 600 : 500,
                            }}
                          >
                            {rt.name}
                          </span>
                          <span className="block text-[11px] text-zinc-400 truncate">
                            {rt.subtitle}
                          </span>
                        </span>
                        {selected && (
                          <CheckCircle2
                            className="w-5 h-5 shrink-0"
                            style={{color: accentColor}}
                          />
                        )}
                      </button>
                    );
                  })}
                  <div className="border-t border-white/[0.08] pt-1" />
                </div>
              )}

              {THEME_OPTIONS.map((opt) => {
                const selected =
                  !settings.remoteThemeId && settings.themeStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({
                        ...settings,
                        themeStyle: opt.id,
                        remoteThemeId: null,
                      });
                      setThemeDialogOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-colors"
                    style={
                      selected ? {backgroundColor: `${accentColor}24`} : undefined
                    }
                  >
                    <span
                      className="w-7 h-7 rounded-lg shrink-0"
                      style={{
                        background: opt.previewMid
                          ? `linear-gradient(180deg, ${opt.previewTop}, ${opt.previewMid}, ${opt.previewBottom})`
                          : `linear-gradient(135deg, ${opt.previewTop}, ${opt.previewBottom})`,
                      }}
                    />
                    <span className="flex-1 min-w-0">
                      <span
                        className="block text-sm truncate"
                        style={{
                          color: selected ? accentColor : '#ffffff',
                          fontWeight: selected ? 600 : 500,
                        }}
                      >
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-zinc-400 truncate">
                        {opt.subtitle}
                      </span>
                    </span>
                    {selected && (
                      <CheckCircle2
                        className="w-5 h-5 shrink-0"
                        style={{color: accentColor}}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setThemeDialogOpen(false)}
                className="px-4 py-1.5 rounded-full text-sm font-semibold hover:bg-white/5 transition-colors"
                style={{color: accentColor}}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Centered Material 3 Info Dialogs */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="w-full max-w-[350px] rounded-[28px] p-6 shadow-2xl"
            style={{backgroundColor: dialogBg}}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-xl font-semibold text-white leading-snug">
                {infoModal === 'about'
                  ? 'About Vesper Music'
                  : 'Privacy & Policy'}
              </h3>
              <p
                className="mt-0.5 text-xs font-medium"
                style={{color: accentColor}}
              >
                {infoModal === 'about'
                  ? 'Version 2.0.0 · Developer: AndroidCus'
                  : '100% Offline · Zero Data Collection'}
              </p>
            </div>

            <div className="mt-4 max-h-[68vh] overflow-y-auto space-y-3.5 text-[13px] text-zinc-300 leading-relaxed pr-1">
              {infoModal === 'about' ? (
                <>
                  <p className="text-zinc-200">
                    Vesper Music is engineered for studio-grade local audio
                    playback directly on your device—combining bit-accurate
                    decoding with a distraction-free listening environment.
                  </p>
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      Audio Engine &amp; Formats
                    </div>
                    <p>
                      Gapless playback, seamless crossfade, speed control, and
                      full support for FLAC, ALAC, WAV, AIFF, OPUS, OGG, M4A,
                      AAC, and MP3.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      Personalization &amp; Lyrics
                    </div>
                    <p>
                      Includes synced .lrc lyrics, live waveform visuals,
                      adaptive artwork colors, custom wallpapers, and Pure
                      Glassic styling.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.06] p-3 space-y-2">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      Developer
                    </div>
                    <div className="text-sm font-medium text-white">
                      AndroidCus · @androidcus
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <a
                        href={appLinks.telegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-xs font-medium text-white transition-colors"
                      >
                        Telegram
                      </a>
                      <a
                        href={appLinks.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#25D366]/20 hover:bg-[#25D366]/30 text-xs font-medium text-white transition-colors"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-zinc-200">
                    Your music library belongs exclusively to you. Vesper Music
                    operates completely offline and never transmits audio files,
                    metadata, or usage activity to external servers.
                  </p>
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      Storage &amp; Media Access
                    </div>
                    <p>
                      Used strictly on-device to scan local songs, read embedded
                      album art, load synced .lrc lyrics, and apply your chosen
                      gallery wallpaper.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      Notifications Permission
                    </div>
                    <p>
                      Used exclusively to display system media controls on your
                      lock screen and notification shade during background
                      playback.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div
                      className="text-xs font-semibold"
                      style={{color: accentColor}}
                    >
                      No Tracking or Ads
                    </div>
                    <p>
                      Vesper Music contains zero advertisements, zero
                      third-party analytics SDKs, and stores all playlists,
                      favorites, and preferences locally on your phone.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="px-4 py-2 rounded-full text-sm font-semibold hover:bg-white/5 transition-colors"
                style={{color: accentColor}}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Feedback Modal */}
      {feedbackOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6"
          onClick={() => setFeedbackOpen(false)}
        >
          <form
            onSubmit={handleSubmitFeedback}
            className="w-full max-w-[360px] rounded-[28px] p-6 shadow-2xl space-y-3"
            style={{backgroundColor: dialogBg}}
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Send Feedback
              </h3>
              <p className="text-xs text-zinc-400">
                Delivered directly to AndroidCus in Vesper Admin
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['general', 'bug', 'feature'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFbCategory(cat)}
                  className="py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors"
                  style={
                    fbCategory === cat
                      ? {backgroundColor: accentColor, color: '#09090B'}
                      : {backgroundColor: 'rgba(255,255,255,0.08)', color: '#d4d4d8'}
                  }
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={fbName}
              onChange={(e) => setFbName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <input
              type="text"
              value={fbContact}
              onChange={(e) => setFbContact(e.target.value)}
              placeholder="Telegram / email (optional)"
              className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <textarea
              rows={3}
              value={fbMessage}
              onChange={(e) => setFbMessage(e.target.value)}
              placeholder="Describe your idea or issue..."
              className="w-full rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="px-3.5 py-2 rounded-full text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={fbSending}
                className="px-4 py-2 rounded-full text-xs font-semibold text-[#080A10] disabled:opacity-60"
                style={{backgroundColor: accentColor}}
              >
                {fbSending ? 'Sending...' : 'Submit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
