import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Disc3,
  FileText,
  FolderOpen,
  HardDrive,
  Heart,
  Library,
  ListMusic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import {AndroidApkPanel} from './components/AndroidApkPanel';
import {AudioVisualizerCanvas} from './components/AudioVisualizerCanvas';
import {EqualizerPanel} from './components/EqualizerPanel';
import {LibraryPanel} from './components/LibraryPanel';
import {LyricsPanel} from './components/LyricsPanel';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {SplashScreenOverlay} from './components/SplashScreenOverlay';
import {TrackTagModal} from './components/TrackTagModal';
import {VisualizerStagePanel} from './components/VisualizerStagePanel';
import {
  checkNativeAudioPermission,
  collectAudioAndLrcFromDirectory,
  hideNativeSplash,
  isNativeAndroid,
  requestAndScanNativeAudio,
  scanNativeAudioOnly,
  supportsDirectoryPicker,
  supportsWebkitDirectory,
} from './lib/androidBridge';
import {audioEngine} from './lib/audioEngine';
import {
  extractAudioMetadata,
  formatBytes,
  formatDuration,
  parseLrc,
} from './lib/audioMetadata';
import {
  clearAudioCacheOnly,
  deletePlaylistFromDb,
  deleteTrackFromDb,
  getStorageQuotaInfo,
  loadAllTracksFromDb,
  loadCustomPresets,
  loadDirectoryHandle,
  loadPlaybackResume,
  loadPlaylistsFromDb,
  loadSettings,
  removeSampleTracksFromDb,
  saveCustomPresets,
  saveDirectoryHandle,
  savePlaybackResume,
  savePlaylistToDb,
  saveSettings,
  saveTrackLyrics,
  saveTrackToDb,
  updateTrackMetadataInDb,
} from './lib/storageDb';
import type {
  AudioEngineSettings,
  EqPreset,
  LibraryTab,
  LyricsData,
  Playlist,
  RepeatMode,
  StorageQuotaInfo,
  Track,
  VisualizerMode,
} from './types/audio';

type MainView = 'library' | 'visualizer' | 'equalizer' | 'lyrics' | 'android';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setView] = useState<MainView>('library');
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('tracks');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isCrossfading, setIsCrossfading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [abLoop, setAbLoop] = useState<{a: number | null; b: number | null}>({
    a: null,
    b: null,
  });

  const [settings, setSettings] = useState<AudioEngineSettings>({
    eqEnabled: true,
    preamp: 0,
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    activePresetId: 'audiophile',
    bassBoost: 1.5,
    spatialWidth: 18,
    limiterEnabled: true,
    crossfadeSeconds: 4,
    gaplessEnabled: true,
    playbackSpeed: 1,
    volume: 0.85,
    muted: false,
    visualizerMode: 'spectrum',
  });
  const [customPresets, setCustomPresets] = useState<EqPreset[]>([]);

  const [storagePermissionGranted, setStoragePermissionGranted] =
    useState(false);
  const [savedDirHandle, setSavedDirHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatusText, setScanStatusText] = useState<string | null>(null);
  const [storageQuota, setStorageQuota] = useState<StorageQuotaInfo>({
    usageBytes: 0,
    quotaBytes: 0,
    cachedTracksCount: 0,
  });

  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const queueRef = useRef<Track[]>(queue);
  const currentTrackIdRef = useRef<string | null>(currentTrackId);
  const repeatRef = useRef<RepeatMode>(repeat);
  const shuffleRef = useRef<boolean>(shuffle);
  const sleepEndOfTrackRef = useRef<boolean>(sleepEndOfTrack);
  const tracksRef = useRef<Track[]>(tracks);

  queueRef.current = queue;
  currentTrackIdRef.current = currentTrackId;
  repeatRef.current = repeat;
  shuffleRef.current = shuffle;
  sleepEndOfTrackRef.current = sleepEndOfTrack;
  tracksRef.current = tracks;

  const folderAccessInputRef = useRef<HTMLInputElement | null>(null);
  const audioAccessInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || null,
    [tracks, currentTrackId],
  );

  const refreshQuota = useCallback(async (trackList: Track[]) => {
    const cachedCount = trackList.filter((t) => t.cachedOffline).length;
    const quota = await getStorageQuotaInfo(cachedCount);
    setStorageQuota(quota);
  }, []);

  // Compute next track for queue & crossfade preloading
  const getAdjacentTrack = useCallback(
    (dir: 1 | -1): Track | null => {
      const activeList =
        queueRef.current.length > 0 ? queueRef.current : tracksRef.current;
      if (activeList.length === 0) return null;

      const idx = activeList.findIndex(
        (t) => t.id === currentTrackIdRef.current,
      );
      if (dir === 1 && shuffleRef.current && activeList.length > 1) {
        const candidates = activeList.filter(
          (t) => t.id !== currentTrackIdRef.current,
        );
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      if (idx === -1) return activeList[0];
      const nextIdx = idx + dir;
      if (nextIdx >= 0 && nextIdx < activeList.length) {
        return activeList[nextIdx];
      }
      if (repeatRef.current === 'all') {
        return dir === 1 ? activeList[0] : activeList[activeList.length - 1];
      }
      return null;
    },
    [],
  );

  const playTrackItem = useCallback(
    async (
      track: Track,
      listContext?: Track[],
      startTime = 0,
      useCrossfade = false,
    ) => {
      if (listContext && listContext.length > 0) {
        setQueue(listContext);
      } else if (queueRef.current.length === 0) {
        setQueue(tracksRef.current);
      }

      setCurrentTrackId(track.id);
      setAbLoop({a: null, b: null});
      setDuration(track.duration);
      setCurrentTime(startTime);

      await audioEngine.playTrack(track, startTime, useCrossfade);

      const updated = await updateTrackMetadataInDb(track.id, {
        playCount: (track.playCount || 0) + 1,
      });
      if (updated) {
        setTracks((prev) => prev.map((t) => (t.id === track.id ? updated : t)));
      }
    },
    [],
  );

  const handleNext = useCallback(
    (manual = true) => {
      if (!manual && repeatRef.current === 'one') {
        const cur = tracksRef.current.find(
          (t) => t.id === currentTrackIdRef.current,
        );
        if (cur) {
          void playTrackItem(cur, undefined, 0, false);
          return;
        }
      }
      const next = getAdjacentTrack(1);
      if (next) {
        void playTrackItem(next, undefined, 0, manual);
      } else {
        audioEngine.pause();
        setIsPlaying(false);
      }
    },
    [getAdjacentTrack, playTrackItem],
  );

  const handlePrev = useCallback(() => {
    if (audioEngine.getCurrentTime() > 3) {
      audioEngine.seek(0);
      return;
    }
    const prev = getAdjacentTrack(-1);
    if (prev) {
      void playTrackItem(prev, undefined, 0, true);
    }
  }, [getAdjacentTrack, playTrackItem]);

  // Keep preloaded next track synced to audioEngine for auto crossfade
  useEffect(() => {
    if (repeat === 'one') {
      audioEngine.setPreloadedNextTrack(null);
      return;
    }
    const next = getAdjacentTrack(1);
    audioEngine.setPreloadedNextTrack(next);
  }, [currentTrackId, queue, tracks, shuffle, repeat, getAdjacentTrack]);

  // Wire audio engine callbacks & Media Session
  useEffect(() => {
    audioEngine.setCallbacks({
      onTimeUpdate: (cur, dur) => {
        setCurrentTime(cur);
        if (dur > 0) setDuration(dur);
        setIsCrossfading(audioEngine.getIsCrossfading());
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
      },
      onCrossfadeStart: (nextTrackId) => {
        setCurrentTrackId(nextTrackId);
        setIsCrossfading(true);
      },
      onTrackEnded: () => {
        if (sleepEndOfTrackRef.current) {
          setSleepEndOfTrack(false);
          audioEngine.pause();
          setIsPlaying(false);
          showToast('Sleep timer stopped playback at end of track.');
          return;
        }
        handleNext(false);
      },
      onError: (msg) => {
        showToast(msg);
      },
    });

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => {
        void audioEngine.togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioEngine.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        handlePrev();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        handleNext(true);
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          audioEngine.seek(details.seekTime);
        }
      });
    }
  }, [handleNext, handlePrev, showToast]);

  // Bootstrap library, settings, and native splash
  useEffect(() => {
    let mounted = true;
    (async () => {
      await hideNativeSplash();
      await removeSampleTracksFromDb();

      const [
        savedSettings,
        savedCustomPresets,
        savedPlaylists,
        existingTracks,
        dirHandle,
        resume,
        nativePerm,
      ] = await Promise.all([
        loadSettings(),
        loadCustomPresets(),
        loadPlaylistsFromDb(),
        loadAllTracksFromDb(),
        loadDirectoryHandle(),
        loadPlaybackResume(),
        checkNativeAudioPermission(),
      ]);

      if (!mounted) return;
      setSettings(savedSettings);
      audioEngine.updateSettings(savedSettings);
      setCustomPresets(savedCustomPresets);
      setPlaylists(savedPlaylists);
      if (dirHandle) setSavedDirHandle(dirHandle);

      let initialTracks = existingTracks;
      if (nativePerm) {
        setStoragePermissionGranted(true);
        try {
          const nativeTracks = await scanNativeAudioOnly();
          for (const t of nativeTracks) {
            await saveTrackToDb(t);
          }
          const merged = await loadAllTracksFromDb();
          const nativeUrlMap = new Map(
            nativeTracks.map((t) => [t.id, t.streamUrl]),
          );
          initialTracks = merged.map((t) =>
            nativeUrlMap.has(t.id)
              ? {...t, streamUrl: nativeUrlMap.get(t.id)}
              : t,
          );
        } catch {
          // Keep cached tracks if MediaStore scan fails
        }
      } else if (existingTracks.length > 0) {
        setStoragePermissionGranted(true);
      }

      if (!mounted) return;
      setTracks(initialTracks);
      setQueue(initialTracks);
      void refreshQuota(initialTracks);

      const resumeTrack =
        initialTracks.find((t) => t.id === resume.trackId) || initialTracks[0];
      if (resumeTrack) {
        setCurrentTrackId(resumeTrack.id);
        setDuration(resumeTrack.duration);
        setCurrentTime(resume.position || 0);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [refreshQuota]);

  // Persist playback resume periodically
  useEffect(() => {
    if (!currentTrackId) return;
    const timer = window.setInterval(() => {
      void savePlaybackResume(currentTrackId, audioEngine.getCurrentTime());
    }, 3000);
    return () => window.clearInterval(timer);
  }, [currentTrackId]);

  // Sleep Timer countdown & gentle 10-second fade-out
  useEffect(() => {
    if (!sleepEndAt) {
      audioEngine.setSleepFadeMultiplier(1);
      return;
    }
    const timer = window.setInterval(() => {
      const remainingMs = sleepEndAt - Date.now();
      if (remainingMs <= 0) {
        audioEngine.pause();
        audioEngine.setSleepFadeMultiplier(1);
        setSleepEndAt(null);
        setIsPlaying(false);
        showToast('Sleep timer paused playback.');
      } else if (remainingMs < 10000) {
        audioEngine.setSleepFadeMultiplier(remainingMs / 10000);
      } else {
        audioEngine.setSleepFadeMultiplier(1);
      }
    }, 400);
    return () => window.clearInterval(timer);
  }, [sleepEndAt, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        void audioEngine.togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        audioEngine.seek(audioEngine.getCurrentTime() + 5);
      } else if (e.code === 'ArrowLeft') {
        audioEngine.seek(audioEngine.getCurrentTime() - 5);
      } else if (e.key.toLowerCase() === 'm') {
        const next = {...settings, muted: !settings.muted};
        setSettings(next);
        audioEngine.updateSettings(next);
        void saveSettings(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings]);

  const handleUpdateSettings = useCallback((next: AudioEngineSettings) => {
    setSettings(next);
    audioEngine.updateSettings(next);
    void saveSettings(next);
  }, []);

  const ingestFiles = useCallback(
    async (
      entries: {file: File; folder?: string}[],
      lrcMap: Map<string, File>,
    ) => {
      setIsScanning(true);
      setScanStatusText(`Reading metadata from ${entries.length} audio files...`);
      const imported: Track[] = [];

      // Also collect any .lrc files that came directly in entries
      const audioEntries: {file: File; folder?: string}[] = [];
      for (const item of entries) {
        if (/\.lrc$/i.test(item.file.name)) {
          const key = item.file.name.replace(/\.lrc$/i, '').toLowerCase();
          lrcMap.set(key, item.file);
        } else {
          audioEntries.push(item);
        }
      }

      for (let i = 0; i < audioEntries.length; i++) {
        const {file, folder} = audioEntries[i];
        setScanStatusText(
          `Caching ${i + 1}/${audioEntries.length}: ${file.name}`,
        );
        const meta = await extractAudioMetadata(file);
        const baseKey = file.name.replace(/\.[^/.]+$/, '').toLowerCase();
        const matchingLrc = lrcMap.get(baseKey);
        let lyrics = meta.lyrics;
        if (!lyrics && matchingLrc) {
          lyrics = parseLrc(await matchingLrc.text());
        }

        const id = `dev-${file.name}-${file.size}-${file.lastModified}`;
        const track: Track = {
          id,
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          duration: meta.duration || 0,
          format: meta.format,
          isLossless: meta.isLossless,
          sampleRate: meta.sampleRate,
          bitDepth: meta.bitDepth,
          bitrate: meta.bitrate,
          channels: meta.channels,
          size: file.size,
          year: meta.year,
          genre: meta.genre,
          folder: folder || 'Imported Files',
          lyrics,
          favorite: false,
          playCount: 0,
          dateAdded: Date.now(),
          source: 'device',
          cachedOffline: true,
          fileName: file.name,
        };

        const hydrated = await saveTrackToDb(track, file, meta.coverArtBlob);
        imported.push(hydrated);
      }

      const allTracks = await loadAllTracksFromDb();
      setTracks(allTracks);
      setQueue(allTracks);
      setStoragePermissionGranted(true);
      setIsScanning(false);
      setScanStatusText(
        imported.length > 0
          ? `Cached ${imported.length} device audio tracks for offline playback.`
          : 'No supported audio files found in selection.',
      );
      void refreshQuota(allTracks);

      if (imported.length > 0 && !currentTrackIdRef.current) {
        void playTrackItem(imported[0], allTracks);
      }
    },
    [playTrackItem, refreshQuota],
  );

  const scanDirectoryHandle = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      setIsScanning(true);
      setScanStatusText(`Scanning "${handle.name}"...`);
      try {
        const {audioFiles, lrcFiles} =
          await collectAudioAndLrcFromDirectory(handle);
        await ingestFiles(audioFiles, lrcFiles);
      } catch (err) {
        setIsScanning(false);
        setScanStatusText(
          err instanceof Error ? err.message : 'Folder scan cancelled.',
        );
      }
    },
    [ingestFiles],
  );

  const handleGrantStoragePermission = async () => {
    if (isNativeAndroid()) {
      setIsScanning(true);
      setScanStatusText('Requesting Android audio storage permission...');
      try {
        const res = await requestAndScanNativeAudio();
        if (!res.granted) {
          setIsScanning(false);
          setScanStatusText(
            'Audio storage permission denied. Allow access in Android Settings to read device music.',
          );
          return;
        }
        setStoragePermissionGranted(true);
        for (const t of res.tracks) {
          await saveTrackToDb(t);
        }
        const merged = await loadAllTracksFromDb();
        // Restore native streamUrl which isn't stored as blob
        const nativeUrlMap = new Map(res.tracks.map((t) => [t.id, t.streamUrl]));
        const hydrated = merged.map((t) =>
          nativeUrlMap.has(t.id)
            ? {...t, streamUrl: nativeUrlMap.get(t.id)}
            : t,
        );
        setTracks(hydrated);
        setQueue(hydrated);
        setIsScanning(false);
        setScanStatusText(`Loaded ${res.tracks.length} tracks from device MediaStore.`);
        void refreshQuota(hydrated);
      } catch (err) {
        setIsScanning(false);
        setScanStatusText(
          err instanceof Error ? err.message : 'Failed to read MediaStore.',
        );
      }
      return;
    }

    if (supportsDirectoryPicker()) {
      try {
        const picker = (
          window as unknown as {
            showDirectoryPicker: (opts?: {
              mode?: string;
            }) => Promise<FileSystemDirectoryHandle>;
          }
        ).showDirectoryPicker;
        const handle = await picker({mode: 'read'});
        await saveDirectoryHandle(handle);
        setSavedDirHandle(handle);
        await scanDirectoryHandle(handle);
      } catch {
        // User cancelled directory picker
      }
    } else if (supportsWebkitDirectory()) {
      folderAccessInputRef.current?.click();
    } else {
      audioAccessInputRef.current?.click();
    }
  };

  const handleRescanSavedFolder = async () => {
    if (!savedDirHandle) return;
    try {
      const permHandle = savedDirHandle as FileSystemDirectoryHandle & {
        requestPermission?: (opts: {mode: string}) => Promise<PermissionState>;
      };
      if (permHandle.requestPermission) {
        const state = await permHandle.requestPermission({mode: 'read'});
        if (state !== 'granted') {
          setScanStatusText('Folder read permission was not granted.');
          return;
        }
      }
      await scanDirectoryHandle(savedDirHandle);
    } catch {
      setScanStatusText('Please re-select your music folder to refresh permissions.');
    }
  };

  const handlePickFiles = (files: FileList) => {
    const entries = Array.from(files).map((file) => ({
      file,
      folder: 'Imported Files',
    }));
    void ingestFiles(entries, new Map());
  };

  const handlePickFolderFallback = (files: FileList) => {
    const entries = Array.from(files).map((file) => {
      const rel = (file as File & {webkitRelativePath?: string})
        .webkitRelativePath;
      const folder = rel ? rel.split('/').slice(0, -1).join('/') : 'Device Folder';
      return {file, folder};
    });
    void ingestFiles(entries, new Map());
  };

  const handleToggleFavorite = async (trackId: string) => {
    const target = tracks.find((t) => t.id === trackId);
    if (!target) return;
    const updated = await updateTrackMetadataInDb(trackId, {
      favorite: !target.favorite,
    });
    if (updated) {
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    await deleteTrackFromDb(trackId);
    const nextTracks = tracks.filter((t) => t.id !== trackId);
    setTracks(nextTracks);
    setQueue((prev) => prev.filter((t) => t.id !== trackId));
    void refreshQuota(nextTracks);
    if (currentTrackId === trackId) {
      audioEngine.pause();
      setIsPlaying(false);
      setCurrentTrackId(nextTracks[0]?.id || null);
    }
  };

  const handleClearOfflineCache = async () => {
    await clearAudioCacheOnly();
    const remaining = await loadAllTracksFromDb();
    setTracks(remaining);
    setQueue(remaining);
    void refreshQuota(remaining);
    showToast('Cleared imported offline audio cache.');
  };

  const handleSaveLyrics = async (trackId: string, lyrics: LyricsData) => {
    const updated = await saveTrackLyrics(trackId, lyrics);
    if (updated) {
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      showToast('Lyrics saved offline.');
    }
  };

  const handleCreatePlaylist = async (name: string) => {
    const pl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await savePlaylistToDb(pl);
    setPlaylists((prev) => [...prev, pl]);
    setSelectedPlaylistId(pl.id);
  };

  const handleDeletePlaylist = async (id: string) => {
    await deletePlaylistFromDb(id);
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
    if (selectedPlaylistId === id) setSelectedPlaylistId(null);
  };

  const handleToggleTrackInPlaylist = async (
    playlistId: string,
    trackId: string,
  ) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const exists = target.trackIds.includes(trackId);
    const updated: Playlist = {
      ...target,
      trackIds: exists
        ? target.trackIds.filter((id) => id !== trackId)
        : [...target.trackIds, trackId],
      updatedAt: Date.now(),
    };
    await savePlaylistToDb(updated);
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? updated : p)),
    );
  };

  const handleMovePlaylistTrack = async (
    playlistId: string,
    fromIdx: number,
    toIdx: number,
  ) => {
    const target = playlists.find((p) => p.id === playlistId);
    if (!target) return;
    const nextIds = [...target.trackIds];
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);
    const updated: Playlist = {...target, trackIds: nextIds, updatedAt: Date.now()};
    await savePlaylistToDb(updated);
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? updated : p)),
    );
  };

  const handleExportPlaylistM3u = (playlist: Playlist) => {
    const byId = new Map(tracks.map((t) => [t.id, t]));
    const lines = ['#EXTM3U'];
    for (const id of playlist.trackIds) {
      const t = byId.get(id);
      if (t) {
        lines.push(`#EXTINF:${Math.round(t.duration)},${t.artist} - ${t.title}`);
        lines.push(t.fileName || `${t.title}.${t.format.toLowerCase()}`);
      }
    }
    const blob = new Blob([lines.join('\n')], {type: 'audio/x-mpegurl'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name}.m3u`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveCustomPreset = async (name: string) => {
    const preset: EqPreset = {
      id: `custom-${Date.now()}`,
      name,
      preamp: settings.preamp,
      gains: [...settings.gains],
      isCustom: true,
    };
    const next = [...customPresets, preset];
    setCustomPresets(next);
    await saveCustomPresets(next);
    handleUpdateSettings({...settings, activePresetId: preset.id});
    showToast(`Saved EQ profile "${name}".`);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    setCustomPresets(next);
    await saveCustomPresets(next);
  };

  const handleSetAbPoint = (point: 'a' | 'b' | 'clear') => {
    if (point === 'clear') {
      setAbLoop({a: null, b: null});
      audioEngine.setAbLoop(null, null);
      return;
    }
    const cur = audioEngine.getCurrentTime();
    const next =
      point === 'a' ? {a: cur, b: abLoop.b} : {a: abLoop.a, b: cur};
    setAbLoop(next);
    audioEngine.setAbLoop(next.a, next.b);
  };

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => t.favorite),
    [tracks],
  );
  const losslessTracks = useMemo(
    () => tracks.filter((t) => t.isLossless),
    [tracks],
  );

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <input
        ref={folderAccessInputRef}
        type="file"
        multiple
        {...({webkitdirectory: '', directory: ''} as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={(e) => {
          if (e.target.files?.length) handlePickFolderFallback(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={audioAccessInputRef}
        type="file"
        multiple
        accept="audio/*,.flac,.wav,.alac,.aac,.ogg,.opus,.m4a,.mp3,.aiff,.lrc"
        onChange={(e) => {
          if (e.target.files?.length) handlePickFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <SplashScreenOverlay
        visible={showSplash}
        onComplete={() => setShowSplash(false)}
      />

      {/* Desktop 3-Zone Top Bar */}
      <header className="hidden lg:flex items-center justify-between gap-8 px-6 h-16 border-b border-white/[0.07] bg-[#09090b]/95 backdrop-blur-md sticky top-0 z-30">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => setView('library')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none"
        >
          <img
            src="/pwa-192x192.png"
            alt="Vesper Audio icon"
            className="w-7 h-7 rounded-lg object-cover border border-amber-400/25"
          />
          <span className="font-display text-lg font-semibold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
            Vesper Audio
          </span>
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="flex items-center gap-7 text-sm font-medium">
          {(
            [
              {id: 'library', label: 'Library'},
              {id: 'visualizer', label: 'Visualizer'},
              {id: 'equalizer', label: 'Equalizer'},
              {id: 'lyrics', label: 'Lyrics'},
              {id: 'android', label: 'Android APK'},
            ] as {id: MainView; label: string}[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                view === item.id
                  ? 'border-amber-400 text-amber-200'
                  : 'border-transparent text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => void handleGrantStoragePermission()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Grant Storage</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (52px) */}
      <header className="flex lg:hidden items-center justify-between px-4 h-[52px] pt-safe border-b border-white/[0.07] bg-[#09090b]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Vesper Audio"
            className="w-6 h-6 rounded-md object-cover border border-amber-400/25 shrink-0"
          />
          <span className="font-display text-base font-semibold text-zinc-100 truncate">
            Vesper Audio
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setView('android')}
            aria-label="Android APK & Install"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5"
          >
            <Smartphone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleGrantStoragePermission()}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Grant Storage
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-white/[0.07] p-5 space-y-6">
          <div className="space-y-6">
            <div>
              <div className="text-xs font-medium text-zinc-500 mb-2.5 px-2">
                Collections
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setView('library');
                    setLibraryTab('tracks');
                    setSelectedPlaylistId(null);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm text-zinc-200 hover:bg-white/[0.04] transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Library className="w-4 h-4 text-amber-300" />
                    <span>All Tracks</span>
                  </span>
                  <span className="text-xs font-mono-nums text-zinc-500">
                    {tracks.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (losslessTracks.length > 0) {
                      void playTrackItem(losslessTracks[0], losslessTracks);
                      setView('visualizer');
                    }
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm text-zinc-300 hover:bg-white/[0.04] transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>Lossless Masters</span>
                  </span>
                  <span className="text-xs font-mono-nums text-zinc-500">
                    {losslessTracks.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (favoriteTracks.length > 0) {
                      void playTrackItem(favoriteTracks[0], favoriteTracks);
                      setView('visualizer');
                    } else {
                      showToast('Tap the heart icon on any track to favorite it.');
                    }
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm text-zinc-300 hover:bg-white/[0.04] transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Heart className="w-4 h-4 text-amber-300" />
                    <span>Favorites</span>
                  </span>
                  <span className="text-xs font-mono-nums text-zinc-500">
                    {favoriteTracks.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('library');
                    setLibraryTab('offline');
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm text-zinc-300 hover:bg-white/[0.04] transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <HardDrive className="w-4 h-4 text-emerald-400" />
                    <span>Offline Cache</span>
                  </span>
                  <span className="text-xs font-mono-nums text-zinc-500">
                    {storageQuota.cachedTracksCount}
                  </span>
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2.5 px-2">
                <span className="text-xs font-medium text-zinc-500">
                  Playlists
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setView('library');
                    setLibraryTab('playlists');
                  }}
                  className="text-xs text-amber-300 hover:underline"
                >
                  Manage
                </button>
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {playlists.length === 0 ? (
                  <p className="px-2 text-xs text-zinc-500">
                    No playlists yet
                  </p>
                ) : (
                  playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        setView('library');
                        setLibraryTab('playlists');
                        setSelectedPlaylistId(pl.id);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                        selectedPlaylistId === pl.id && libraryTab === 'playlists'
                          ? 'bg-amber-500/15 text-amber-200'
                          : 'text-zinc-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <ListMusic className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span className="truncate">{pl.name}</span>
                      </span>
                      <span className="font-mono-nums text-zinc-500 shrink-0">
                        {pl.trackIds.length}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/[0.07]">
            <OfflineIndicator />
            <div className="text-xs text-zinc-400 space-y-1">
              <div className="flex items-center justify-between">
                <span>Local Cache</span>
                <span className="font-mono-nums text-zinc-300">
                  {formatBytes(storageQuota.usageBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Crossfade</span>
                <span className="font-mono-nums text-amber-300">
                  {settings.crossfadeSeconds > 0
                    ? `${settings.crossfadeSeconds}s`
                    : 'Gapless'}
                </span>
              </div>
            </div>
            <PWAInstallButton />
          </div>
        </aside>

        {/* Center Main Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-28 space-y-5">
          {/* Mobile inline compact Now Playing banner (non-sticky so mobile fixed height stays < 15%) */}
          {currentTrack && view !== 'visualizer' && (
            <div className="lg:hidden rounded-2xl bg-zinc-900/90 border border-white/[0.08] p-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setView('visualizer')}
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden bg-zinc-800 shrink-0">
                  {currentTrack.coverArtUrl ? (
                    <img
                      src={currentTrack.coverArtUrl}
                      alt={currentTrack.album}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc3 className="w-5 h-5 m-3 text-zinc-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-zinc-100 truncate">
                    {currentTrack.title}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">
                    {currentTrack.artist} · {currentTrack.format}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => void audioEngine.togglePlayPause()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-amber-500 text-zinc-950 shrink-0"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNext(true)}
                aria-label="Next track"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-zinc-800 text-zinc-200 shrink-0"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          )}

          {view === 'library' && (
            <LibraryPanel
              tracks={tracks}
              playlists={playlists}
              currentTrackId={currentTrackId}
              isPlaying={isPlaying}
              activeTab={libraryTab}
              selectedPlaylistId={selectedPlaylistId}
              searchQuery={searchQuery}
              storagePermissionGranted={storagePermissionGranted}
              hasSavedFolderHandle={Boolean(savedDirHandle)}
              isScanning={isScanning}
              scanStatusText={scanStatusText}
              storageQuota={storageQuota}
              onTabChange={setLibraryTab}
              onSelectPlaylist={setSelectedPlaylistId}
              onSearchChange={setSearchQuery}
              onGrantFolderPermission={() => void handleGrantStoragePermission()}
              onRescanSavedFolder={() => void handleRescanSavedFolder()}
              onPickFiles={handlePickFiles}
              onPlayTrack={(t, list) => void playTrackItem(t, list, 0, true)}
              onAddToQueue={(t) => {
                setQueue((prev) => [...prev, t]);
                showToast(`Added "${t.title}" to queue.`);
              }}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onDeleteTrack={(id) => void handleDeleteTrack(id)}
              onEditTrack={setEditingTrack}
              onCreatePlaylist={(name) => void handleCreatePlaylist(name)}
              onDeletePlaylist={(id) => void handleDeletePlaylist(id)}
              onRemoveFromPlaylist={(plId, trId) =>
                void handleToggleTrackInPlaylist(plId, trId)
              }
              onMovePlaylistTrack={(plId, from, to) =>
                void handleMovePlaylistTrack(plId, from, to)
              }
              onExportPlaylistM3u={handleExportPlaylistM3u}
              onClearOfflineCache={() => void handleClearOfflineCache()}
            />
          )}

          {view === 'visualizer' && (
            <VisualizerStagePanel
              track={currentTrack}
              queue={queue}
              isPlaying={isPlaying}
              isCrossfading={isCrossfading}
              currentTime={currentTime}
              duration={duration}
              settings={settings}
              shuffle={shuffle}
              repeat={repeat}
              abLoop={abLoop}
              onTogglePlay={() => void audioEngine.togglePlayPause()}
              onPrev={handlePrev}
              onNext={() => handleNext(true)}
              onSeek={(sec) => audioEngine.seek(sec)}
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeat((r) =>
                  r === 'off' ? 'all' : r === 'all' ? 'one' : 'off',
                )
              }
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onChangeVisualizerMode={(mode: VisualizerMode) =>
                handleUpdateSettings({...settings, visualizerMode: mode})
              }
              onChangeSpeed={(speed) =>
                handleUpdateSettings({...settings, playbackSpeed: speed})
              }
              onSetAbPoint={handleSetAbPoint}
              onPlayFromQueue={(t) => void playTrackItem(t, queue, 0, true)}
              onRemoveFromQueue={(idx) =>
                setQueue((prev) => prev.filter((_, i) => i !== idx))
              }
              onClearQueue={() => setQueue([])}
            />
          )}

          {view === 'equalizer' && (
            <EqualizerPanel
              settings={settings}
              customPresets={customPresets}
              onChange={handleUpdateSettings}
              onSaveCustomPreset={(name) => void handleSaveCustomPreset(name)}
              onDeleteCustomPreset={(id) => void handleDeleteCustomPreset(id)}
            />
          )}

          {view === 'lyrics' && (
            <LyricsPanel
              track={currentTrack}
              currentTime={currentTime}
              onSeek={(sec) => audioEngine.seek(sec)}
              onSaveLyrics={(id, lyr) => void handleSaveLyrics(id, lyr)}
            />
          )}

          {view === 'android' && (
            <AndroidApkPanel onReplaySplash={() => setShowSplash(true)} />
          )}
        </main>
      </div>

      {/* Desktop Fixed Studio Transport Bar */}
      <footer className="hidden lg:block fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.08] bg-[#0b0b0e]/95 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-6 h-20 grid grid-cols-12 items-center gap-4">
          {/* Track Info */}
          <div className="col-span-3 flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setView('visualizer')}
              className="w-12 h-12 rounded-xl overflow-hidden bg-zinc-800 border border-white/10 shrink-0"
            >
              {currentTrack?.coverArtUrl ? (
                <img
                  src={currentTrack.coverArtUrl}
                  alt={currentTrack.album}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Disc3 className="w-5 h-5 m-3.5 text-zinc-500" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-zinc-100 truncate">
                {currentTrack?.title || 'No track loaded'}
              </div>
              <div className="text-xs text-zinc-400 truncate">
                {currentTrack
                  ? `${currentTrack.artist} · ${currentTrack.format}`
                  : 'Select audio from library'}
              </div>
            </div>
            {currentTrack && (
              <button
                type="button"
                onClick={() => void handleToggleFavorite(currentTrack.id)}
                aria-label="Favorite current track"
                className="p-2 rounded-lg text-zinc-400 hover:text-amber-300"
              >
                <Heart
                  className={`w-4 h-4 ${
                    currentTrack.favorite
                      ? 'fill-amber-400 text-amber-400'
                      : ''
                  }`}
                />
              </button>
            )}
          </div>

          {/* Center Transport & Scrub */}
          <div className="col-span-6 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShuffle((s) => !s)}
                aria-label="Toggle shuffle"
                className={`p-2 rounded-lg transition-colors ${
                  shuffle ? 'text-amber-300' : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous track"
                className="p-2 rounded-lg text-zinc-200 hover:bg-white/5"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void audioEngine.togglePlayPause()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-amber-500 text-zinc-950 hover:bg-amber-400 transition-transform active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNext(true)}
                aria-label="Next track"
                className="p-2 rounded-lg text-zinc-200 hover:bg-white/5"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setRepeat((r) =>
                    r === 'off' ? 'all' : r === 'all' ? 'one' : 'off',
                  )
                }
                aria-label={`Repeat mode ${repeat}`}
                className={`p-2 rounded-lg transition-colors ${
                  repeat !== 'off'
                    ? 'text-amber-300'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {repeat === 'one' ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="w-full max-w-xl flex items-center gap-2.5">
              <span className="text-[11px] font-mono-nums text-zinc-400 w-10 text-right">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                onChange={(e) => audioEngine.seek(parseFloat(e.target.value))}
                aria-label="Seek timeline"
                style={{
                  background: `linear-gradient(to right, #e5b869 ${progressPct}%, rgba(255,255,255,0.12) ${progressPct}%)`,
                }}
                className="studio-range flex-1 h-1 rounded-full"
              />
              <span className="text-[11px] font-mono-nums text-zinc-400 w-10">
                {formatDuration(duration)}
              </span>
            </div>
          </div>

          {/* Right Mini Visualizer, Sleep Timer & Volume */}
          <div className="col-span-3 flex items-center justify-end gap-3 relative">
            <button
              type="button"
              onClick={() => setView('visualizer')}
              title="Open full visualizer"
              className="w-20 h-9 rounded-lg bg-zinc-950/90 border border-white/[0.06] px-1.5 py-1 hidden xl:block"
            >
              <AudioVisualizerCanvas
                mode="spectrum"
                isPlaying={isPlaying}
                compact
              />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSleepMenu((v) => !v)}
                aria-label="Sleep timer"
                title="Sleep timer"
                className={`p-2 rounded-lg transition-colors ${
                  sleepEndAt || sleepEndOfTrack
                    ? 'text-amber-300 bg-amber-500/15'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
              {showSleepMenu && (
                <div className="absolute bottom-12 right-0 w-48 rounded-xl bg-zinc-900 border border-white/10 p-2 shadow-2xl space-y-1 z-40">
                  <div className="px-2 py-1 text-[11px] font-medium text-zinc-400">
                    Sleep Timer
                  </div>
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setSleepEndAt(Date.now() + mins * 60 * 1000);
                        setSleepEndOfTrack(false);
                        setShowSleepMenu(false);
                        showToast(`Sleep timer set for ${mins} minutes.`);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-white/5"
                    >
                      In {mins} minutes
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setSleepEndAt(null);
                      setSleepEndOfTrack(true);
                      setShowSleepMenu(false);
                      showToast('Playback will pause after current track.');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-white/5"
                  >
                    End of current track
                  </button>
                  {(sleepEndAt || sleepEndOfTrack) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSleepEndAt(null);
                        setSleepEndOfTrack(false);
                        setShowSleepMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-rose-300 hover:bg-white/5"
                    >
                      Cancel timer
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({...settings, muted: !settings.muted})
                }
                aria-label={settings.muted ? 'Unmute' : 'Mute'}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100"
              >
                {settings.muted || settings.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={settings.muted ? 0 : settings.volume}
                onChange={(e) =>
                  handleUpdateSettings({
                    ...settings,
                    muted: false,
                    volume: parseFloat(e.target.value),
                  })
                }
                aria-label="Master volume"
                className="studio-range w-24"
              />
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (56px) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe bg-[#09090b]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-4 items-center">
        {(
          [
            {id: 'library', label: 'Library', icon: Library},
            {id: 'visualizer', label: 'Player', icon: Waves},
            {id: 'equalizer', label: 'Equalizer', icon: Sliders},
            {id: 'lyrics', label: 'Lyrics', icon: FileText},
          ] as {id: MainView; label: string; icon: React.ComponentType<{className?: string}>}[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-amber-300' : 'text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Edit Metadata & Playlist Modal */}
      {editingTrack && (
        <TrackTagModal
          track={editingTrack}
          playlists={playlists}
          onClose={() => setEditingTrack(null)}
          onSaveMetadata={(id, patch) => {
            void updateTrackMetadataInDb(id, patch).then((updated) => {
              if (updated) {
                setTracks((prev) =>
                  prev.map((t) => (t.id === id ? updated : t)),
                );
                showToast('Track metadata updated.');
              }
            });
          }}
          onToggleTrackInPlaylist={(plId, trId) =>
            void handleToggleTrackInPlaylist(plId, trId)
          }
        />
      )}

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-24 right-4 z-40 rounded-xl bg-zinc-900 border border-amber-400/30 px-4 py-2.5 text-xs text-zinc-100 shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
