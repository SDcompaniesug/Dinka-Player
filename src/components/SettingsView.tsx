import React, {useRef} from 'react';
import {
  ArrowLeft,
  Check,
  FolderOpen,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {formatBytes} from '../lib/audioMetadata';
import {THEME_OPTIONS} from '../lib/themeEngine';
import type {AudioEngineSettings, StorageQuotaInfo} from '../types/audio';
import {OfflineIndicator, PWAInstallButton} from './PWAInstallButton';

interface SettingsViewProps {
  settings: AudioEngineSettings;
  hasCustomWallpaper: boolean;
  storageQuota: StorageQuotaInfo;
  isScanning: boolean;
  accentColor: string;
  cardClass: string;
  onUpdateSettings: (next: AudioEngineSettings) => void;
  onSelectWallpaperFile: (file: File) => void;
  onClearWallpaper: () => void;
  onRescanLibrary: () => void;
  onClearOfflineCache: () => void;
  onBack: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  hasCustomWallpaper,
  storageQuota,
  isScanning,
  accentColor,
  cardClass,
  onUpdateSettings,
  onSelectWallpaperFile,
  onClearWallpaper,
  onRescanLibrary,
  onClearOfflineCache,
  onBack,
}) => {
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);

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

      <div className="px-4 pb-12 space-y-4">
        {/* Live Themes & Appearance */}
        <section className={`rounded-3xl p-4 sm:p-5 space-y-3 ${cardClass}`}>
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Themes &amp; Appearance
            </h2>
            <p className="text-xs text-zinc-400">
              Applies immediately without closing or restarting
            </p>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory">
            {THEME_OPTIONS.map((opt) => {
              const selected = settings.themeStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({...settings, themeStyle: opt.id})
                  }
                  className="w-[158px] shrink-0 snap-start flex flex-col justify-between gap-2.5 p-3 rounded-2xl border text-left transition-all"
                  style={
                    selected
                      ? {
                          backgroundColor: `${accentColor}24`,
                          borderColor: accentColor,
                        }
                      : {
                          backgroundColor: 'rgba(0,0,0,0.24)',
                          borderColor: 'rgba(255,255,255,0.08)',
                        }
                  }
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className="w-8 h-8 rounded-xl border border-white/20 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${opt.previewTop}, ${opt.previewBottom})`,
                      }}
                    />
                    {selected && (
                      <Check
                        className="w-4 h-4 shrink-0"
                        style={{color: accentColor}}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-zinc-400 line-clamp-2 leading-snug mt-0.5">
                      {opt.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-white">
                Dynamic Wallpaper &amp; Art Colors
              </div>
              <div className="text-xs text-zinc-400">
                Extract live accents from active album art or wallpaper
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

        {/* Custom Gallery Wallpaper */}
        <section className={`rounded-3xl p-4 sm:p-5 space-y-4 ${cardClass}`}>
          <h2 className="font-display text-base font-semibold text-white">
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-white/15 text-sm font-medium text-zinc-200 hover:bg-white/10 transition-colors"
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

        {/* Playback & Audio */}
        <section className={`rounded-3xl p-4 sm:p-5 space-y-4 ${cardClass}`}>
          <h2 className="font-display text-base font-semibold text-white">
            Playback &amp; Audio
          </h2>

          <div className="space-y-1.5">
            <div className="flex justify-between text-sm font-medium text-white">
              <span>Seamless Crossfade</span>
              <span className="font-mono-nums text-xs" style={{color: accentColor}}>
                {settings.crossfadeSeconds === 0
                  ? 'Off (Gapless)'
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
              sub: 'Show real-time frequency bars on Home',
              checked: settings.visualizerEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  visualizerEnabled: !settings.visualizerEnabled,
                }),
            },
            {
              title: 'Gapless Transitions',
              sub: 'Eliminate silence gaps between consecutive tracks',
              checked: settings.gaplessEnabled,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  gaplessEnabled: !settings.gaplessEnabled,
                }),
            },
            {
              title: 'Resume Last Track on Launch',
              sub: 'Remember active queue and playback position',
              checked: settings.resumeOnLaunch,
              toggle: () =>
                onUpdateSettings({
                  ...settings,
                  resumeOnLaunch: !settings.resumeOnLaunch,
                }),
            },
          ].map((row) => (
            <div
              key={row.title}
              className="flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-medium text-white">{row.title}</div>
                <div className="text-xs text-zinc-400">{row.sub}</div>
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
          ))}
        </section>

        {/* Library & Storage */}
        <section className={`rounded-3xl p-4 sm:p-5 space-y-4 ${cardClass}`}>
          <h2 className="font-display text-base font-semibold text-white">
            Library &amp; Storage
          </h2>

          <div className="space-y-1.5">
            <div className="flex justify-between text-sm font-medium text-white">
              <span>Minimum Track Duration</span>
              <span className="font-mono-nums text-xs" style={{color: accentColor}}>
                {settings.minTrackSeconds}s
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Filter out short notification tones or voice clips
            </p>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={settings.minTrackSeconds}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  minTrackSeconds: Number(e.target.value),
                })
              }
              className="studio-range w-full"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-300 font-mono-nums">
            <span>Offline Cache ({storageQuota.cachedTracksCount} tracks)</span>
            <span>{formatBytes(storageQuota.usageBytes)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isScanning}
              onClick={onRescanLibrary}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
              <span>{isScanning ? 'Scanning...' : 'Rescan Audio Library'}</span>
            </button>

            <button
              type="button"
              onClick={onClearOfflineCache}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-black/25 border border-white/10 hover:border-rose-400/40 text-sm font-medium text-zinc-200 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Offline Cache</span>
            </button>
          </div>

          <OfflineIndicator />
          <PWAInstallButton />
        </section>

        {/* Developer Credits with Real Vector Icons */}
        <section className={`rounded-3xl p-4 sm:p-5 space-y-3 ${cardClass}`}>
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Developer Credits
            </h2>
            <p className="text-xs text-zinc-400">
              Built with precision by AndroidCus
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <a
              href="https://t.me/androidcus"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl border border-[#229ED9]/45 bg-[#229ED9]/20 hover:bg-[#229ED9]/30 transition-colors text-sm font-medium text-white"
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
              className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl border border-[#25D366]/45 bg-[#25D366]/20 hover:bg-[#25D366]/30 transition-colors text-sm font-medium text-white"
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
    </div>
  );
};
