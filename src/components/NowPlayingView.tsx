import React, {useEffect, useRef, useState} from 'react';
import {
  ChevronDown,
  Disc3,
  Heart,
  MoreVertical,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {formatDuration} from '../lib/audioMetadata';
import type {LyricsData, RepeatMode, Track} from '../types/audio';
import {LyricsPanel} from './LyricsPanel';

interface NowPlayingViewProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackSpeed: number;
  sleepEndAt: number | null;
  sleepEndOfTrack: boolean;
  abLoop: {a: number | null; b: number | null};
  accentColor: string;
  cardClass: string;
  waveProgressEnabled: boolean;
  artworkRotationEnabled: boolean;
  isGlass: boolean;
  solidSurfaceColor: string;
  onBack: () => void;
  onToggleFavorite: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onChangeSpeed: (speed: number) => void;
  onSetSleepMinutes: (minutes: number | null | 'eot') => void;
  onSetAbPoint: (point: 'a' | 'b' | 'clear') => void;
  onSaveLyrics: (trackId: string, lyrics: LyricsData) => void;
  onEditTrack: (track: Track) => void;
}

const WaveProgressSeekBar: React.FC<{
  progress: number;
  isPlaying: boolean;
  onSeekFraction: (frac: number) => void;
}> = ({progress, isPlaying, onSeekFraction}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState(0);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPhase((p) => (p + dt * 4.5) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const computeFraction = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
  };

  const width = 320;
  const height = 18;
  const midY = height / 2;
  const clamped = Math.min(1, Math.max(0, progress));
  const thumbX = clamped * width;
  const amp = 2.1;
  const wavelength = 16;

  let fullWaveD = '';
  let playedWaveD = '';
  const step = 2.5;
  for (let x = 0; x <= width; x += step) {
    const y = midY + Math.sin((x / wavelength) * Math.PI * 2 - phase) * amp;
    fullWaveD += x === 0 ? `M 0 ${y.toFixed(2)}` : ` L ${x.toFixed(1)} ${y.toFixed(2)}`;
  }
  const fullEndY = midY + Math.sin((width / wavelength) * Math.PI * 2 - phase) * amp;
  fullWaveD += ` L ${width} ${fullEndY.toFixed(2)}`;

  if (thumbX > 0) {
    for (let x = 0; x <= thumbX; x += step) {
      const y = midY + Math.sin((x / wavelength) * Math.PI * 2 - phase) * amp;
      playedWaveD += x === 0 ? `M 0 ${y.toFixed(2)}` : ` L ${x.toFixed(1)} ${y.toFixed(2)}`;
    }
    const thumbWaveY =
      midY + Math.sin((thumbX / wavelength) * Math.PI * 2 - phase) * amp;
    playedWaveD += ` L ${thumbX.toFixed(2)} ${thumbWaveY.toFixed(2)}`;
  }

  const endY =
    midY + Math.sin((thumbX / wavelength) * Math.PI * 2 - phase) * amp;
  const clampedThumbX = Math.min(width - 5.5, Math.max(5.5, thumbX));

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Wave track progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      tabIndex={0}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        onSeekFraction(computeFraction(e.clientX));
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        onSeekFraction(computeFraction(e.clientX));
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      className="relative w-full h-6 cursor-pointer touch-none flex items-center"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
      >
        <path
          d={fullWaveD}
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {thumbX > 1.5 && (
          <path
            d={playedWaveD}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <circle cx={clampedThumbX} cy={endY} r="5.5" fill="#ffffff" />
      </svg>
    </div>
  );
};

export const NowPlayingView: React.FC<NowPlayingViewProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  playbackSpeed,
  sleepEndAt,
  sleepEndOfTrack,
  abLoop,
  accentColor,
  cardClass,
  waveProgressEnabled,
  artworkRotationEnabled,
  isGlass,
  solidSurfaceColor,
  onBack,
  onToggleFavorite,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onChangeSpeed,
  onSetSleepMinutes,
  onSetAbPoint,
  onSaveLyrics,
  onEditTrack,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [modal, setModal] = useState<'speed' | 'sleep' | 'details' | 'ab' | null>(
    null,
  );

  const safeDuration = Math.max(duration || track.duration || 1, 1);
  const progressFraction = Math.min(1, Math.max(0, currentTime / safeDuration));
  const progressPct = progressFraction * 100;

  const sleepRemainingMin = sleepEndAt
    ? Math.max(1, Math.ceil((sleepEndAt - Date.now()) / 60000))
    : null;

  return (
    <div className="min-h-screen flex flex-col px-5 sm:px-8 pt-safe pb-safe py-2 max-w-md mx-auto w-full relative">
      {/* Top Bar: small downward chevron left, vertical overflow menu right */}
      <header className="flex items-center justify-between h-10 relative">
        <button
          type="button"
          onClick={onBack}
          aria-label="Collapse player"
          className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More options"
            className="w-10 h-10 -mr-2 flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
              />
              <div
                className={`absolute right-0 top-11 z-40 w-52 rounded-2xl shadow-2xl py-1.5 overflow-hidden ${
                  isGlass ? 'backdrop-blur-2xl' : ''
                }`}
                style={{
                  backgroundColor: isGlass
                    ? 'rgba(20, 26, 44, 0.78)'
                    : solidSurfaceColor,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowLyrics((v) => !v);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  {showLyrics ? 'Show Artwork' : 'View Lyrics'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEditTrack(track);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  Edit Song &amp; Playlists
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setModal('speed');
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  Playback Speed ({playbackSpeed}x)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setModal('sleep');
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  {sleepEndOfTrack
                    ? 'Sleep Timer (End of Track)'
                    : sleepRemainingMin
                      ? `Sleep Timer (${sleepRemainingMin}m)`
                      : 'Sleep Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setModal('ab');
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  A-B Section Loop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setModal('details');
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-zinc-100 hover:bg-white/10"
                >
                  Audio Details
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Artwork raised higher toward top bar with compact spacing before controls */}
      <div className="flex-1 flex items-start justify-center pt-2 min-h-0">
        {showLyrics ? (
          <div
            className={`w-full max-w-[360px] aspect-square rounded-[22px] p-4 overflow-y-auto ${cardClass}`}
          >
            <LyricsPanel
              track={track}
              currentTime={currentTime}
              onSeek={onSeek}
              onSaveLyrics={onSaveLyrics}
            />
          </div>
        ) : (
          <div
            className={`w-full max-w-[360px] aspect-square overflow-hidden bg-[#121622] shadow-2xl shadow-black/60 flex items-center justify-center ${
              artworkRotationEnabled ? 'rounded-full' : 'rounded-[22px]'
            } ${
              artworkRotationEnabled
                ? `vesper-artwork-spin ${!isPlaying ? 'vesper-artwork-spin-paused' : ''}`
                : ''
            }`}
          >
            {track.coverArtUrl ? (
              <img
                src={track.coverArtUrl}
                alt={track.album}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Disc3
                className="w-24 h-24 opacity-40"
                style={{color: accentColor}}
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom Track Info, Seek Bar & 5-Button Transport pulled closer up to artwork */}
      <div className="mt-5 pb-4 space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0 overflow-hidden space-y-0.5">
            <div className="overflow-hidden">
              <div className="vesper-marquee-track font-display text-[22px] font-semibold text-white">
                <span className="pr-12">{track.title}</span>
                <span className="pr-12" aria-hidden="true">
                  {track.title}
                </span>
              </div>
            </div>
            <div className="overflow-hidden">
              <div
                className="vesper-marquee-track text-sm text-zinc-300"
                style={{animationDuration: '16s'}}
              >
                <span className="pr-12">{track.artist}</span>
                <span className="pr-12" aria-hidden="true">
                  {track.artist}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={track.favorite ? 'Remove favorite' : 'Favorite'}
            className="w-10 h-10 -mr-1.5 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors shrink-0"
            style={{color: track.favorite ? accentColor : 'rgba(255,255,255,0.85)'}}
          >
            <Heart
              className={`w-6 h-6 ${track.favorite ? 'fill-current' : ''}`}
            />
          </button>
        </div>

        <div className="space-y-1.5">
          {waveProgressEnabled ? (
            <WaveProgressSeekBar
              progress={progressFraction}
              isPlaying={isPlaying}
              onSeekFraction={(frac) => onSeek(frac * safeDuration)}
            />
          ) : (
            <div className="relative flex items-center h-5">
              <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-white rounded-full"
                  style={{width: `${progressPct}%`}}
                />
              </div>
              <input
                type="range"
                min={0}
                max={safeDuration}
                step={0.25}
                value={Math.min(currentTime, safeDuration)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek track position"
                className="studio-range absolute inset-0 w-full opacity-95"
              />
            </div>
          )}

          <div className="flex items-center justify-between text-xs font-mono-nums text-zinc-300 tabular-nums">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(safeDuration)}</span>
          </div>
        </div>

        {/* 5-Button Centered Transport Row */}
        <div className="flex items-center justify-between px-1 pt-0.5">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Toggle shuffle"
            className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            style={{color: shuffle ? accentColor : 'rgba(255,255,255,0.88)'}}
          >
            <Shuffle className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="w-11 h-11 flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
          >
            <SkipBack className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-[68px] h-[68px] rounded-full bg-white/95 text-[#141824] flex items-center justify-center shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-transform"
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 fill-current" />
            ) : (
              <Play className="w-7 h-7 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="w-11 h-11 flex items-center justify-center rounded-full text-white hover:bg-white/10 transition-colors"
          >
            <SkipForward className="w-7 h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Cycle repeat mode"
            className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            style={{
              color:
                repeat !== 'off' ? accentColor : 'rgba(255,255,255,0.88)',
            }}
          >
            {repeat === 'one' ? (
              <Repeat1 className="w-6 h-6" />
            ) : (
              <Repeat className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Overflow Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-5">
          <div
            className="w-full max-w-xs rounded-[28px] p-5 shadow-2xl space-y-4"
            style={{backgroundColor: solidSurfaceColor}}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                {modal === 'speed'
                  ? 'Playback Speed'
                  : modal === 'sleep'
                    ? 'Sleep Timer'
                    : modal === 'ab'
                      ? 'A-B Section Loop'
                      : 'Audio Details'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modal === 'speed' && (
              <div className="grid grid-cols-3 gap-2">
                {[0.75, 0.9, 1.0, 1.15, 1.25, 1.5, 1.75, 2.0].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      onChangeSpeed(spd);
                      setModal(null);
                    }}
                    className="py-2 rounded-xl text-sm font-medium transition-colors"
                    style={
                      playbackSpeed === spd
                        ? {
                            backgroundColor: `${accentColor}26`,
                            color: accentColor,
                          }
                        : {
                            backgroundColor: 'rgba(255,255,255,0.06)',
                            color: '#e4e4e7',
                          }
                    }
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            )}

            {modal === 'sleep' && (
              <div className="space-y-1.5">
                {[
                  {label: 'Off', val: null as null},
                  {label: '15 Minutes', val: 15},
                  {label: '30 Minutes', val: 30},
                  {label: '45 Minutes', val: 45},
                  {label: '60 Minutes', val: 60},
                  {label: 'End of Current Track', val: 'eot' as const},
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      onSetSleepMinutes(opt.val);
                      setModal(null);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl text-left text-sm text-zinc-200 hover:bg-white/10"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {modal === 'ab' && (
              <div className="space-y-3">
                <div className="text-xs text-zinc-400 font-mono-nums">
                  A: {abLoop.a !== null ? formatDuration(abLoop.a) : '--:--'} · B:{' '}
                  {abLoop.b !== null ? formatDuration(abLoop.b) : '--:--'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onSetAbPoint('a')}
                    className="py-2 rounded-xl bg-white/10 text-xs font-medium text-white"
                  >
                    Set A
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetAbPoint('b')}
                    className="py-2 rounded-xl bg-white/10 text-xs font-medium text-white"
                  >
                    Set B
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetAbPoint('clear')}
                    className="py-2 rounded-xl bg-white/5 text-xs font-medium text-zinc-300"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {modal === 'details' && (
              <div className="space-y-2 text-xs text-zinc-300">
                <div>Title: {track.title}</div>
                <div>Artist: {track.artist}</div>
                <div>Album: {track.album}</div>
                <div>
                  Format: {track.format} (
                  {track.isLossless ? 'Lossless Audio' : 'Compressed'})
                </div>
                {track.sampleRate ? (
                  <div>Sample Rate: {(track.sampleRate / 1000).toFixed(1)} kHz</div>
                ) : null}
                <div>Folder: {track.folder || 'Device Library'}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
