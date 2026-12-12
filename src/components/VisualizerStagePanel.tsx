import React from 'react';
import {
  Disc3,
  Gauge,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Waves,
} from 'lucide-react';
import {formatBytes, formatDuration} from '../lib/audioMetadata';
import type {
  AudioEngineSettings,
  RepeatMode,
  Track,
  VisualizerMode,
} from '../types/audio';
import {AudioVisualizerCanvas} from './AudioVisualizerCanvas';

interface VisualizerStagePanelProps {
  track: Track | null;
  queue: Track[];
  isPlaying: boolean;
  isCrossfading: boolean;
  currentTime: number;
  duration: number;
  settings: AudioEngineSettings;
  shuffle: boolean;
  repeat: RepeatMode;
  abLoop: {a: number | null; b: number | null};
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
  onChangeSpeed: (speed: number) => void;
  onSetAbPoint: (point: 'a' | 'b' | 'clear') => void;
  onPlayFromQueue: (track: Track) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
}

export const VisualizerStagePanel: React.FC<VisualizerStagePanelProps> = ({
  track,
  queue,
  isPlaying,
  isCrossfading,
  currentTime,
  duration,
  settings,
  shuffle,
  repeat,
  abLoop,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onChangeVisualizerMode,
  onChangeSpeed,
  onSetAbPoint,
  onPlayFromQueue,
  onRemoveFromQueue,
  onClearQueue,
}) => {
  if (!track) {
    return (
      <div className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] p-12 text-center">
        <Disc3 className="w-12 h-12 text-zinc-600 mx-auto" />
        <h3 className="mt-4 font-display text-lg font-semibold text-zinc-200">
          Select a Track to Open the Studio Stage
        </h3>
        <p className="mt-1 text-sm text-zinc-400">
          Choose any song from your library or grant device storage permission
          to begin lossless playback.
        </p>
      </div>
    );
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* Main Artwork & Real-Time Visualizer Stage */}
      <div className="xl:col-span-8 rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-5 sm:p-7 flex flex-col justify-between gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-400 font-mono-nums">
            <span className={track.isLossless ? 'text-amber-300 font-medium' : ''}>
              {track.format}
            </span>
            {track.bitDepth ? ` · ${track.bitDepth}-bit` : ''}
            {track.sampleRate ? ` · ${(track.sampleRate / 1000).toFixed(1)} kHz` : ''}
            {track.bitrate ? ` · ${track.bitrate} kbps` : ''}
            {` · ${formatBytes(track.size)}`}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-950 border border-white/[0.08]">
            {(
              [
                {id: 'spectrum', label: 'Spectrum'},
                {id: 'waveform', label: 'Waveform'},
                {id: 'radial', label: 'Radial'},
                {id: 'off', label: 'Minimal'},
              ] as {id: VisualizerMode; label: string}[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeVisualizerMode(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  settings.visualizerMode === m.id
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Center Visual Stage */}
        {settings.visualizerMode === 'radial' ? (
          <div className="h-72 sm:h-80 w-full rounded-xl bg-zinc-950/80 border border-white/[0.05] p-3">
            <AudioVisualizerCanvas
              mode="radial"
              isPlaying={isPlaying}
              coverArtUrl={track.coverArtUrl}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden bg-zinc-800 border border-white/10 shadow-2xl shrink-0">
                {track.coverArtUrl ? (
                  <img
                    src={track.coverArtUrl}
                    alt={`${track.album} cover`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="w-12 h-12 text-zinc-600" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-100 truncate">
                    {track.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track.id)}
                    aria-label="Toggle favorite"
                    className="p-2 rounded-lg text-zinc-400 hover:text-amber-300 transition-colors shrink-0"
                  >
                    <Heart
                      className={`w-5 h-5 ${
                        track.favorite ? 'fill-amber-400 text-amber-400' : ''
                      }`}
                    />
                  </button>
                </div>
                <p className="mt-1 text-base text-zinc-300 truncate">
                  {track.artist}
                </p>
                <p className="mt-0.5 text-sm text-zinc-500 truncate">
                  {track.album}
                  {track.year ? ` · ${track.year}` : ''}
                </p>
                {isCrossfading && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-300">
                    <Waves className="w-3.5 h-3.5" />
                    <span>Equal-power crossfade transition active</span>
                  </p>
                )}
              </div>
            </div>

            {settings.visualizerMode !== 'off' && (
              <div className="h-36 sm:h-44 w-full rounded-xl bg-zinc-950/90 border border-white/[0.06] px-3 pt-3 pb-1">
                <AudioVisualizerCanvas
                  mode={settings.visualizerMode}
                  isPlaying={isPlaying}
                />
              </div>
            )}
          </div>
        )}

        {/* Interactive Scrub Bar & Primary Deck Controls */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(parseFloat(e.target.value))}
              aria-label="Playback position"
              style={{
                background: `linear-gradient(to right, #e5b869 ${progressPct}%, rgba(255,255,255,0.12) ${progressPct}%)`,
              }}
              className="studio-range w-full h-1.5 rounded-full"
            />
            <div className="flex items-center justify-between text-xs font-mono-nums text-zinc-400">
              <span>{formatDuration(currentTime)}</span>
              <span>
                {settings.crossfadeSeconds > 0
                  ? `Crossfade ${settings.crossfadeSeconds}s`
                  : 'Gapless'}
              </span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label="Toggle shuffle"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                  shuffle
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                    : 'bg-zinc-950 border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                aria-label={`Repeat mode ${repeat}`}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                  repeat !== 'off'
                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                    : 'bg-zinc-950 border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {repeat === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous track"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-zinc-800/80 text-zinc-100 hover:bg-zinc-700 transition-colors"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 flex items-center justify-center rounded-full bg-amber-500 text-zinc-950 hover:bg-amber-400 transition-transform active:scale-95 shadow-lg shadow-amber-500/20"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                aria-label="Next track"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-zinc-800/80 text-zinc-100 hover:bg-zinc-700 transition-colors"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>

            {/* Playback Speed & A-B Loop */}
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl bg-zinc-950 border border-white/10 px-2 py-1">
                <Gauge className="w-3.5 h-3.5 text-zinc-400" />
                <select
                  value={settings.playbackSpeed}
                  onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
                  aria-label="Playback speed"
                  className="bg-transparent text-xs font-mono-nums text-zinc-200 focus:outline-none py-1"
                >
                  {[0.75, 0.9, 1, 1.1, 1.25, 1.5, 2].map((spd) => (
                    <option key={spd} value={spd} className="bg-zinc-900">
                      {spd}x
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center rounded-xl bg-zinc-950 border border-white/10 overflow-hidden text-xs font-mono-nums">
                <button
                  type="button"
                  onClick={() => onSetAbPoint('a')}
                  className={`px-2.5 py-2 transition-colors ${
                    abLoop.a !== null
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  A{abLoop.a !== null ? ` ${formatDuration(abLoop.a)}` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => onSetAbPoint('b')}
                  className={`px-2.5 py-2 border-l border-white/10 transition-colors ${
                    abLoop.b !== null
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  B{abLoop.b !== null ? ` ${formatDuration(abLoop.b)}` : ''}
                </button>
                {(abLoop.a !== null || abLoop.b !== null) && (
                  <button
                    type="button"
                    onClick={() => onSetAbPoint('clear')}
                    className="px-2 py-2 border-l border-white/10 text-zinc-400 hover:text-rose-300"
                    aria-label="Clear A-B loop"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Up Next Queue */}
      <div className="xl:col-span-4 rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2">
            <ListMusic className="w-4 h-4 text-amber-300" />
            <h3 className="font-display text-sm font-semibold text-zinc-100">
              Playback Queue
            </h3>
            <span className="text-xs font-mono-nums text-zinc-500">
              {queue.length}
            </span>
          </div>
          {queue.length > 0 && (
            <button
              type="button"
              onClick={onClearQueue}
              className="text-xs text-zinc-400 hover:text-zinc-200"
            >
              Clear
            </button>
          )}
        </div>

        <div className="mt-3 flex-1 max-h-[380px] overflow-y-auto space-y-1 pr-1">
          {queue.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              Queue is empty. Play a playlist or tap the queue icon on any track.
            </p>
          ) : (
            queue.map((qTrack, idx) => {
              const active = qTrack.id === track.id;
              return (
                <div
                  key={`${qTrack.id}-${idx}`}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-colors ${
                    active ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayFromQueue(qTrack)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div
                      className={`text-xs font-medium truncate ${
                        active ? 'text-amber-200' : 'text-zinc-200'
                      }`}
                    >
                      {qTrack.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {qTrack.artist} · {qTrack.format}
                    </div>
                  </button>
                  <span className="text-[11px] font-mono-nums text-zinc-500 shrink-0">
                    {formatDuration(qTrack.duration)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(idx)}
                    aria-label="Remove from queue"
                    className="p-1.5 rounded-lg text-zinc-600 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
