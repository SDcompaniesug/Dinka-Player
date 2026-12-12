import React, {useState} from 'react';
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
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const sleepRemainingMin = sleepEndAt
    ? Math.max(1, Math.ceil((sleepEndAt - Date.now()) / 60000))
    : null;

  return (
    <div className="min-h-screen flex flex-col justify-between px-5 sm:px-8 pt-safe pb-safe py-4 max-w-md mx-auto w-full relative">
      {/* Top Bar: small downward chevron left, vertical overflow menu right */}
      <header className="flex items-center justify-between h-12 relative">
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
              <div className="absolute right-0 top-11 z-40 w-52 rounded-2xl bg-[#181C28]/95 backdrop-blur-2xl shadow-2xl py-1.5 overflow-hidden">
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

      {/* Center Large Rounded-Square Album Artwork Card (or Lyrics view) */}
      <div className="flex-1 flex items-center justify-center py-5">
        {showLyrics ? (
          <div
            className={`w-full aspect-square rounded-[22px] p-4 overflow-y-auto ${cardClass}`}
          >
            <LyricsPanel
              track={track}
              currentTime={currentTime}
              onSeek={onSeek}
              onSaveLyrics={onSaveLyrics}
            />
          </div>
        ) : (
          <div className="w-full aspect-square rounded-[22px] overflow-hidden bg-[#121622] shadow-2xl shadow-black/60 flex items-center justify-center">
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

      {/* Bottom Track Info (Sliding title behind favorite icon), Seek Slider & 5-Button Transport */}
      <div className="pb-5 space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0 overflow-hidden">
              <h1
                className={`font-display text-[22px] font-semibold text-white ${
                  track.title.length > 22 ? 'vesper-marquee-title' : 'truncate'
                }`}
              >
                {track.title}
              </h1>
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
          <p className="text-sm text-zinc-300 truncate">{track.artist}</p>
        </div>

        <div className="space-y-2">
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

          <div className="flex items-center justify-between text-xs font-mono-nums text-zinc-300 tabular-nums">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(safeDuration)}</span>
          </div>
        </div>

        {/* 5-Button Centered Transport Row */}
        <div className="flex items-center justify-between px-1 pt-1">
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
          <div className="w-full max-w-xs rounded-3xl bg-[#151824] p-5 shadow-2xl space-y-4">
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
