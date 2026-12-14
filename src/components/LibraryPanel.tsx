import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Disc3,
  Download,
  ExternalLink,
  FileAudio,
  Folder,
  Heart,
  Info,
  LayoutGrid,
  List,
  ListPlus,
  Megaphone,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {formatDuration} from '../lib/audioMetadata';
import type {
  Announcement,
  HomeTab,
  Playlist,
  SortOrder,
  Track,
} from '../types/audio';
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
  sortOrder: SortOrder;
  foldersGridView: boolean;
  artistsGridView: boolean;
  albumsGridView: boolean;
  accentColor: string;
  accentSecondary: string;
  cardClass: string;
  softGridStyle: string;
  isGlass: boolean;
  solidSurfaceColor: string;
  announcements?: Announcement[];
  dismissedAnnouncementIds?: string[];
  onDismissAnnouncement?: (id: string) => void;
  onSortChange: (order: SortOrder) => void;
  onToggleFoldersView: () => void;
  onToggleArtistsView: () => void;
  onToggleAlbumsView: () => void;
  onSelectPlaylist: (id: string | null) => void;
  onPickFiles: (files: FileList) => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
  onPlayNext: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleFavorite: (trackId: string) => void;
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

const SORT_LABELS: Record<SortOrder, string> = {
  'date-desc': 'Newest',
  'date-asc': 'Oldest',
  'title-asc': 'Title A–Z',
};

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
  sortOrder,
  foldersGridView,
  artistsGridView,
  albumsGridView,
  accentColor,
  accentSecondary,
  cardClass,
  softGridStyle,
  isGlass,
  solidSurfaceColor,
  announcements = [],
  dismissedAnnouncementIds = [],
  onDismissAnnouncement,
  onSortChange,
  onToggleFoldersView,
  onToggleArtistsView,
  onToggleAlbumsView,
  onSelectPlaylist,
  onPickFiles,
  onPlayTrack,
  onPlayNext,
  onAddToQueue,
  onToggleFavorite,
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
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sheetTrack, setSheetTrack] = useState<Track | null>(null);
  const [detailsTrack, setDetailsTrack] = useState<Track | null>(null);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = !q
      ? tracks
      : tracks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.album.toLowerCase().includes(q) ||
            (t.folder || '').toLowerCase().includes(q) ||
            t.format.toLowerCase().includes(q),
        );
    const copy = [...matched];
    if (sortOrder === 'date-desc') {
      copy.sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0));
    } else if (sortOrder === 'date-asc') {
      copy.sort((a, b) => (a.dateAdded || 0) - (b.dateAdded || 0));
    } else {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    }
    return copy;
  }, [tracks, searchQuery, sortOrder]);

  const favoriteTracks = useMemo(
    () => filteredTracks.filter((t) => t.favorite),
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
        className="group flex items-center gap-2.5 px-2.5 py-2 rounded-2xl transition-colors"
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
          <div className="mt-0.5 text-xs text-zinc-400 truncate">
            {track.artist} · {track.format}
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          {playlistCtx && (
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
                className="w-7 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white disabled:opacity-30"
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
                className="w-7 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onRemoveFromPlaylist(playlistCtx.playlistId, track.id)
                }
                aria-label="Remove from playlist"
                className="w-7 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <span className="text-xs text-zinc-400 font-mono-nums tabular-nums px-1">
            {formatDuration(track.duration)}
          </span>

          <button
            type="button"
            onClick={() => onToggleFavorite(track.id)}
            aria-label={track.favorite ? 'Remove favorite' : 'Add favorite'}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
            style={{color: track.favorite ? accentColor : '#a1a1aa'}}
          >
            <Heart
              className={`w-4 h-4 ${track.favorite ? 'fill-current' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setSheetTrack(track)}
            aria-label="Song options"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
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
      className={`space-y-4 pb-28 transition-colors ${
        isDragging ? 'ring-2 ring-white/30 rounded-3xl' : ''
      }`}
    >
      {/* HOME TAB */}
      {activeTab === 'home' && (
        <div className="space-y-4">
          {visualizerEnabled && isPlaying && (
            <div className="h-9 w-full">
              <AudioVisualizerCanvas
                mode="spectrum"
                isPlaying={isPlaying}
                compact
                accentColor={accentColor}
                accentSecondary={accentSecondary}
              />
            </div>
          )}

          {/* Active Server Announcements */}
          {announcements
            .filter((a) => a.active && !dismissedAnnouncementIds.includes(a.id))
            .map((notice) => {
              const toneColor =
                notice.severity === 'warning' ? '#FB7185' : accentColor;
              return (
                <div
                  key={notice.id}
                  className={`rounded-2xl p-3.5 border border-white/10 space-y-1.5 ${cardClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {notice.severity === 'warning' ? (
                        <AlertTriangle
                          className="w-4 h-4 shrink-0"
                          style={{color: toneColor}}
                        />
                      ) : (
                        <Megaphone
                          className="w-4 h-4 shrink-0"
                          style={{color: toneColor}}
                        />
                      )}
                      <span className="text-sm font-semibold text-white truncate">
                        {notice.title}
                      </span>
                    </div>
                    {notice.dismissible && onDismissAnnouncement && (
                      <button
                        type="button"
                        onClick={() => onDismissAnnouncement(notice.id)}
                        aria-label="Dismiss announcement"
                        className="p-1 rounded-lg text-zinc-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {notice.message}
                  </p>
                  {notice.ctaLabel && notice.ctaUrl && (
                    <a
                      href={notice.ctaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold pt-0.5 hover:underline"
                      style={{color: toneColor}}
                    >
                      <span>{notice.ctaLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              );
            })}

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

          {/* Your Library with Date Filter on right, ALL songs displayed */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                {filteredTracks.length === 0
                  ? 'No Audio Found'
                  : `Your Library (${filteredTracks.length})`}
              </h2>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSortMenuOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-300 hover:text-white ${cardClass}`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5" style={{color: accentColor}} />
                  <span>{SORT_LABELS[sortOrder]}</span>
                </button>

                {sortMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setSortMenuOpen(false)}
                    />
                    <div
                      className={`absolute right-0 top-9 z-40 w-36 rounded-2xl shadow-2xl py-1 overflow-hidden ${
                        isGlass ? 'backdrop-blur-2xl' : ''
                      }`}
                      style={{
                        backgroundColor: isGlass
                          ? 'rgba(20, 26, 44, 0.78)'
                          : solidSurfaceColor,
                      }}
                    >
                      {(['date-desc', 'date-asc', 'title-asc'] as SortOrder[]).map(
                        (opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              onSortChange(opt);
                              setSortMenuOpen(false);
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs hover:bg-white/10"
                            style={{
                              color: sortOrder === opt ? accentColor : '#e4e4e7',
                            }}
                          >
                            {SORT_LABELS[opt]}
                          </button>
                        ),
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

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
                {filteredTracks.map((t) => renderTrackRow(t, filteredTracks))}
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

      {/* FAVORITES TAB */}
      {activeTab === 'favorites' && (
        <div className="space-y-1">
          {favoriteTracks.length === 0 ? (
            <div className={`rounded-3xl p-8 text-center text-sm text-zinc-400 ${cardClass}`}>
              No favorite songs yet. Tap the heart icon on any song.
            </div>
          ) : (
            favoriteTracks.map((t) => renderTrackRow(t, favoriteTracks))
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
                  className={`flex-1 min-w-0 h-10 rounded-2xl px-4 text-sm text-white placeholder:text-zinc-400 focus:outline-none ${cardClass}`}
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-2xl text-xs font-semibold text-zinc-950 shrink-0"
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
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-zinc-400">
                  {albums.length} albums
                </span>
                <button
                  type="button"
                  onClick={onToggleAlbumsView}
                  aria-label={albumsGridView ? 'List view' : 'Grid view'}
                  className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
                  style={{color: accentColor}}
                >
                  {albumsGridView ? (
                    <List className="w-4 h-4" />
                  ) : (
                    <LayoutGrid className="w-4 h-4" />
                  )}
                </button>
              </div>

              {albumsGridView ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {albums.map((alb) => (
                    <button
                      key={alb.name}
                      type="button"
                      onClick={() => setSelectedGroup(alb.name)}
                      className={`rounded-2xl p-2.5 text-left transition-opacity hover:opacity-90 ${
                        isGlass ? 'backdrop-blur-2xl border border-white/[0.15]' : ''
                      }`}
                      style={{background: softGridStyle}}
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
                      <div className="mt-2.5 text-sm font-semibold text-white truncate">
                        {alb.name}
                      </div>
                      <div className="text-xs text-zinc-400 font-mono-nums truncate">
                        {alb.tracks.length} songs
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {albums.map((alb) => (
                    <button
                      key={alb.name}
                      type="button"
                      onClick={() => setSelectedGroup(alb.name)}
                      className="w-full rounded-2xl px-2.5 py-2.5 flex items-center gap-3 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      {alb.cover ? (
                        <img
                          src={alb.cover}
                          alt={alb.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                          <Disc3
                            className="w-5 h-5"
                            style={{color: accentColor}}
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-white truncate">
                          {alb.name}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono-nums truncate">
                          {alb.artist} · {alb.tracks.length} songs
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'folders' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-zinc-400">
                  {folders.length} folders
                </span>
                <button
                  type="button"
                  onClick={onToggleFoldersView}
                  aria-label={foldersGridView ? 'List view' : 'Grid view'}
                  className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
                  style={{color: accentColor}}
                >
                  {foldersGridView ? (
                    <List className="w-4 h-4" />
                  ) : (
                    <LayoutGrid className="w-4 h-4" />
                  )}
                </button>
              </div>

              {foldersGridView ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {folders.map((f) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => setSelectedGroup(f.name)}
                      className={`rounded-2xl p-3.5 text-left transition-opacity hover:opacity-90 ${
                        isGlass ? 'backdrop-blur-2xl border border-white/[0.15]' : ''
                      }`}
                      style={{background: softGridStyle}}
                    >
                      <Folder
                        className="w-9 h-9 mb-2.5"
                        style={{color: accentColor}}
                      />
                      <div className="text-sm font-semibold text-white truncate">
                        {f.name}
                      </div>
                      <div className="text-xs text-zinc-400 font-mono-nums">
                        {f.tracks.length} songs
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {folders.map((f) => (
                    <button
                      key={f.name}
                      type="button"
                      onClick={() => setSelectedGroup(f.name)}
                      className="w-full rounded-2xl px-2.5 py-3 flex items-center gap-3 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      <Folder
                        className="w-7 h-7 shrink-0"
                        style={{color: accentColor}}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-white truncate">
                          {f.name}
                        </div>
                        <div className="text-xs text-zinc-400 font-mono-nums">
                          {f.tracks.length} songs
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-zinc-400">
                  {artists.length} artists
                </span>
                <button
                  type="button"
                  onClick={onToggleArtistsView}
                  aria-label={artistsGridView ? 'List view' : 'Grid view'}
                  className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/10 transition-colors"
                  style={{color: accentColor}}
                >
                  {artistsGridView ? (
                    <List className="w-4 h-4" />
                  ) : (
                    <LayoutGrid className="w-4 h-4" />
                  )}
                </button>
              </div>

              {artistsGridView ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {artists.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setSelectedGroup(item.name)}
                      className={`rounded-2xl p-2.5 text-left transition-opacity hover:opacity-90 ${
                        isGlass ? 'backdrop-blur-2xl border border-white/[0.15]' : ''
                      }`}
                      style={{background: softGridStyle}}
                    >
                      <div className="aspect-square rounded-xl overflow-hidden bg-white/[0.06] flex items-center justify-center">
                        {item.cover ? (
                          <img
                            src={item.cover}
                            alt={item.name}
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
                      <div className="mt-2.5 text-sm font-semibold text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-zinc-400 font-mono-nums">
                        {item.tracks.length} songs
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {artists.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => setSelectedGroup(item.name)}
                      className="w-full rounded-2xl px-2.5 py-2.5 flex items-center gap-3 text-left hover:bg-white/[0.06] transition-colors"
                    >
                      {item.cover ? (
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
                          {item.tracks.length} songs
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Slide-Up Bottom Sheet Dialog for 3-dot Song Menu (solid normally; glassic blurry ONLY on Pure Glassic) */}
      {sheetTrack && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
          <div
            className="fixed inset-0"
            onClick={() => setSheetTrack(null)}
          />
          <div
            className={`relative z-10 w-full max-w-lg rounded-t-3xl px-5 pt-3 pb-7 shadow-2xl space-y-2 ${
              isGlass ? 'backdrop-blur-2xl' : ''
            }`}
            style={{
              backgroundColor: isGlass
                ? 'rgba(20, 26, 44, 0.72)'
                : solidSurfaceColor,
            }}
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2" />

            <div className="flex items-center gap-3 pb-2 border-b border-white/[0.08]">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/[0.06] shrink-0 flex items-center justify-center">
                {sheetTrack.coverArtUrl ? (
                  <img
                    src={sheetTrack.coverArtUrl}
                    alt={sheetTrack.album}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <FileAudio
                    className="w-5 h-5"
                    style={{color: accentColor}}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">
                  {sheetTrack.title}
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {sheetTrack.artist} · {formatDuration(sheetTrack.duration)}
                </div>
              </div>
            </div>

            <div className="space-y-0.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onPlayNext(sheetTrack);
                  setSheetTrack(null);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-white hover:bg-white/10"
              >
                <Play className="w-4 h-4" style={{color: accentColor}} />
                <span>Play Next</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddToQueue(sheetTrack);
                  setSheetTrack(null);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-white hover:bg-white/10"
              >
                <ListPlus className="w-4 h-4 text-zinc-300" />
                <span>Add to Queue</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleFavorite(sheetTrack.id);
                  setSheetTrack(null);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-white hover:bg-white/10"
              >
                <Heart
                  className={`w-4 h-4 ${sheetTrack.favorite ? 'fill-current' : ''}`}
                  style={sheetTrack.favorite ? {color: accentColor} : undefined}
                />
                <span>
                  {sheetTrack.favorite
                    ? 'Remove from Favorites'
                    : 'Add to Favorites'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const t = sheetTrack;
                  setSheetTrack(null);
                  onEditTrack(t);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-white hover:bg-white/10"
              >
                <Pencil className="w-4 h-4 text-zinc-300" />
                <span>Edit Song &amp; Playlists</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const t = sheetTrack;
                  setSheetTrack(null);
                  setDetailsTrack(t);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-white hover:bg-white/10"
              >
                <Info className="w-4 h-4 text-zinc-300" />
                <span>Song Details</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteTrack(sheetTrack.id);
                  setSheetTrack(null);
                }}
                className="w-full flex items-center gap-3.5 px-2 py-3 rounded-xl text-sm text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove from Library</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Song Details Dialog */}
      {detailsTrack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-5">
          <div className="w-full max-w-xs rounded-3xl bg-[#151824] p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                Song Details
              </h3>
              <button
                type="button"
                onClick={() => setDetailsTrack(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-zinc-300">
              <div>Title: {detailsTrack.title}</div>
              <div>Artist: {detailsTrack.artist}</div>
              <div>Album: {detailsTrack.album}</div>
              <div>Format: {detailsTrack.format}</div>
              <div>Duration: {formatDuration(detailsTrack.duration)}</div>
              <div>Folder: {detailsTrack.folder || 'Device Library'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
