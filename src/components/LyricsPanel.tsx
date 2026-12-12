import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Clock, Edit3, FileText, Save, Upload} from 'lucide-react';
import {formatDuration, parseLrc} from '../lib/audioMetadata';
import type {LyricsData, Track} from '../types/audio';

interface LyricsPanelProps {
  track: Track | null;
  currentTime: number;
  onSeek: (seconds: number) => void;
  onSaveLyrics: (trackId: string, lyrics: LyricsData) => void;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  track,
  currentTime,
  onSeek,
  onSaveLyrics,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [syncCursor, setSyncCursor] = useState(0);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEditing(false);
    setDraftText(track?.lyrics?.raw || '');
    setSyncCursor(0);
  }, [track?.id]);

  const lyrics = track?.lyrics;

  const activeIndex = useMemo(() => {
    if (!lyrics || !lyrics.synced || lyrics.lines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].time <= currentTime + 0.12) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, currentTime]);

  useEffect(() => {
    if (!editing && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex, editing]);

  if (!track) {
    return (
      <div className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] p-12 text-center">
        <FileText className="w-10 h-10 text-zinc-600 mx-auto" />
        <h3 className="mt-4 font-display text-lg font-semibold text-zinc-200">
          No Track Selected
        </h3>
        <p className="mt-1 text-sm text-zinc-400">
          Play any track from your library to view or sync lyrics.
        </p>
      </div>
    );
  }

  const handleImportLrc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseLrc(text);
    setDraftText(parsed.raw);
    onSaveLyrics(track.id, parsed);
    e.target.value = '';
  };

  const handleSaveDraft = () => {
    const parsed = parseLrc(draftText);
    onSaveLyrics(track.id, parsed);
    setEditing(false);
  };

  const handleStampLine = () => {
    const rawLines = draftText.split('\n');
    if (syncCursor >= rawLines.length) return;
    const mins = Math.floor(currentTime / 60)
      .toString()
      .padStart(2, '0');
    const secs = (currentTime % 60).toFixed(2).padStart(5, '0');
    const stripped = rawLines[syncCursor].replace(/^\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]\s*/, '');
    rawLines[syncCursor] = `[${mins}:${secs}] ${stripped}`;
    setDraftText(rawLines.join('\n'));
    setSyncCursor((c) => Math.min(rawLines.length - 1, c + 1));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-100 truncate">
            {track.title}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-400 truncate">
            {track.artist} · {track.album}
            {lyrics?.synced ? ' · Synced LRC' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".lrc,.txt,text/plain"
            onChange={(e) => void handleImportLrc(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-amber-300" />
            <span>Import .LRC</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!editing) {
                setDraftText(track.lyrics?.raw || '');
                setSyncCursor(0);
              }
              setEditing((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              editing
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                : 'bg-zinc-900 border-white/10 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editing ? 'Cancel Edit' : 'Edit / Sync'}</span>
          </button>
        </div>
      </div>

      {editing ? (
        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">
              Paste lyrics or `.lrc` timestamps. While playing, click{' '}
              <strong className="text-zinc-200">Stamp Current Line</strong> to
              time-sync line {syncCursor + 1} at{' '}
              <span className="font-mono-nums text-amber-300">
                {formatDuration(currentTime)}
              </span>
              .
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStampLine}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 border border-white/10 text-xs font-medium text-amber-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Stamp Line {syncCursor + 1}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Lyrics</span>
              </button>
            </div>
          </div>

          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            rows={12}
            placeholder="[00:12.40] Paste LRC synced lines or plain lyrics here..."
            className="w-full rounded-xl bg-zinc-950 border border-white/10 p-4 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400/50 leading-relaxed"
          />
        </div>
      ) : lyrics && lyrics.lines.length > 0 ? (
        <div className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] p-6 sm:p-10 max-h-[520px] overflow-y-auto space-y-3">
          {lyrics.lines.map((line, i) => {
            const isActive = i === activeIndex;
            const isPast = lyrics.synced && activeIndex > i;
            return (
              <button
                key={`${line.time}-${i}`}
                ref={isActive ? activeLineRef : undefined}
                type="button"
                onClick={() => {
                  if (line.time >= 0) onSeek(line.time);
                }}
                disabled={line.time < 0}
                className={`w-full text-left py-2 px-3 rounded-xl transition-all duration-200 block ${
                  line.time >= 0 ? 'cursor-pointer hover:bg-white/[0.04]' : 'cursor-default'
                } ${
                  isActive
                    ? 'text-amber-200 text-xl sm:text-2xl font-display font-semibold scale-[1.01] origin-left'
                    : isPast
                      ? 'text-zinc-500 text-base sm:text-lg'
                      : 'text-zinc-300 text-base sm:text-lg'
                }`}
              >
                <div className="flex items-baseline gap-3">
                  {line.time >= 0 && (
                    <span className="text-[11px] font-mono-nums text-zinc-600 shrink-0">
                      {formatDuration(line.time)}
                    </span>
                  )}
                  <span className="leading-snug">{line.text}</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] p-10 text-center space-y-4">
          <FileText className="w-9 h-9 text-zinc-600 mx-auto" />
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-200">
              No Embedded Lyrics Found
            </h3>
            <p className="mt-1 text-sm text-zinc-400 max-w-md mx-auto">
              Import a matching `.lrc` file from your device or paste lyrics to
              time-sync them directly to this track.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-medium text-amber-200 hover:bg-amber-500/30 transition-colors"
            >
              Load .LRC File
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="px-4 py-2 rounded-lg bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors"
            >
              Add Lyrics Manually
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
