import React from 'react';
import {Check, FolderGit2, Shield, Smartphone, Sparkles} from 'lucide-react';
import {isNativeAndroid} from '../lib/androidBridge';
import {PWAInstallButton} from './PWAInstallButton';

interface AndroidApkPanelProps {
  onReplaySplash: () => void;
}

export const AndroidApkPanel: React.FC<AndroidApkPanelProps> = ({
  onReplaySplash,
}) => {
  const native = isNativeAndroid();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-100">
            Android Native App &amp; GitHub APK Build
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Pre-configured Capacitor Android project with MediaStore storage
            permissions, custom splash screen, and automated GitHub Actions APK
            compilation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onReplaySplash}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-900 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Preview Splash Screen</span>
          </button>
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Native Android App Identity & Splash Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-6 space-y-5">
          <div className="flex items-center gap-4">
            <img
              src="/pwa-512x512.png"
              alt="Vesper Audio Android launcher icon"
              className="w-16 h-16 rounded-2xl border border-amber-400/25 object-cover shrink-0"
            />
            <div>
              <div className="font-display text-lg font-semibold text-zinc-100">
                Vesper Audio (`com.vesper.audio`)
              </div>
              <div className="text-xs text-zinc-400">
                {native
                  ? 'Running inside native Android APK container'
                  : 'Capacitor 6 Android Project Ready · PWA Installable'}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-white/[0.07] text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Adaptive launcher icons (`mdpi` through `xxxhdpi`) &amp; dark
                obsidian SplashScreen drawable generated
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Native `MediaStorePlugin.java` requests `READ_MEDIA_AUDIO` (Android
                13+) &amp; `READ_EXTERNAL_STORAGE` (Android 12-)
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Scans device FLAC, ALAC, WAV, M4A, MP3, OGG, and Opus tracks
                with embedded album thumbnails
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Hardware MediaSession lock-screen &amp; Bluetooth playback
                controls enabled
              </span>
            </div>
          </div>
        </div>

        {/* GitHub Actions APK Build Guide */}
        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <FolderGit2 className="w-5 h-5 text-amber-300" />
            <h3 className="font-display text-base font-semibold text-zinc-100">
              Compile Installable APK on GitHub
            </h3>
          </div>

          <ol className="space-y-3 text-xs sm:text-sm text-zinc-300 leading-relaxed list-decimal list-inside">
            <li>
              Push this repository to your GitHub account (`main` or `master`
              branch).
            </li>
            <li>
              Open the <strong className="text-zinc-100">Actions</strong> tab in
              your GitHub repository — the included workflow{' '}
              <code className="font-mono text-xs text-amber-200 bg-zinc-950 px-1.5 py-0.5 rounded">
                .github/workflows/build-android-apk.yml
              </code>{' '}
              runs automatically.
            </li>
            <li>
              GitHub Actions builds the web bundle, runs{' '}
              <code className="font-mono text-xs text-amber-200 bg-zinc-950 px-1.5 py-0.5 rounded">
                npx cap sync android
              </code>
              , and compiles both Debug and Release APKs via Gradle.
            </li>
            <li>
              Download the{' '}
              <strong className="text-zinc-100">VesperAudio-debug-apk</strong>{' '}
              artifact from the workflow run and install `app-debug.apk`
              directly on your Android phone.
            </li>
          </ol>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-amber-300" />
              Android 8.0+ (API 26–34)
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-amber-300" />
              Scoped Media Audio Permissions
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
