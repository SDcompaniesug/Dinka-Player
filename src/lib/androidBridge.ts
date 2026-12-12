import {Capacitor, registerPlugin} from '@capacitor/core';
import {SplashScreen} from '@capacitor/splash-screen';
import type {Track} from '../types/audio';
import {detectFormatFromFile, isLosslessFormat} from './audioMetadata';

interface NativeTrackPayload {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  mimeType: string;
  size: number;
  filePath?: string;
  contentUri?: string;
  year?: number;
  coverArt?: string;
}

interface MediaStorePluginInterface {
  checkAudioPermission(): Promise<{granted: boolean; state: string}>;
  requestAudioPermission(): Promise<{granted: boolean; state: string}>;
  scanDeviceAudio(): Promise<{tracks: NativeTrackPayload[]}>;
}

const MediaStore = registerPlugin<MediaStorePluginInterface>('MediaStore');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function hideNativeSplash(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide({fadeOutDuration: 350});
  } catch {
    // Ignore when splash is already hidden
  }
}

export async function checkNativeAudioPermission(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await MediaStore.checkAudioPermission();
    return res.granted;
  } catch {
    return false;
  }
}

export async function scanNativeAudioOnly(): Promise<Track[]> {
  if (!isNativeAndroid()) return [];
  const res = await MediaStore.scanDeviceAudio();
  return mapNativeTracks(res.tracks || []);
}

export async function requestAndScanNativeAudio(): Promise<{
  granted: boolean;
  tracks: Track[];
}> {
  if (!isNativeAndroid()) {
    return {granted: false, tracks: []};
  }
  const perm = await MediaStore.requestAudioPermission();
  if (!perm.granted) {
    return {granted: false, tracks: []};
  }
  const res = await MediaStore.scanDeviceAudio();
  return {granted: true, tracks: mapNativeTracks(res.tracks || [])};
}

function mapNativeTracks(items: NativeTrackPayload[]): Track[] {
  return items.map((item) => {
    const fileName = item.filePath?.split('/').pop() || `${item.title}.mp3`;
    const format = detectFormatFromFile(fileName, item.mimeType);
    const folder = item.filePath
      ? item.filePath.split('/').slice(-2, -1)[0] || 'Device Audio'
      : 'Device Audio';
    const playableUri = item.filePath
      ? Capacitor.convertFileSrc(item.filePath)
      : item.contentUri;

    return {
      id: item.id,
      title: item.title,
      artist: item.artist,
      album: item.album,
      duration: item.duration,
      format,
      isLossless: isLosslessFormat(format),
      size: item.size,
      year: item.year,
      folder,
      coverArtUrl: item.coverArt,
      favorite: false,
      playCount: 0,
      dateAdded: Date.now(),
      source: 'android',
      cachedOffline: true,
      streamUrl: playableUri,
      fileName,
    };
  });
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    'showDirectoryPicker' in window &&
    window.self === window.top
  );
}

export function supportsWebkitDirectory(): boolean {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  const input = document.createElement('input');
  return !isMobile && 'webkitdirectory' in input;
}

const AUDIO_EXT_REGEX =
  /\.(flac|wav|aiff|aif|alac|m4a|mp3|ogg|oga|opus|aac|webm)$/i;

export async function collectAudioAndLrcFromDirectory(
  dirHandle: FileSystemDirectoryHandle,
  prefix = '',
): Promise<{audioFiles: {file: File; folder: string}[]; lrcFiles: Map<string, File>}> {
  const audioFiles: {file: File; folder: string}[] = [];
  const lrcFiles = new Map<string, File>();

  const iter = (
    dirHandle as unknown as {
      values: () => AsyncIterable<FileSystemHandle>;
    }
  ).values();

  for await (const entry of iter) {
    if (entry.kind === 'file') {
      const fh = entry as FileSystemFileHandle;
      const file = await fh.getFile();
      if (AUDIO_EXT_REGEX.test(file.name) || file.type.startsWith('audio/')) {
        audioFiles.push({
          file,
          folder: prefix || dirHandle.name || 'Device Music',
        });
      } else if (/\.lrc$/i.test(file.name)) {
        const key = file.name.replace(/\.lrc$/i, '').toLowerCase();
        lrcFiles.set(key, file);
      }
    } else if (entry.kind === 'directory') {
      const sub = await collectAudioAndLrcFromDirectory(
        entry as FileSystemDirectoryHandle,
        prefix ? `${prefix}/${entry.name}` : entry.name,
      );
      audioFiles.push(...sub.audioFiles);
      sub.lrcFiles.forEach((val, key) => lrcFiles.set(key, val));
    }
  }

  return {audioFiles, lrcFiles};
}
