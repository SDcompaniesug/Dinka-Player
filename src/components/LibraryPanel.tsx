import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Disc3,
  Download,
  FileAudio,
  Folder,
  ListPlus,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {formatDuration} from '../lib/audioMetadata';
import type {HomeTab, Playlist, Track} from '../types/audio';
import {AudioVisualizerCanvas} from './AudioVisualizerCanvas';

interface LibraryPanelProps {
  tracks: Track[];
  playlists: Playlist[];
  recentTrackIds: string[];
  currentTrackId: string | null;
  isPlaying: boolean;
  visualizerEnabled: boolean;
  activeTab: HomeTab;
  selectedPlaylistId: string | null;
  searchQuery: string;
  accentColor: string;
  accentSecondary: string;
  cardClass: string;
  onSelectPlaylist: (id: string | null) => void;
  onPickFiles: (files: FileList) => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onAddToQueue: (track: Track) => void;
  onDeleteTrack: (trackId: string) => void;
  onEditTrack: (track: Track) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveFromPlaylist: (playlistId: string, trackId: string) => void;
  onMovePlaylistTrack: (
    playlistId: string,
    fromIdx: number,
    toIdx: number,
  ) => void;
  onExportPlaylistM3u: (playlist: Playlist) => void;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  tracks,
  playlists,
  recentTrackIds,
  currentTrackId,
  isPlaying,
  visualizerEnabled,
  activeTab,
  selectedPlaylistId,
  searchQuery,
  accentColor,
  accentSecondary,
  cardClass,
  onSelectPlaylist,
  onPickFiles,
  onPlayTrack,
  onAddToQueue,
  onDeleteTrack,
  onEditTrack,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onMovePlaylistTrack,
  onExportPlaylistM3u,
}) => {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        (t.folder || '').toLowerCase().includes(q) ||
        t.format.toLowerCase().includes(q),
    );
  }, [tracks, searchQuery]);

  const losslessTracks = useMemo(
    () => filteredTracks.filter((t) => t.isLossless),
    [filteredTracks],
  );

  const recentTracks = useMemo(() => {
    const byId = new Map(tracks.map((t) => [t.id, t]));
    return recentTrackIds
      .map((id) => byId.get(id))
      .filter((t): t is Track => Boolean(t));
  }, [recentTrackIds, tracks]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      {name: string; artist: string; cover?: string; tracks: Track[]}
    >();
    for (const t of filteredTracks) {
      const key = t.album || 'Unknown Album';
      const entry = map.get(key) || {
        name: key,
        artist: t.artist,
        cover: t.coverArtUrl,
        tracks: [],
      };
      if (!entry.cover && t.coverArtUrl) entry.cover = t.coverArtUrl;
      entry.tracks.push(t);
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredTracks]);

  const artists = useMemo(() => {
    const map = new Map<string, {name: string; cover?: string; tracks: Track[]}>();
    for (const t of filteredTracks) {
      const key = t.artist || 'Unknown Artist';
      const entry = map.get(key) || {name: key, cover: t.coverArtUrl, tracks: []};
      if (!entry.cover && t.coverArtUrl) entry.cover = t.coverArtUrl;
      entry.tracks.push(t);
      map.set(key, entry);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredTracks]);

  const folders = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of filteredTracks) {
      const key = t.folder || 'Device Audio';
      const list = map.get(key) || [];
      list.push(t);
      map.set(key, list);
    }
    return [...map.entries()]
      .map(([name, items]) => ({name, tracks: items}))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredTracks]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) || null,
    [playlists, selectedPlaylistId],
  );

  const activePlaylistTracks = useMemo(() => {
    if (!activePlaylist) return [];
    const byId = new Map(tracks.map((t) => [t.id, t]));
    return activePlaylist.trackIds
      .map((id) => byId.get(id))
      .filter((t): t is Track => Boolean(t));
  }, [activePlaylist, tracks]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onPickFiles(e.dataTransfer.files);
    }
  };

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewPlaylistName('');
  };

  const renderTrackRow = (
    track: Track,
    listContext: Track[],
    playlistCtx?: {playlistId: string; index: number; total: number},
  ) => {
    const isCurrent = track.id === currentTrackId;
    return (
      <div
        key={`${track.id}-${playlistCtx?.index ?? 'lib'}`}
        className="group flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-colors"
        style={
          isCurrent
            ? {backgroundColor: `${accentColor}22`}
            : undefined
        }
      >
        <button
          type="button"
          onClick={() => onPlayTrack(track, listContext)}
          className="relative w-12 h-12 rounded-xl overflow-hidden bg-white/[0.06] shrink-0 flex items-center justify-center"
          aria-label={`Play ${track.title}`}
        >
          {track.coverArtUrl ? (
            <img
              src={track.coverArtUrl}
              alt={track.album}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <FileAudio className="w-5 h-5 opacity-70" style={{color: accentColor}} />
          )}
          {isCurrent && isPlaying && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50">
              <Play className="w-4 h-4 fill-current" style={{color: accentColor}} />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onPlayTrack(track, listContext)}
          className="flex-1 min-w-0 text-left"
        >
          <div
            className="text-sm font-medium truncate"
            style={{color: isCurrent ? accentColor : '#f4f4f5'}}
          >
            {track.title}
          </div>
          <div className="mt-0.5 text-xs text-zinc-400 truncate font-mono-nums">
            {track.artist} · {track.format} · {formatDuration(track.duration)}
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onAddToQueue(track)}
            aria-label="Add to queue"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onEditTrack(track)}
            aria-label="Add to playlist or edit track"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          {playlistCtx ? (
            <>
              <button
                type="button"
                disabled={playlistCtx.index === 0}
                onClick={() =>
                  onMovePlaylistTrack(
                    playlistCtx.playlistId,
                    playlistCtx.index,
                    playlistCtx.index - 1,
                  )
                }
                aria-label="Move track up"
                className="w-8 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={playlistCtx.index === playlistCtx.total - 1}
                onClick={() =>
                  onMovePlaylistTrack(
                    playlistCtx.playlistId,
                    playlistCtx.index,
                    playlistCtx.index + 1,
                  )
                }
                aria-label="Move track down"
                className="w-8 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onRemoveFromPlaylist(playlistCtx.playlistId, track.id)
                }
                aria-label="Remove from playlist"
                className="w-8 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onDeleteTrack(track.id)}
              aria-label="Remove track"
              className="w-8 h-9 flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-white/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`space-y-5 pb-28 transition-colors ${
        isDragging ? 'ring-2 ring-white/30 rounded-3xl' : ''
      }`}
    >
      {/* HOME TAB */}
      {activeTab === 'home' && (
        <div className="space-y-5">
          {visualizerEnabled && isPlaying && (
            <div className={`rounded-3xl p-4 space-y-2 ${cardClass}`}>
              <div className="text-xs font-medium text-zinc-400">
                Live Audio Spectrum
              </div>
              <div className="h-14 w-full">
                <AudioVisualizerCanvas
                  mode="spectrum"
                  isPlaying={isPlaying}
                  compact
                  accentColor={accentColor}
                />
              </div>
            </div>
          )}

          {/* Quick Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                if (filteredTracks.length > 0) {
                  const shuffled = [...filteredTracks].sort(
                    () => Math.random() - 0.5,
                  );
                  onPlayTrack(shuffled[0], shuffled);
                }
              }}
              className={`rounded-2xl p-4 text-left transition-transform active:scale-[0.98] ${cardClass}`}
            >
              <div
                className="font-display text-2xl font-bold tabular-nums"
                style={{color: accentColor}}
              >
                {filteredTracks.length}
              </div>
              <div className="mt-0.5 text-sm font-medium text-white">
                Shuffle All Songs
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                if (losslessTracks.length > 0) {
                  onPlayTrack(losslessTracks[0], losslessTracks);
                }
              }}
              className={`rounded-2xl p-4 text-left transition-transform active:scale-[0.98] ${cardClass}`}
            >
              <div
                className="font-display text-2xl font-bold tabular-nums"
                style={{color: accentSecondary}}
              >
                {losslessTracks.length}
              </div>
              <div className="mt-0.5 text-sm font-medium text-white">
                Lossless Audio
              </div>
            </button>
          </div>

          {/* Recently Played Horizontal Strip */}
          {recentTracks.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="font-display text-base font-semibold text-white">
                Recently Played
              </h2>
              <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
                {recentTracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onPlayTrack(t, tracks)}
                    className={`w-32 shrink-0 rounded-2xl p-2.5 text-left ${cardClass}`}
                  >
                    <div className="w-full aspect-square rounded-xl overflow-hidden bg-white/[0.06] flex items-center justify-center">
                      {t.coverArtUrl ? (
                        <img
                          src={t.coverArtUrl}
                          alt={t.album}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Disc3
                          className="w-8 h-8 opacity-60"
                          style={{color: accentColor}}
                        />
                      )}
                    </div>
                    <div className="mt-2 text-xs font-medium text-white truncate">
                      {t.title}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {t.artist}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Library List (no Grant Storage banner on Home page) */}
          <div className="space-y-2.5">
            <h2 className="font-display text-base font-semibold text-white">
              {filteredTracks.length === 0 ? 'No Audio Found' : 'Your Library'}
            </h2>

            {filteredTracks.length === 0 ? (
              <div className={`rounded-3xl p-6 text-center ${cardClass}`}>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  No audio files loaded yet. If permission was skipped on first
                  launch, open Settings to rescan or select your device audio
                  folder.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredTracks
                  .slice(0, 25)
                  .map((t) => renderTrackRow(t, filteredTracks))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SONGS TAB */}
      {activeTab === 'songs' && (
        <div className="space-y-1">
          {filteredTracks.length === 0 ? (
            <div className={`rounded-3xl p-8 text-center text-sm text-zinc-400 ${cardClass}`}>
              No songs found in your library.
            </div>
          ) : (
            filteredTracks.map((t) => renderTrackRow(t, filteredTracks))
          )}
        </div>
      )}

      {/* PLAYLISTS TAB */}
      {activeTab === 'playlists' && (
        <div className="space-y-4">
          {!activePlaylist ? (
            <>
              <form
                onSubmit={handleCreatePlaylistSubmit}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="New playlist name..."
                  className={`flex-1 min-w-0 rounded-2xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:outline-none ${cardClass}`}
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-zinc-950 shrink-0"
                  style={{backgroundColor: accentColor}}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${cardClass}`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPlaylist(pl.id)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="text-sm font-medium text-white truncate">
                        {pl.name}
                      </div>
                      <div className="text-xs text-zinc-400 font-mono-nums">
                        {pl.trackIds.length} songs
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePlaylist(pl.id)}
                      aria-label={`Delete playlist ${pl.name}`}
                      className="p-2 rounded-xl text-zinc-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {playlists.length === 0 && (
                  <div className={`rounded-3xl p-8 text-center text-sm text-zinc-400 ${cardClass}`}>
                    Create your first playlist above.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectPlaylist(null)}
                    className="p-2 rounded-xl text-zinc-200 hover:bg-white/10"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="font-display text-lg font-semibold text-white truncate">
                    {activePlaylist.name}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activePlaylistTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlayTrack(
                          activePlaylistTracks[0],
                          activePlaylistTracks,
                        )
                      }
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-950"
                      style={{backgroundColor: accentColor}}
                    >
                      Play All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportPlaylistM3u(activePlaylist)}
                    aria-label="Export .m3u playlist"
                    className={`p-2 rounded-xl text-zinc-200 ${cardClass}`}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                {activePlaylistTracks.map((t, idx) =>
                  renderTrackRow(t, activePlaylistTracks, {
                    playlistId: activePlaylist.id,
                    index: idx,
                    total: activePlaylistTracks.length,
                  }),
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* FOLDERS / ARTISTS / ALBUMS TABS */}
      {(activeTab === 'folders' ||
        activeTab === 'artists' ||
        activeTab === 'albums') && (
        <>
          {selectedGroup ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="p-2 rounded-xl text-zinc-200 hover:bg-white/10"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="font-display text-lg font-semibold text-white truncate">
                  {selectedGroup}
                </h2>
              </div>
              <div className="space-y-1">
                {filteredTracks
                  .filter((t) =>
                    activeTab === 'albums'
                      ? (t.album || 'Unknown Album') === selectedGroup
                      : activeTab === 'artists'
                        ? (t.artist || 'Unknown Artist') === selectedGroup
                        : (t.folder || 'Device Audio') === selectedGroup,
                  )
                  .map((t, _i, arr) => renderTrackRow(t, arr))}
              </div>
            </div>
          ) : activeTab === 'albums' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {albums.map((alb) => (
                <button
                  key={alb.name}
                  type="button"
                  onClick={() => setSelectedGroup(alb.name)}
                  className={`rounded-2xl p-2.5 text-left ${cardClass}`}
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-white/[0.06] flex items-center justify-center">
                    {alb.cover ? (
                      <img
                        src={alb.cover}
                        alt={alb.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Disc3
                        className="w-10 h-10 opacity-50"
                        style={{color: accentColor}}
                      />
                    )}
                  </div>
                  <div className="mt-2.5 text-sm font-medium text-white truncate">
                    {alb.name}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {alb.artist} · {alb.tracks.length} tracks
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {(activeTab === 'folders'
                ? folders.map((f) => ({
                    name: f.name,
                    count: f.tracks.length,
                    cover: undefined as string | undefined,
                  }))
                : artists.map((a) => ({
                    name: a.name,
                    count: a.tracks.length,
                    cover: a.cover,
                  }))
              ).map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setSelectedGroup(item.name)}
                  className={`w-full rounded-2xl p-3.5 flex items-center gap-3 text-left ${cardClass}`}
                >
                  {activeTab === 'folders' ? (
                    <Folder
                      className="w-6 h-6 shrink-0"
                      style={{color: accentColor}}
                    />
                  ) : item.cover ? (
                    <img
                      src={item.cover}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                      <Disc3
                        className="w-5 h-5"
                        style={{color: accentColor}}
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-zinc-400 font-mono-nums">
                      {item.count} songs
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
