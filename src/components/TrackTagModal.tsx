import React, {useState} from 'react';
import {Check, X} from 'lucide-react';
import type {Playlist, Track} from '../types/audio';

interface TrackTagModalProps {
  track: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onSaveMetadata: (
    trackId: string,
    patch: {
      title: string;
      artist: string;
      album: string;
      genre?: string;
      year?: number;
    },
  ) => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
}

export const TrackTagModal: React.FC<TrackTagModalProps> = ({
  track,
  playlists,
  onClose,
  onSaveMetadata,
  onToggleTrackInPlaylist,
}) => {
  const [title, setTitle] = useState(track?.title || '');
  const [artist, setArtist] = useState(track?.artist || '');
  const [album, setAlbum] = useState(track?.album || '');
  const [genre, setGenre] = useState(track?.genre || '');
  const [year, setYear] = useState(track?.year ? String(track.year) : '');

  if (!track) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedYear = parseInt(year, 10);
    onSaveMetadata(track.id, {
      title: title.trim() || track.title,
      artist: artist.trim() || 'Unknown Artist',
      album: album.trim() || 'Unknown Album',
      genre: genre.trim() || undefined,
      year: !Number.isNaN(parsedYear) ? parsedYear : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/10 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-zinc-100">
            Track Tags &amp; Playlists
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/50"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Artist</label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/50"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Album</label>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/50"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Genre</label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/50"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Year</label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/50"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors"
          >
            Save Metadata Tags
          </button>
        </form>

        <div className="pt-3 border-t border-white/[0.07] space-y-2">
          <div className="text-xs font-medium text-zinc-400">
            Add to Playlist
          </div>
          {playlists.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No playlists created yet. Create one in the Playlists tab.
            </p>
          ) : (
            <div className="space-y-1.5">
              {playlists.map((pl) => {
                const included = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      included
                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <span className="truncate">{pl.name}</span>
                    {included && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
