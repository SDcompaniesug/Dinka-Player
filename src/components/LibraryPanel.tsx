import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Disc3,
  Download,
  FileAudio,
  FolderOpen,
  HardDrive,
  Heart,
  ListPlus,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {isNativeAndroid} from '../lib/androidBridge';
import {formatBytes, formatDuration} from '../lib/audioMetadata';
import type {
  LibraryTab,
  Playlist,
  StorageQuotaInfo,
  Track,
} from '../types/audio';

interface LibraryPanelProps {
  tracks: Track[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  activeTab: LibraryTab;
  selectedPlaylistId: string | null;
  searchQuery: string;
  storagePermissionGranted: boolean;
  hasSavedFolderHandle: boolean;
  isScanning: boolean;
  scanStatusText: string | null;
  storageQuota: StorageQuotaInfo;
  onTabChange: (tab: LibraryTab) => void;
  onSelectPlaylist: (id: string | null) => void;
  onSearchChange: (q: string) => void;
  onGrantFolderPermission: () => void;
  onRescanSavedFolder: () => void;
  onPickFiles: (files: FileList) => void;
  onPlayTrack: (track: Track, list?: Track[]) => void;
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
  onClearOfflineCache: () => void;
}

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  activeTab,
  selectedPlaylistId,
  searchQuery,
  storagePermissionGranted,
  hasSavedFolderHandle,
  isScanning,
  scanStatusText,
  storageQuota,
  onTabChange,
  onSelectPlaylist,
  onSearchChange,
  onGrantFolderPermission,
  onRescanSavedFolder,
  onPickFiles,
  onPlayTrack,
  onAddToQueue,
  onToggleFavorite,
  onDeleteTrack,
  onEditTrack,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onMovePlaylistTrack,
  onExportPlaylistM3u,
  onClearOfflineCache,
}) => {
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [filterLosslessOnly, setFilterLosslessOnly] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      if (filterLosslessOnly && !t.isLossless) return false;
      if (activeTab === 'offline' && !t.cachedOffline) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.format.toLowerCase().includes(q)
      );
    });
  }, [tracks, searchQuery, filterLosslessOnly, activeTab]);

  const albums = useMemo(() => {
    const map = new Map<string, {name: string; artist: string; cover?: string; tracks: Track[]}>();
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
    return [...map.values()];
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
    return [...map.values()];
  }, [filteredTracks]);

  const folders = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of filteredTracks) {
      const key = t.folder || 'Root';
      const list = map.get(key) || [];
      list.push(t);
      map.set(key, list);
    }
    return [...map.entries()].map(([name, items]) => ({name, tracks: items}));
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
        className={`group flex items-center gap-3 px-3 sm:px-4 py-2.5 rounded-xl transition-colors border ${
          isCurrent
            ? 'bg-amber-500/10 border-amber-400/30'
            : 'bg-transparent border-transparent hover:bg-white/[0.03] hover:border-white/[0.06]'
        }`}
      >
        <button
          type="button"
          onClick={() => onPlayTrack(track, listContext)}
          className="relative w-11 h-11 rounded-lg overflow-hidden bg-zinc-800 shrink-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
            <FileAudio className="w-5 h-5 text-zinc-500" />
          )}
          <span
            className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity ${
              isCurrent && isPlaying
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <Play className="w-4 h-4 text-amber-300 fill-amber-300" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onPlayTrack(track, listContext)}
          className="flex-1 min-w-0 text-left focus-visible:outline-none"
        >
          <div
            className={`text-sm font-medium truncate ${
              isCurrent ? 'text-amber-200' : 'text-zinc-100'
            }`}
          >
            {track.title}
          </div>
          <div className="mt-0.5 text-xs text-zinc-400 truncate">
            <span>{track.artist}</span>
            <span aria-hidden="true"> · </span>
            <span>{track.album}</span>
            <span aria-hidden="true"> · </span>
            <span
              className={
                track.isLossless ? 'text-amber-300/90 font-medium' : 'text-zinc-400'
              }
            >
              {track.format}
            </span>
            {track.sampleRate ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-nums">
                  {(track.sampleRate / 1000).toFixed(1)}kHz
                </span>
              </>
            ) : null}
          </div>
        </button>

        <div className="hidden sm:flex items-center gap-3 text-xs font-mono-nums text-zinc-400 shrink-0">
          {track.cachedOffline && (
            <span
              title="Cached offline on device"
              className="inline-flex items-center gap-1 text-emerald-400/90"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="w-11 text-right">{formatDuration(track.duration)}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(track.id)}
            aria-label={track.favorite ? 'Remove favorite' : 'Favorite track'}
            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-white/5 transition-colors"
          >
            <Heart
              className={`w-4 h-4 ${
                track.favorite ? 'fill-amber-400 text-amber-400' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onAddToQueue(track)}
            title="Add to queue"
            aria-label="Add to queue"
            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onEditTrack(track)}
            title="Edit metadata & playlists"
            aria-label="Edit track metadata"
            className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors"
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
                className="min-h-[40px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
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
                className="min-h-[40px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onRemoveFromPlaylist(playlistCtx.playlistId, track.id)
                }
                aria-label="Remove from playlist"
                className="min-h-[40px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            track.source !== 'sample' && (
              <button
                type="button"
                onClick={() => onDeleteTrack(track.id)}
                title="Remove from library"
                aria-label="Remove from library"
                className="min-h-[40px] min-w-[34px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )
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
      className={`space-y-6 rounded-2xl transition-colors ${
        isDragging ? 'ring-2 ring-amber-400/60 bg-amber-500/5' : ''
      }`}
    >
      {/* Storage Permission Gate when no device audio is loaded yet */}
      {tracks.length === 0 ? (
        <div className="rounded-2xl bg-zinc-900/75 border border-white/[0.08] px-6 py-12 sm:py-16 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8 text-amber-300" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-100">
              Grant Storage Permission to Read Device Audio
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {isNativeAndroid()
                ? 'Allow Vesper Audio to access your device audio storage so it can automatically read and display all FLAC, ALAC, WAV, MP3, OGG, and M4A tracks on your phone.'
                : 'Grant read permission to your music folder so Vesper Audio can scan your device audio files, read embedded cover art and lyrics, and cache tracks for offline playback.'}
            </p>
            {scanStatusText && (
              <p className="text-xs text-amber-300 pt-1">{scanStatusText}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={isScanning}
              onClick={onGrantFolderPermission}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 text-zinc-950 text-sm font-semibold hover:bg-amber-400 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-4 h-4" />
              <span>
                {isScanning ? 'Scanning Audio...' : 'Grant Storage Permission'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-zinc-900/75 border border-white/[0.08] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <ShieldCheck
                className={`w-4 h-4 ${
                  storagePermissionGranted ? 'text-emerald-400' : 'text-amber-300'
                }`}
              />
              <span>
                {isNativeAndroid()
                  ? 'Android MediaStore Audio Access Granted'
                  : 'Device Audio Storage Access'}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              {scanStatusText ||
                'Reading lossless FLAC, ALAC, WAV, and compressed audio directly from granted device storage.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isScanning}
              onClick={onGrantFolderPermission}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-4 h-4" />
              <span>
                {isScanning
                  ? 'Scanning...'
                  : isNativeAndroid()
                    ? 'Rescan Device Audio'
                    : 'Select Music Folder'}
              </span>
            </button>

            {hasSavedFolderHandle && (
              <button
                type="button"
                disabled={isScanning}
                onClick={onRescanSavedFolder}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Re-verify &amp; Rescan</span>
              </button>
            )}
          </div>
        </div>
      )}

      {tracks.length > 0 && (
        <>
          {/* Search & Library Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900/80 border border-white/[0.07] overflow-x-auto">
          {(
            [
              {id: 'tracks', label: 'Tracks'},
              {id: 'albums', label: 'Albums'},
              {id: 'artists', label: 'Artists'},
              {id: 'folders', label: 'Folders'},
              {id: 'playlists', label: 'Playlists'},
              {id: 'offline', label: 'Offline Cache'},
            ] as {id: LibraryTab; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onTabChange(tab.id);
                setSelectedGroup(null);
                if (tab.id !== 'playlists') onSelectPlaylist(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-zinc-800 text-amber-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterLosslessOnly((v) => !v)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              filterLosslessOnly
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Lossless Only
          </button>

          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, artist, FLAC..."
              className="w-full rounded-lg bg-zinc-900 border border-white/10 pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/50"
            />
          </div>
        </div>
      </div>

      {/* Offline Cache Summary Banner when on Offline tab */}
      {activeTab === 'offline' && (
        <div className="rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HardDrive className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">
                Offline IndexedDB Cache · {storageQuota.cachedTracksCount} tracks
              </div>
              <div className="text-xs text-zinc-400 font-mono-nums">
                Used {formatBytes(storageQuota.usageBytes)}
                {storageQuota.quotaBytes > 0
                  ? ` of ${formatBytes(storageQuota.quotaBytes)} available`
                  : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClearOfflineCache}
            className="px-3.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs font-medium text-zinc-300 hover:text-rose-300 hover:border-rose-400/30 transition-colors whitespace-nowrap shrink-0"
          >
            Clear Imported Cache
          </button>
        </div>
      )}

      {/* Playlists Tab */}
      {activeTab === 'playlists' ? (
        <div className="space-y-4">
          <form
            onSubmit={handleCreatePlaylistSubmit}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Create a new playlist..."
              className="flex-1 min-w-0 rounded-xl bg-zinc-900 border border-white/10 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/50"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Playlist</span>
            </button>
          </form>

          {activePlaylist ? (
            <div className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectPlaylist(null)}
                    className="text-xs text-amber-300 hover:underline mb-1"
                  >
                    All Playlists
                  </button>
                  <h3 className="font-display text-lg font-semibold text-zinc-100">
                    {activePlaylist.name}
                  </h3>
                  <p className="text-xs text-zinc-400 font-mono-nums">
                    {activePlaylistTracks.length} tracks
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {activePlaylistTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlayTrack(
                          activePlaylistTracks[0],
                          activePlaylistTracks,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play All</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onExportPlaylistM3u(activePlaylist)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 border border-white/10 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .M3U</span>
                  </button>
                </div>
              </div>

              {activePlaylistTracks.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-400">
                  No tracks in this playlist yet. Use the edit icon on any track
                  to add it here.
                </p>
              ) : (
                <div className="space-y-1">
                  {activePlaylistTracks.map((t, idx) =>
                    renderTrackRow(t, activePlaylistTracks, {
                      playlistId: activePlaylist.id,
                      index: idx,
                      total: activePlaylistTracks.length,
                    }),
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {playlists.map((pl) => (
                <div
                  key={pl.id}
                  className="rounded-xl bg-zinc-900/70 border border-white/[0.07] p-4 flex items-center justify-between gap-3 hover:border-amber-400/30 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPlaylist(pl.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="font-medium text-sm text-zinc-100 truncate">
                      {pl.name}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400 font-mono-nums">
                      {pl.trackIds.length} tracks
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(pl.id)}
                    aria-label={`Delete playlist ${pl.name}`}
                    className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {playlists.length === 0 && (
                <div className="col-span-full rounded-2xl bg-zinc-900/50 border border-white/[0.06] p-10 text-center text-sm text-zinc-400">
                  Create your first playlist above to organize albums, mixes, or
                  lossless sets.
                </div>
              )}
            </div>
          )}
        </div>
      ) : (activeTab === 'albums' || activeTab === 'artists' || activeTab === 'folders') &&
        !selectedGroup ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {(activeTab === 'albums'
            ? albums.map((a) => ({
                name: a.name,
                sub: a.artist,
                cover: a.cover,
                count: a.tracks.length,
              }))
            : activeTab === 'artists'
              ? artists.map((a) => ({
                  name: a.name,
                  sub: `${a.tracks.length} tracks`,
                  cover: a.cover,
                  count: a.tracks.length,
                }))
              : folders.map((f) => ({
                  name: f.name,
                  sub: `${f.tracks.length} audio files`,
                  cover: f.tracks[0]?.coverArtUrl,
                  count: f.tracks.length,
                }))
          ).map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setSelectedGroup(item.name)}
              className="group text-left rounded-2xl bg-zinc-900/70 border border-white/[0.07] p-3 hover:border-amber-400/35 transition-colors"
            >
              <div className="aspect-square rounded-xl overflow-hidden bg-zinc-800 flex items-center justify-center">
                {item.cover ? (
                  <img
                    src={item.cover}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <Disc3 className="w-10 h-10 text-zinc-600" />
                )}
              </div>
              <div className="mt-3 text-sm font-medium text-zinc-100 truncate">
                {item.name}
              </div>
              <div className="text-xs text-zinc-400 truncate">{item.sub}</div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-zinc-900/50 border border-white/[0.07] p-2 sm:p-3 space-y-1">
          {selectedGroup && (
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.06] mb-2">
              <div className="text-sm font-semibold text-zinc-100">
                {selectedGroup}
              </div>
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="text-xs text-amber-300 hover:underline"
              >
                Back to all {activeTab}
              </button>
            </div>
          )}

          {(() => {
            const visibleList = selectedGroup
              ? filteredTracks.filter((t) =>
                  activeTab === 'albums'
                    ? t.album === selectedGroup
                    : activeTab === 'artists'
                      ? t.artist === selectedGroup
                      : (t.folder || 'Root') === selectedGroup,
                )
              : filteredTracks;

            if (visibleList.length === 0) {
              return (
                <div className="py-12 text-center text-sm text-zinc-400">
                  No matching tracks found. Grant storage permission or drop audio
                  files here.
                </div>
              );
            }

            return visibleList.map((track) => renderTrackRow(track, visibleList));
          })()}
        </div>
      )}
        </>
      )}
    </div>
  );
};
