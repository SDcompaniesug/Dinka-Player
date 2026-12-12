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
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  Waves,
} from 'lucide-react';
import {THEME_OPTIONS} from '../lib/themeEngine';
import type {AudioEngineSettings} from '../types/audio';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  settings: AudioEngineSettings;
  hasCustomWallpaper: boolean;
  isScanning: boolean;
  accentColor: string;
  isGlass: boolean;
  solidSurfaceColor: string;
  onUpdateSettings: (next: AudioEngineSettings) => void;
  onSelectWallpaperFile: (file: File) => void;
  onClearWallpaper: () => void;
  onRescanLibrary: () => void;
  onClearOfflineCache: () => void;
  onShowToast: (msg: string) => void;
  onBack: () => void;
}

type InfoDialogKind = 'about' | 'privacy' | 'rate' | 'share' | null;

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  hasCustomWallpaper,
  isScanning,
  accentColor,
  isGlass,
  solidSurfaceColor,
  onUpdateSettings,
  onSelectWallpaperFile,
  onClearWallpaper,
  onRescanLibrary,
  onClearOfflineCache,
  onShowToast,
  onBack,
}) => {
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const [infoModal, setInfoModal] = useState<InfoDialogKind>(null);
  const [themeDialogOpen, setThemeDialogOpen] = useState(false);

  const activeThemeLabel =
    THEME_OPTIONS.find((t) => t.id === settings.themeStyle)?.label ?? 'Obsidian Dark';

  const dialogBg = isGlass ? 'rgba(22, 29, 48, 0.92)' : solidSurfaceColor;

  const handleShareApp = async () => {
    const shareText =
      'Listen to lossless offline audio with Vesper Music! Contact developer: https://t.me/androidcus';
    if (navigator.share) {
      try {
        await navigator.share({title: 'Vesper Music', text: shareText});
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
            className="w-full flex items-center gap-3.5 py-3 rounded-xl text-sm font-medium text-white hover:bg-white/[0.06] transition-colors"
          >
            <Palette className="w-4 h-4 shrink-0" style={{color: accentColor}} />
            <span className="flex-1 text-left">Theme</span>
            <span className="text-xs text-zinc-400">{activeThemeLabel}</span>
            <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
          </button>

          <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <Palette
                className="w-4 h-4 shrink-0"
                style={{color: accentColor}}
              />
              <span className="text-sm font-medium text-white truncate">
                Dynamic Wallpaper &amp; Art Colors
              </span>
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

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90"
              style={{backgroundColor: accentColor}}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Choose from Gallery</span>
            </button>

            {hasCustomWallpaper && (
              <button
                type="button"
                onClick={onClearWallpaper}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/10 text-sm font-medium text-zinc-200 hover:bg-white/15 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {hasCustomWallpaper && (
            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Wallpaper Blur</span>
                  <span className="font-mono-nums">
                    {settings.wallpaperBlur}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={settings.wallpaperBlur}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      wallpaperBlur: Number(e.target.value),
                    })
                  }
                  className="studio-range w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Background Dim</span>
                  <span className="font-mono-nums">
                    {Math.round(settings.wallpaperDim * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={85}
                  value={Math.round(settings.wallpaperDim * 100)}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      wallpaperDim: Number(e.target.value) / 100,
                    })
                  }
                  className="studio-range w-full"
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
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={settings.crossfadeSeconds}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  crossfadeSeconds: Number(e.target.value),
                })
              }
              className="studio-range w-full"
            />
          </div>

          {[
            {
              title: 'Live Audio Visualizer',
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
                  <span className="text-sm font-medium text-white truncate">
                    {row.title}
                  </span>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isScanning}
              onClick={onRescanLibrary}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.11] text-sm font-medium text-white transition-colors"
            >
              <FolderOpen className="w-4 h-4" style={{color: accentColor}} />
              <span>{isScanning ? 'Scanning...' : 'Rescan Audio Library'}</span>
            </button>

            <button
              type="button"
              onClick={onClearOfflineCache}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.07] text-sm font-medium text-zinc-200 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Offline Cache</span>
            </button>
          </div>

          <OfflineIndicator />
          <PWAInstallButton />
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* App & Info with left icons + small right chevron */}
        <section className="space-y-1">
          <h2
            className="text-xs font-semibold tracking-wide pb-1"
            style={{color: accentColor}}
          >
            App &amp; Info
          </h2>

          {[
            {id: 'about' as const, label: 'About', icon: Info},
            {id: 'privacy' as const, label: 'Privacy & Policy', icon: ShieldCheck},
            {id: 'rate' as const, label: 'Rate App', icon: Star},
            {id: 'share' as const, label: 'Share App', icon: Share2},
          ].map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setInfoModal(item.id)}
                className="w-full flex items-center gap-3.5 py-3 rounded-xl text-sm font-medium text-white hover:bg-white/[0.06] transition-colors"
              >
                <IconComp
                  className="w-4 h-4 shrink-0"
                  style={{color: accentColor}}
                />
                <span className="flex-1 text-left">{item.label}</span>
                <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            );
          })}
        </section>

        <div className="border-t border-white/[0.08]" />

        {/* Developer Credits with Real Vector Icons */}
        <section className="space-y-3">
          <h2
            className="text-xs font-semibold tracking-wide"
            style={{color: accentColor}}
          >
            Developer Credits
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <a
              href="https://t.me/androidcus"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl bg-[#229ED9]/20 hover:bg-[#229ED9]/30 transition-colors text-sm font-medium text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 fill-[#38BDF8] shrink-0"
                aria-hidden="true"
              >
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              <span>Telegram</span>
            </a>

            <a
              href="https://wa.me/+256708562567"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl bg-[#25D366]/20 hover:bg-[#25D366]/30 transition-colors text-sm font-medium text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 fill-[#4ADE80] shrink-0"
                aria-hidden="true"
              >
                <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.782 14.125c-.25.703-1.438 1.344-2 1.422-.531.078-1.203.109-1.938-.125-.453-.141-1.031-.328-1.781-.656-3.125-1.344-5.172-4.5-5.328-4.703-.156-.203-1.266-1.688-1.266-3.219 0-1.531.797-2.281 1.078-2.594.281-.313.625-.391.828-.391.203 0 .406 0 .594.016.188.016.438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.156.328-.313.5-.156.172-.328.391-.469.531-.156.156-.313.328-.141.641.172.313.781 1.281 1.672 2.078 1.156 1.031 2.125 1.344 2.438 1.5.313.156.5.125.688-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
              </svg>
              <span>WhatsApp</span>
            </a>
          </div>
        </section>
      </div>

      {/* Centered Theme & Appearance AlertDialog with Check Circle */}
      {themeDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-6"
          onClick={() => setThemeDialogOpen(false)}
        >
          <div
            className="w-full max-w-[330px] rounded-[28px] p-6 shadow-2xl space-y-3"
            style={{backgroundColor: dialogBg}}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-medium text-white">
              Theme &amp; Appearance
            </h3>

            <div className="space-y-1">
              {THEME_OPTIONS.map((opt) => {
                const selected = settings.themeStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({...settings, themeStyle: opt.id});
                      setThemeDialogOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-2xl text-left transition-colors"
                    style={
                      selected ? {backgroundColor: `${accentColor}24`} : undefined
                    }
                  >
                    <span
                      className="w-6 h-6 rounded-lg shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${opt.previewTop}, ${opt.previewBottom})`,
                      }}
                    />
                    <span
                      className="flex-1 text-sm"
                      style={{
                        color: selected ? accentColor : '#ffffff',
                        fontWeight: selected ? 600 : 400,
                      }}
                    >
                      {opt.label}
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

            <div className="pt-2 flex justify-end">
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
            className="w-full max-w-[330px] rounded-[28px] p-6 shadow-2xl"
            style={{backgroundColor: dialogBg}}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-[22px] font-normal text-white leading-snug">
              {infoModal === 'about' && 'About Vesper Music'}
              {infoModal === 'privacy' && 'Privacy & Policy'}
              {infoModal === 'rate' && 'Rate Vesper Music'}
              {infoModal === 'share' && 'Share Vesper Music'}
            </h3>

            <p className="mt-3.5 text-sm text-zinc-300 leading-relaxed">
              {infoModal === 'about' &&
                'Vesper Music v2.0 is an offline lossless music player supporting FLAC, ALAC, WAV, AIFF, OPUS, M4A, AAC, and MP3 with seamless crossfade, synced lyrics, dynamic themes, and background playback. Developed by AndroidCus.'}
              {infoModal === 'privacy' &&
                'Vesper Music runs 100% offline on your device. Your audio files and playlists never leave your phone. Storage permission reads local songs and artwork, and notification permission powers background playback controls with zero analytics or ads.'}
              {infoModal === 'rate' &&
                'Enjoying Vesper Music? Rate the app to support future offline lossless audio improvements and new dynamic themes.'}
              {infoModal === 'share' &&
                'Share Vesper Music with friends so they can enjoy local lossless audio playback, custom wallpapers, and synced lyrics.'}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              {(infoModal === 'rate' || infoModal === 'share') && (
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  className="px-4 py-2 rounded-full text-sm font-semibold hover:bg-white/5 transition-colors"
                  style={{color: accentColor}}
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const kind = infoModal;
                  setInfoModal(null);
                  if (kind === 'rate') {
                    onShowToast('Thanks for supporting Vesper Music!');
                  } else if (kind === 'share') {
                    void handleShareApp();
                  }
                }}
                className="px-4 py-2 rounded-full text-sm font-semibold hover:bg-white/5 transition-colors"
                style={{color: accentColor}}
              >
                {infoModal === 'rate'
                  ? 'Rate'
                  : infoModal === 'share'
                    ? 'Share'
                    : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
