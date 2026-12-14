import React, {useEffect, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, Download, ShieldAlert, X} from 'lucide-react';
import type {UpdateConfig} from '../types/audio';

interface UpdateGateModalProps {
  visible: boolean;
  updateConfig: UpdateConfig | null;
  accentColor: string;
  onDismissOptional: () => void;
}

export const UpdateGateModal: React.FC<UpdateGateModalProps> = ({
  visible,
  updateConfig,
  accentColor,
  onDismissOptional,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [completed, setCompleted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) {
      abortRef.current?.abort();
      setDownloading(false);
      setProgress(0);
      setStatusLabel('');
      setCompleted(false);
      setErrorMsg(null);
    }
  }, [visible]);

  if (!visible || !updateConfig) return null;

  const isForced = updateConfig.forceUpdate;
  const apkUrl = updateConfig.apkDownloadUrl.trim();

  const handleStartDownload = async () => {
    if (!apkUrl) {
      setErrorMsg('No official APK download URL has been published yet.');
      return;
    }
    setErrorMsg(null);
    setDownloading(true);
    setCompleted(false);
    setProgress(0);
    setStatusLabel('Connecting to release server...');

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(apkUrl, {signal: ctrl.signal});
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const totalHeader = Number(res.headers.get('content-length') || 0);
      const reader = res.body?.getReader();

      if (reader) {
        const chunks: BlobPart[] = [];
        let loaded = 0;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            loaded += value.byteLength;
            if (totalHeader > 0) {
              const pct = Math.min(100, Math.round((loaded / totalHeader) * 100));
              setProgress(pct);
              setStatusLabel(
                `${(loaded / 1048576).toFixed(1)} MB / ${(totalHeader / 1048576).toFixed(1)} MB`,
              );
            } else {
              setProgress(48);
              setStatusLabel(`${(loaded / 1048576).toFixed(1)} MB downloaded`);
            }
          }
        }
        const blob = new Blob(chunks, {
          type: 'application/vnd.android.package-archive',
        });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `VesperMusic-v${updateConfig.latestVersionName}.apk`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
        setProgress(100);
        setCompleted(true);
        setDownloading(false);
        setStatusLabel('Package ready — check downloads to install');
        return;
      }

      // Stream fallback if body reader is unavailable
      setProgress(100);
      const a = document.createElement('a');
      a.href = apkUrl;
      a.download = `VesperMusic-v${updateConfig.latestVersionName}.apk`;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setCompleted(true);
      setDownloading(false);
      setStatusLabel('Download started');
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError') return;
      // Fallback anchor download for cross-origin APK hosts (GitHub Releases, CDN)
      try {
        const a = document.createElement('a');
        a.href = apkUrl;
        a.download = `VesperMusic-v${updateConfig.latestVersionName}.apk`;
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setProgress(100);
        setCompleted(true);
        setDownloading(false);
        setStatusLabel('Download handed off to browser');
      } catch {
        setDownloading(false);
        setErrorMsg('Download could not start. Check your connection.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md px-4 pb-8 pt-10"
      role="dialog"
      aria-modal="true"
      aria-label={isForced ? 'Required App Update' : 'Update Available'}
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#0D1018] border border-white/12 p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: isForced
                  ? 'rgba(244, 63, 94, 0.16)'
                  : `${accentColor}22`,
                color: isForced ? '#FB7185' : accentColor,
              }}
            >
              {isForced ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <Download className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {isForced ? 'Required Update' : 'Update Available'}
              </div>
              <h2 className="font-display text-lg font-bold text-white truncate">
                Vesper Music v{updateConfig.latestVersionName}
              </h2>
            </div>
          </div>

          {!isForced && !downloading && (
            <button
              type="button"
              onClick={onDismissOptional}
              aria-label="Dismiss update notice"
              className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <p className="text-xs leading-relaxed text-zinc-300 whitespace-pre-line max-h-36 overflow-y-auto pr-1">
          {updateConfig.changelog ||
            (isForced
              ? 'This older version of Vesper Music is no longer active. Download the official release to continue.'
              : 'A newer official build of Vesper Music is ready with improvements and fixes.')}
        </p>

        {(downloading || completed) && (
          <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 flex items-center gap-1.5">
                {completed && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                {statusLabel}
              </span>
              <span
                className="font-mono-nums font-semibold"
                style={{color: completed ? '#34D399' : accentColor}}
              >
                {progress}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${progress}%`,
                  backgroundColor: completed ? '#34D399' : accentColor,
                }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          {!isForced && (
            <button
              type="button"
              onClick={onDismissOptional}
              className="px-4 py-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 transition-colors"
            >
              Later
            </button>
          )}
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleStartDownload()}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-sm font-semibold text-[#080A10] disabled:opacity-60 transition-transform active:scale-[0.99]"
            style={{backgroundColor: accentColor}}
          >
            <Download className="w-4 h-4" />
            <span>
              {downloading
                ? `Downloading ${progress}%`
                : completed
                  ? 'Download Again'
                  : isForced
                    ? 'Download Official Update'
                    : 'Download Update'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
