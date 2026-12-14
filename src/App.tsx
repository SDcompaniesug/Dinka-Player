import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Disc3,
  Pause,
  Play,
  Search,
  Settings as SettingsIcon,
  SkipForward,
  X,
} from 'lucide-react';
import {AdminConsoleModal} from './components/AdminConsoleModal';
import {FirstLaunchPermissionDialog} from './components/FirstLaunchPermissionDialog';
import {LibraryPanel} from './components/LibraryPanel';
import {NowPlayingView} from './components/NowPlayingView';
import {SettingsView} from './components/SettingsView';
import {SplashScreenOverlay} from './components/SplashScreenOverlay';
import {TrackTagModal} from './components/TrackTagModal';
import {UpdateGateModal} from './components/UpdateGateModal';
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
import {extractAudioMetadata, parseLrc} from './lib/audioMetadata';
import {
  clearWallpaperBlob,
  DEFAULT_SETTINGS,
  deletePlaylistFromDb,
  deleteTrackFromDb,
  loadAllTracksFromDb,
  loadDirectoryHandle,
  loadPlaybackResume,
  loadPlaylistsFromDb,
  loadRecentTrackIds,
  loadSettings,
  loadWallpaperUrl,
  pushRecentTrackId,
  removeSampleTracksFromDb,
  saveDirectoryHandle,
  savePlaybackResume,
  savePlaylistToDb,
  saveSettings,
  saveTrackLyrics,
  saveTrackToDb,
  saveWallpaperBlob,
  updateTrackMetadataInDb,
} from './lib/storageDb';
import {
  DEFAULT_APP_LINKS,
  bootstrapClient,
  subscribeClientStream,
} from './lib/backendApi';
import {
  DEFAULT_DYNAMIC_PALETTE,
  extractDynamicPalette,
  resolveThemeTokens,
} from './lib/themeEngine';
import type {
  Announcement,
  AppLinksConfig,
  AudioEngineSettings,
  DynamicPalette,
  HomeTab,
  LyricsData,
  Playlist,
  RemoteTheme,
  RepeatMode,
  Track,
  UpdateConfig,
} from './types/audio';

type ActiveScreen = 'library' | 'now_playing' | 'settings';

const HOME_TABS: {id: HomeTab; label: string}[] = [
  {id: 'home', label: 'Home'},
  {id: 'songs', label: 'Songs'},
  {id: 'playlists', label: 'Playlists'},
  {id: 'favorites', label: 'Favorites'},
  {id: 'folders', label: 'Folders'},
  {id: 'artists', label: 'Artists'},
  {id: 'albums', label: 'Albums'},
];

const FIRST_LAUNCH_PERM_KEY = 'vesper_first_launch_perm_asked';
const WEB_APP_VERSION_CODE = 200;
const GATE_LOCK_KEY = 'vesper_server_gate_blocked';
const GATE_MIN_CODE_KEY = 'vesper_server_gate_min_code';
const DISMISSED_NOTICES_KEY = 'vesper_dismissed_announcements';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [screen, setScreen] = useState<ActiveScreen>('library');
  const [activeTab, setActiveTab] = useState<HomeTab>('home');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null,
  );
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [recentTrackIds, setRecentTrackIds] = useState<string[]>([]);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [abLoop, setAbLoop] = useState<{a: number | null; b: number | null}>({
    a: null,
    b: null,
  });

  const [settings, setSettings] = useState<AudioEngineSettings>(DEFAULT_SETTINGS);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [dynamicPalette, setDynamicPalette] = useState<DynamicPalette>(
    DEFAULT_DYNAMIC_PALETTE,
  );

  const [showFirstLaunchPermDialog, setShowFirstLaunchPermDialog] =
    useState(false);
  const [savedDirHandle, setSavedDirHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [remoteThemes, setRemoteThemes] = useState<RemoteTheme[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [appLinks, setAppLinks] = useState<AppLinksConfig>(DEFAULT_APP_LINKS);
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(DISMISSED_NOTICES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [updateConfig, setUpdateConfig] = useState<UpdateConfig | null>(null);
  const [serverBlocked, setServerBlocked] = useState<boolean>(() => {
    try {
      const locked = window.localStorage.getItem(GATE_LOCK_KEY) === 'true';
      const minCode = Number(window.localStorage.getItem(GATE_MIN_CODE_KEY) || 0);
      return locked && WEB_APP_VERSION_CODE < minCode;
    } catch {
      return false;
    }
  });
  const [optionalDismissedVersion, setOptionalDismissedVersion] = useState<number>(0);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('admin') === '1';
    } catch {
      return false;
    }
  });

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
    const t = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || null,
    [tracks, currentTrackId],
  );

  // Extract live dynamic colors whenever active album art or custom wallpaper changes
  useEffect(() => {
    let cancelled = false;
    if (!settings.dynamicColorsEnabled) {
      setDynamicPalette(DEFAULT_DYNAMIC_PALETTE);
      return;
    }
    const sourceUrl = currentTrack?.coverArtUrl || wallpaperUrl;
    void extractDynamicPalette(sourceUrl).then((pal) => {
      if (!cancelled) setDynamicPalette(pal);
    });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.coverArtUrl, wallpaperUrl, settings.dynamicColorsEnabled]);

  const activeRemoteTheme = useMemo(
    () =>
      settings.remoteThemeId
        ? remoteThemes.find(
            (t) => t.id === settings.remoteThemeId && t.enabled,
          ) || null
        : null,
    [remoteThemes, settings.remoteThemeId],
  );

  const themeTokens = useMemo(
    () =>
      resolveThemeTokens(
        settings.themeStyle,
        settings.dynamicColorsEnabled,
        dynamicPalette,
        activeRemoteTheme,
      ),
    [
      settings.themeStyle,
      settings.dynamicColorsEnabled,
      dynamicPalette,
      activeRemoteTheme,
    ],
  );

  const getAdjacentTrack = useCallback((dir: 1 | -1): Track | null => {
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
  }, []);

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

      const nextRecent = await pushRecentTrackId(track.id);
      setRecentTrackIds(nextRecent);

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

  useEffect(() => {
    if (repeat === 'one') {
      audioEngine.setPreloadedNextTrack(null);
      return;
    }
    audioEngine.setPreloadedNextTrack(getAdjacentTrack(1));
  }, [currentTrackId, queue, tracks, shuffle, repeat, getAdjacentTrack]);

  useEffect(() => {
    audioEngine.setCallbacks({
      onTimeUpdate: (cur, dur) => {
        setCurrentTime(cur);
        if (dur > 0) setDuration(dur);
      },
      onPlayStateChange: (playing) => {
        setIsPlaying(playing);
      },
      onCrossfadeStart: (nextTrackId) => {
        setCurrentTrackId(nextTrackId);
        void pushRecentTrackId(nextTrackId).then(setRecentTrackIds);
      },
      onTrackEnded: () => {
        if (sleepEndOfTrackRef.current) {
          setSleepEndOfTrack(false);
          audioEngine.pause();
          setIsPlaying(false);
          showToast('Sleep timer paused playback.');
          return;
        }
        handleNext(false);
      },
      onError: (msg) => showToast(msg),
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

  // Bootstrap library, settings, custom wallpaper, and 1st-launch permission dialog
  useEffect(() => {
    let mounted = true;
    (async () => {
      await hideNativeSplash();
      await removeSampleTracksFromDb();

      const [
        savedSettings,
        savedPlaylists,
        existingTracks,
        dirHandle,
        resume,
        nativePerm,
        savedWallpaper,
        savedRecent,
      ] = await Promise.all([
        loadSettings(),
        loadPlaylistsFromDb(),
        loadAllTracksFromDb(),
        loadDirectoryHandle(),
        loadPlaybackResume(),
        checkNativeAudioPermission(),
        loadWallpaperUrl(),
        loadRecentTrackIds(),
      ]);

      if (!mounted) return;
      setSettings(savedSettings);
      audioEngine.updateSettings(savedSettings);
      setPlaylists(savedPlaylists);
      if (dirHandle) setSavedDirHandle(dirHandle);
      if (savedWallpaper) setWallpaperUrl(savedWallpaper);
      setRecentTrackIds(savedRecent);

      let initialTracks = existingTracks;
      if (nativePerm) {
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
          // Keep cached tracks
        }
      }

      if (!mounted) return;
      setTracks(initialTracks);
      setQueue(initialTracks);

      if (savedSettings.resumeOnLaunch && initialTracks.length > 0) {
        const resumeTrack =
          initialTracks.find((t) => t.id === resume.trackId) ||
          initialTracks[0];
        if (resumeTrack) {
          setCurrentTrackId(resumeTrack.id);
          setDuration(resumeTrack.duration);
          setCurrentTime(resume.position || 0);
        }
      }

      const alreadyAsked =
        window.localStorage.getItem(FIRST_LAUNCH_PERM_KEY) === 'true';
      if (!alreadyAsked && initialTracks.length === 0 && !nativePerm) {
        window.setTimeout(() => {
          if (mounted) setShowFirstLaunchPermDialog(true);
        }, 1300);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Server-enforced Neon bootstrap + live SSE sync bridge
  useEffect(() => {
    let active = true;

    const applyUpdatePolicy = (cfg: UpdateConfig, forcedByServer?: boolean) => {
      const needsUpdate =
        cfg.updateEnabled && WEB_APP_VERSION_CODE < cfg.latestVersionCode;
      const isForced =
        Boolean(forcedByServer) ||
        (cfg.updateEnabled &&
          cfg.forceUpdate &&
          WEB_APP_VERSION_CODE < cfg.minSupportedVersionCode);

      setUpdateConfig(cfg);
      setServerBlocked(isForced);
      try {
        window.localStorage.setItem(GATE_LOCK_KEY, String(isForced));
        window.localStorage.setItem(
          GATE_MIN_CODE_KEY,
          String(cfg.minSupportedVersionCode),
        );
      } catch {
        // Ignore storage quota errors
      }
      if (isForced) {
        audioEngine.pause();
        setIsPlaying(false);
      } else if (!needsUpdate) {
        setOptionalDismissedVersion(0);
      }
    };

    const runBootstrap = async () => {
      const res = await bootstrapClient(WEB_APP_VERSION_CODE);
      if (!active || !res) return;
      applyUpdatePolicy(res.updateConfig, res.blocked);
      if (!res.blocked) {
        setRemoteThemes(res.remoteThemes);
        setAnnouncements(res.announcements);
        setAppLinks(res.links);
      }
    };

    void runBootstrap();
    const unsub = subscribeClientStream((snapshot) => {
      if (!active) return;
      const isForced =
        snapshot.updateConfig.updateEnabled &&
        snapshot.updateConfig.forceUpdate &&
        WEB_APP_VERSION_CODE < snapshot.updateConfig.minSupportedVersionCode;
      applyUpdatePolicy(snapshot.updateConfig, isForced);
      if (!isForced) {
        setRemoteThemes(snapshot.remoteThemes || []);
        setAnnouncements(snapshot.announcements || []);
        if (snapshot.links) setAppLinks(snapshot.links);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!currentTrackId) return;
    const timer = window.setInterval(() => {
      void savePlaybackResume(currentTrackId, audioEngine.getCurrentTime());
    }, 3000);
    return () => window.clearInterval(timer);
  }, [currentTrackId]);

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
      const imported: Track[] = [];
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
        const meta = await extractAudioMetadata(file);
        if (meta.duration !== undefined && meta.duration <= 0) {
          continue;
        }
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
          folder: folder || 'Device Audio',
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
      setIsScanning(false);

      if (imported.length > 0 && !currentTrackIdRef.current) {
        setCurrentTrackId(imported[0].id);
        setDuration(imported[0].duration);
      }
      if (imported.length > 0) {
        showToast(`Loaded ${imported.length} device audio tracks.`);
      }
    },
    [showToast],
  );

  const scanDirectoryHandle = useCallback(
    async (handle: FileSystemDirectoryHandle) => {
      setIsScanning(true);
      try {
        const {audioFiles, lrcFiles} =
          await collectAudioAndLrcFromDirectory(handle);
        await ingestFiles(audioFiles, lrcFiles);
      } catch {
        setIsScanning(false);
      }
    },
    [ingestFiles],
  );

  const handleRequestAudioAccess = async () => {
    window.localStorage.setItem(FIRST_LAUNCH_PERM_KEY, 'true');
    setShowFirstLaunchPermDialog(false);

    if (isNativeAndroid()) {
      setIsScanning(true);
      try {
        const res = await requestAndScanNativeAudio();
        if (!res.granted) {
          setIsScanning(false);
          showToast('Audio storage permission was declined.');
          return;
        }
        for (const t of res.tracks) {
          await saveTrackToDb(t);
        }
        const merged = await loadAllTracksFromDb();
        const nativeUrlMap = new Map(res.tracks.map((t) => [t.id, t.streamUrl]));
        const hydrated = merged.map((t) =>
          nativeUrlMap.has(t.id)
            ? {...t, streamUrl: nativeUrlMap.get(t.id)}
            : t,
        );
        setTracks(hydrated);
        setQueue(hydrated);
        setIsScanning(false);
      } catch {
        setIsScanning(false);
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

  const handleRescanLibrary = async () => {
    if (savedDirHandle) {
      try {
        const permHandle = savedDirHandle as FileSystemDirectoryHandle & {
          requestPermission?: (opts: {mode: string}) => Promise<PermissionState>;
        };
        if (permHandle.requestPermission) {
          const state = await permHandle.requestPermission({mode: 'read'});
          if (state === 'granted') {
            await scanDirectoryHandle(savedDirHandle);
            return;
          }
        }
      } catch {
        // Fall through to folder/file picker
      }
    }
    await handleRequestAudioAccess();
  };

  const handlePickFiles = (files: FileList) => {
    const entries = Array.from(files).map((file) => ({
      file,
      folder: 'Device Audio',
    }));
    void ingestFiles(entries, new Map());
  };

  const handlePickFolderFallback = (files: FileList) => {
    const entries = Array.from(files).map((file) => {
      const rel = (file as File & {webkitRelativePath?: string})
        .webkitRelativePath;
      const folder = rel
        ? rel.split('/').slice(0, -1).join('/')
        : 'Device Folder';
      return {file, folder};
    });
    void ingestFiles(entries, new Map());
  };

  const handleSelectWallpaperFile = async (file: File) => {
    const url = await saveWallpaperBlob(file);
    setWallpaperUrl(url);
    showToast('Wallpaper updated.');
  };

  const handleClearWallpaper = async () => {
    await clearWallpaperBlob();
    setWallpaperUrl(null);
    showToast('Wallpaper reset.');
  };

  const handleDeleteTrack = async (trackId: string) => {
    await deleteTrackFromDb(trackId);
    const nextTracks = tracks.filter((t) => t.id !== trackId);
    setTracks(nextTracks);
    setQueue((prev) => prev.filter((t) => t.id !== trackId));
    if (currentTrackId === trackId) {
      audioEngine.pause();
      setIsPlaying(false);
      setCurrentTrackId(nextTracks[0]?.id || null);
    }
  };

  const handleSaveLyrics = async (trackId: string, lyrics: LyricsData) => {
    const updated = await saveTrackLyrics(trackId, lyrics);
    if (updated) {
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      showToast('Lyrics saved offline.');
    }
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

  const handlePlayNext = (track: Track) => {
    setQueue((prev) => {
      if (prev.length === 0) return [track];
      const idx = prev.findIndex((t) => t.id === currentTrackId);
      const insertAt = idx >= 0 ? idx + 1 : 0;
      const copy = [...prev];
      copy.splice(insertAt, 0, track);
      return copy;
    });
    showToast(`Playing "${track.title}" next.`);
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

  return (
    <div
      className="min-h-screen text-zinc-100 relative overflow-x-hidden transition-colors duration-500"
      style={{background: themeTokens.backgroundGradient}}
    >
      {/* Live Custom Gallery Wallpaper or Glassic Optical Refraction Orbs */}
      {wallpaperUrl ? (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <img
            src={wallpaperUrl}
            alt=""
            className="w-full h-full object-cover scale-105 transition-all duration-300"
            style={{filter: `blur(${settings.wallpaperBlur}px)`}}
          />
          <div
            className="absolute inset-0 bg-black transition-opacity duration-300"
            style={{opacity: settings.wallpaperDim}}
          />
        </div>
      ) : (
        themeTokens.isGlass && (
          <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
            <div
              className="absolute -top-16 -left-16 w-80 h-80 rounded-full blur-3xl opacity-45"
              style={{backgroundColor: themeTokens.accent}}
            />
            <div
              className="absolute top-1/3 -right-20 w-72 h-72 rounded-full blur-3xl opacity-35"
              style={{backgroundColor: themeTokens.accentSecondary}}
            />
            <div
              className="absolute bottom-8 left-1/4 w-80 h-80 rounded-full blur-3xl opacity-30"
              style={{backgroundColor: themeTokens.accent}}
            />
          </div>
        )
      )}

      <input
        ref={folderAccessInputRef}
        type="file"
        multiple
        {...({
          webkitdirectory: '',
          directory: '',
        } as React.InputHTMLAttributes<HTMLInputElement>)}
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

      <div className="relative z-10 min-h-screen flex flex-col">
        {screen === 'settings' && (
          <SettingsView
            settings={settings}
            hasCustomWallpaper={Boolean(wallpaperUrl)}
            isScanning={isScanning}
            accentColor={themeTokens.accent}
            isGlass={themeTokens.isGlass}
            solidSurfaceColor={themeTokens.solidSurfaceColor}
            remoteThemes={remoteThemes}
            appLinks={appLinks}
            onUpdateSettings={handleUpdateSettings}
            onSelectWallpaperFile={(f) => void handleSelectWallpaperFile(f)}
            onClearWallpaper={() => void handleClearWallpaper()}
            onRescanLibrary={() => void handleRescanLibrary()}
            onShowToast={showToast}
            onOpenAdminConsole={() => setAdminModalOpen(true)}
            onBack={() => setScreen('library')}
          />
        )}

        {screen === 'now_playing' && currentTrack && (
          <NowPlayingView
            track={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            shuffle={shuffle}
            repeat={repeat}
            playbackSpeed={settings.playbackSpeed}
            sleepEndAt={sleepEndAt}
            sleepEndOfTrack={sleepEndOfTrack}
            abLoop={abLoop}
            accentColor={themeTokens.accent}
            cardClass={themeTokens.cardClass}
            waveProgressEnabled={settings.waveProgressEnabled}
            artworkRotationEnabled={settings.artworkRotationEnabled}
            isGlass={themeTokens.isGlass}
            solidSurfaceColor={themeTokens.solidSurfaceColor}
            onBack={() => setScreen('library')}
            onToggleFavorite={() => void handleToggleFavorite(currentTrack.id)}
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
            onChangeSpeed={(spd) =>
              handleUpdateSettings({...settings, playbackSpeed: spd})
            }
            onSetSleepMinutes={(val) => {
              if (val === null) {
                setSleepEndAt(null);
                setSleepEndOfTrack(false);
              } else if (val === 'eot') {
                setSleepEndAt(null);
                setSleepEndOfTrack(true);
              } else {
                setSleepEndOfTrack(false);
                setSleepEndAt(Date.now() + val * 60000);
              }
            }}
            onSetAbPoint={handleSetAbPoint}
            onSaveLyrics={(id, lyr) => void handleSaveLyrics(id, lyr)}
            onEditTrack={setEditingTrack}
          />
        )}

        {screen === 'library' && (
          <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full">
            <header className="px-4 pt-3 pb-2 pt-safe space-y-2.5 sticky top-0 z-20 backdrop-blur-md">
              <div className="flex items-center justify-between h-11">
                <span className="font-display text-xl font-bold tracking-tight text-white truncate">
                  Vesper Music
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchActive((v) => {
                        if (v) setSearchQuery('');
                        return !v;
                      });
                    }}
                    aria-label="Search library"
                    className="w-10 h-10 flex items-center justify-center rounded-full text-zinc-100 hover:bg-white/10 transition-colors"
                  >
                    {searchActive ? (
                      <X className="w-5 h-5" />
                    ) : (
                      <Search className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('settings')}
                    aria-label="Settings"
                    className="w-10 h-10 flex items-center justify-center rounded-full text-zinc-100 hover:bg-white/10 transition-colors"
                  >
                    <SettingsIcon className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {searchActive && (
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search songs, artists, albums..."
                  autoFocus
                  className={`w-full rounded-2xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:outline-none ${themeTokens.cardClass}`}
                />
              )}

              {/* Compact Category Tabs: crisp non-fading on Glassic */}
              <nav className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {HOME_TABS.map((tab) => {
                  const selected = activeTab === tab.id;
                  const tabStyle: React.CSSProperties = themeTokens.isGlass
                    ? selected
                      ? {
                          backgroundColor: themeTokens.accent,
                          color: '#09090B',
                        }
                      : {
                          backgroundColor: 'rgba(255, 255, 255, 0.16)',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 255, 255, 0.24)',
                          backdropFilter: 'blur(18px) saturate(165%)',
                        }
                    : selected
                      ? {
                          backgroundColor: `${themeTokens.accent}38`,
                          color: themeTokens.accent,
                        }
                      : {
                          backgroundColor: themeTokens.solidSurfaceColor,
                          color: '#a1a1aa',
                        };
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        if (tab.id !== 'playlists') setSelectedPlaylistId(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors ${
                        selected ? 'font-semibold' : 'font-medium'
                      }`}
                      style={tabStyle}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </header>

            <main className="flex-1 px-4 pt-2">
              <LibraryPanel
                tracks={tracks}
                playlists={playlists}
                recentTrackIds={recentTrackIds}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                visualizerEnabled={settings.visualizerEnabled}
                activeTab={activeTab}
                selectedPlaylistId={selectedPlaylistId}
                searchQuery={searchQuery}
                sortOrder={settings.librarySort}
                foldersGridView={settings.foldersGridView}
                artistsGridView={settings.artistsGridView}
                albumsGridView={settings.albumsGridView}
                accentColor={themeTokens.accent}
                accentSecondary={themeTokens.accentSecondary}
                cardClass={themeTokens.cardClass}
                softGridStyle={themeTokens.softGridStyle}
                isGlass={themeTokens.isGlass}
                solidSurfaceColor={themeTokens.solidSurfaceColor}
                announcements={announcements}
                dismissedAnnouncementIds={dismissedNoticeIds}
                onDismissAnnouncement={(id) => {
                  setDismissedNoticeIds((prev) => {
                    const next = prev.includes(id) ? prev : [...prev, id];
                    try {
                      window.localStorage.setItem(
                        DISMISSED_NOTICES_KEY,
                        JSON.stringify(next),
                      );
                    } catch {
                      // Ignore
                    }
                    return next;
                  });
                }}
                onSortChange={(order) =>
                  handleUpdateSettings({...settings, librarySort: order})
                }
                onToggleFoldersView={() =>
                  handleUpdateSettings({
                    ...settings,
                    foldersGridView: !settings.foldersGridView,
                  })
                }
                onToggleArtistsView={() =>
                  handleUpdateSettings({
                    ...settings,
                    artistsGridView: !settings.artistsGridView,
                  })
                }
                onToggleAlbumsView={() =>
                  handleUpdateSettings({
                    ...settings,
                    albumsGridView: !settings.albumsGridView,
                  })
                }
                onSelectPlaylist={setSelectedPlaylistId}
                onPickFiles={handlePickFiles}
                onPlayTrack={(t, list) => void playTrackItem(t, list, 0, true)}
                onPlayNext={handlePlayNext}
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
              />
            </main>

            {/* Bottom Mini Player: real liquid glass ONLY on Pure Glassic, soft gradient otherwise */}
            {currentTrack && settings.miniPlayerEnabled && (
              <div className="fixed bottom-0 left-0 right-0 z-30 pb-safe px-3 pb-3 pointer-events-none">
                <div className="max-w-3xl mx-auto pointer-events-auto">
                  <div
                    className={`rounded-2xl px-3 py-2.5 flex items-center gap-3 shadow-2xl ${
                      themeTokens.isGlass ? 'vesper-glass-mini' : ''
                    }`}
                    style={{background: themeTokens.miniPlayerStyle}}
                  >
                    <button
                      type="button"
                      onClick={() => setScreen('now_playing')}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      <div
                        className={`w-11 h-11 overflow-hidden bg-white/[0.08] shrink-0 flex items-center justify-center ${
                          settings.artworkRotationEnabled
                            ? 'rounded-full'
                            : 'rounded-xl'
                        } ${
                          settings.artworkRotationEnabled
                            ? `vesper-artwork-spin ${!isPlaying ? 'vesper-artwork-spin-paused' : ''}`
                            : ''
                        }`}
                      >
                        {currentTrack.coverArtUrl ? (
                          <img
                            src={currentTrack.coverArtUrl}
                            alt={currentTrack.album}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Disc3
                            className="w-5 h-5"
                            style={{color: themeTokens.accent}}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {currentTrack.title}
                        </div>
                        <div className="text-xs text-zinc-300 truncate">
                          {currentTrack.artist} · {currentTrack.format}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void audioEngine.togglePlayPause()}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="w-10 h-10 rounded-full flex items-center justify-center text-[#0B0D14] shrink-0 transition-transform active:scale-95"
                      style={{backgroundColor: themeTokens.accent}}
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
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/10 shrink-0"
                    >
                      <SkipForward className="w-5 h-5 fill-current" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* First-Launch Only Storage & Audio Permission Dialog */}
      <FirstLaunchPermissionDialog
        visible={showFirstLaunchPermDialog}
        accentColor={themeTokens.accent}
        onGrant={() => void handleRequestAudioAccess()}
      />

      <TrackTagModal
        key={editingTrack?.id || 'closed'}
        track={editingTrack}
        playlists={playlists}
        onClose={() => setEditingTrack(null)}
        onSaveMetadata={(id, patch) => {
          void updateTrackMetadataInDb(id, patch).then((updated) => {
            if (updated) {
              setTracks((prev) => prev.map((t) => (t.id === id ? updated : t)));
              showToast('Updated track metadata.');
            }
          });
        }}
        onToggleTrackInPlaylist={(plId, trId) =>
          void handleToggleTrackInPlaylist(plId, trId)
        }
      />

      <UpdateGateModal
        visible={
          !adminModalOpen &&
          Boolean(
            updateConfig &&
              (serverBlocked ||
                (updateConfig.updateEnabled &&
                  WEB_APP_VERSION_CODE < updateConfig.latestVersionCode &&
                  optionalDismissedVersion !== updateConfig.latestVersionCode)),
          )
        }
        updateConfig={
          serverBlocked && !updateConfig
            ? {
                updateEnabled: true,
                forceUpdate: true,
                latestVersionCode: WEB_APP_VERSION_CODE + 1,
                latestVersionName: 'New Release',
                minSupportedVersionCode: WEB_APP_VERSION_CODE + 1,
                apkDownloadUrl: '',
                apkSha256: '',
                changelog:
                  'This build is no longer active. Connect to the internet or download the official Vesper Music update.',
                updatedAt: Date.now(),
              }
            : updateConfig
        }
        accentColor={themeTokens.accent}
        onDismissOptional={() => {
          if (updateConfig && !updateConfig.forceUpdate && !serverBlocked) {
            setOptionalDismissedVersion(updateConfig.latestVersionCode);
          }
        }}
      />

      <AdminConsoleModal
        visible={adminModalOpen}
        accentColor={themeTokens.accent}
        onClose={() => setAdminModalOpen(false)}
        onShowToast={showToast}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-[#141824]/95 border border-white/15 text-xs text-white shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
