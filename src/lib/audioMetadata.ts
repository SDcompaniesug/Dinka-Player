import type {AudioFormat, LyricLine, LyricsData} from '../types/audio';

export interface ParsedAudioMetadata {
  title: string;
  artist: string;
  album: string;
  duration?: number;
  format: AudioFormat;
  isLossless: boolean;
  sampleRate?: number;
  bitDepth?: number;
  bitrate?: number;
  channels?: number;
  year?: number;
  genre?: string;
  coverArtBlob?: Blob;
  lyrics?: LyricsData;
}

const LOSSLESS_FORMATS = new Set<AudioFormat>(['FLAC', 'ALAC', 'WAV', 'AIFF']);

export function detectFormatFromFile(fileName: string, mimeType = ''): AudioFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const mime = mimeType.toLowerCase();

  if (ext === 'flac' || mime.includes('flac')) return 'FLAC';
  if (ext === 'wav' || mime.includes('wav')) return 'WAV';
  if (ext === 'aiff' || ext === 'aif' || mime.includes('aiff')) return 'AIFF';
  if (ext === 'alac' || mime.includes('alac')) return 'ALAC';
  if (ext === 'm4a' || mime.includes('mp4') || mime.includes('m4a')) return 'M4A';
  if (ext === 'opus' || mime.includes('opus')) return 'OPUS';
  if (ext === 'ogg' || ext === 'oga' || mime.includes('ogg')) return 'OGG';
  if (ext === 'aac' || mime.includes('aac')) return 'AAC';
  if (ext === 'mp3' || mime.includes('mpeg')) return 'MP3';
  if (ext === 'webm' || mime.includes('webm')) return 'WEBM';
  return 'AUDIO';
}

export function isLosslessFormat(format: AudioFormat): boolean {
  return LOSSLESS_FORMATS.has(format);
}

export function cleanFileTitle(fileName: string): {
  title: string;
  artist: string;
} {
  const base = fileName.replace(/\.[^/.]+$/, '').replace(/^\d+[\s._-]+/, '');
  const parts = base.split(' - ');
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim(),
    };
  }
  return {
    title: base.trim() || 'Untitled Track',
    artist: 'Unknown Artist',
  };
}

export function parseLrc(raw: string): LyricsData {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {synced: false, lines: [], raw: ''};
  }

  const timeTagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const parsedLines: LyricLine[] = [];
  let hasTimestamps = false;

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    // Skip LRC header tags like [ar:Artist], [ti:Title], [al:Album], [by:Author]
    if (/^\[(ar|ti|al|au|by|length|offset|re|ve):/i.test(line)) {
      continue;
    }

    const matches = [...line.matchAll(timeTagRegex)];
    if (matches.length > 0) {
      hasTimestamps = true;
      const text = line.replace(timeTagRegex, '').trim();
      if (!text) continue;
      for (const m of matches) {
        const mins = parseInt(m[1], 10);
        const secs = parseInt(m[2], 10);
        const fracRaw = m[3] || '0';
        const frac =
          fracRaw.length === 3
            ? parseInt(fracRaw, 10) / 1000
            : parseInt(fracRaw, 10) / 100;
        parsedLines.push({
          time: mins * 60 + secs + frac,
          text,
        });
      }
    } else {
      parsedLines.push({time: -1, text: line});
    }
  }

  if (hasTimestamps) {
    const syncedLines = parsedLines
      .filter((l) => l.time >= 0)
      .sort((a, b) => a.time - b.time);
    return {
      synced: syncedLines.length > 0,
      lines: syncedLines,
      raw: normalized,
    };
  }

  return {
    synced: false,
    lines: parsedLines,
    raw: normalized,
  };
}

function decodeText(bytes: Uint8Array, encodingByte = 3): string {
  try {
    if (encodingByte === 0) {
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0+$/, '').trim();
    }
    if (encodingByte === 1 || encodingByte === 2) {
      const hasBomLE = bytes[0] === 0xff && bytes[1] === 0xfe;
      const hasBomBE = bytes[0] === 0xfe && bytes[1] === 0xff;
      if (hasBomLE) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0+$/, '').trim();
      }
      if (hasBomBE || encodingByte === 2) {
        return new TextDecoder('utf-16be')
          .decode(hasBomBE ? bytes.subarray(2) : bytes)
          .replace(/\0+$/, '')
          .trim();
      }
      return new TextDecoder('utf-16le').decode(bytes).replace(/\0+$/, '').trim();
    }
    return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
  } catch {
    return new TextDecoder('utf-8', {fatal: false}).decode(bytes).replace(/\0+$/, '').trim();
  }
}

function readSyncSafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function parseFlacMetadata(buffer: ArrayBuffer, meta: ParsedAudioMetadata): void {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 42) return;
  if (
    bytes[0] !== 0x66 ||
    bytes[1] !== 0x4c ||
    bytes[2] !== 0x61 ||
    bytes[3] !== 0x43
  ) {
    return;
  }

  let offset = 4;
  while (offset + 4 <= bytes.length) {
    const header = bytes[offset];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const length =
      (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
    offset += 4;
    if (offset + length > bytes.length) break;

    if (blockType === 0 && length >= 18) {
      // STREAMINFO
      const b10 = bytes[offset + 10];
      const b11 = bytes[offset + 11];
      const b12 = bytes[offset + 12];
      const b13 = bytes[offset + 13];
      const sampleRate = (b10 << 12) | (b11 << 4) | (b12 >> 4);
      const channels = ((b12 >> 1) & 0x07) + 1;
      const bitDepth = (((b12 & 0x01) << 4) | (b13 >> 4)) + 1;
      const totalSamplesHigh = b13 & 0x0f;
      const totalSamplesLow = view.getUint32(offset + 14, false);
      const totalSamples = totalSamplesHigh * 4294967296 + totalSamplesLow;
      if (sampleRate > 0) {
        meta.sampleRate = sampleRate;
        meta.channels = channels;
        meta.bitDepth = bitDepth;
        if (totalSamples > 0) {
          meta.duration = totalSamples / sampleRate;
        }
      }
    } else if (blockType === 4) {
      // VORBIS_COMMENT
      try {
        let pos = offset;
        const vendorLen = view.getUint32(pos, true);
        pos += 4 + vendorLen;
        if (pos + 4 <= offset + length) {
          const count = view.getUint32(pos, true);
          pos += 4;
          for (let i = 0; i < count && pos + 4 <= offset + length; i++) {
            const commentLen = view.getUint32(pos, true);
            pos += 4;
            if (pos + commentLen > offset + length) break;
            const comment = decodeText(bytes.subarray(pos, pos + commentLen), 3);
            pos += commentLen;
            const eqIdx = comment.indexOf('=');
            if (eqIdx > 0) {
              const key = comment.slice(0, eqIdx).toUpperCase();
              const val = comment.slice(eqIdx + 1).trim();
              if (!val) continue;
              if (key === 'TITLE') meta.title = val;
              else if (key === 'ARTIST' || key === 'ALBUMARTIST') {
                if (meta.artist === 'Unknown Artist' || key === 'ARTIST') meta.artist = val;
              } else if (key === 'ALBUM') meta.album = val;
              else if (key === 'GENRE') meta.genre = val;
              else if (key === 'DATE' || key === 'YEAR') {
                const yr = parseInt(val.slice(0, 4), 10);
                if (!Number.isNaN(yr)) meta.year = yr;
              } else if (key === 'LYRICS' || key === 'UNSYNCEDLYRICS') {
                meta.lyrics = parseLrc(val);
              }
            }
          }
        }
      } catch {
        // Ignore malformed vorbis comments
      }
    } else if (blockType === 6 && !meta.coverArtBlob) {
      // PICTURE
      try {
        let pos = offset + 4; // skip picture type
        const mimeLen = view.getUint32(pos, false);
        pos += 4;
        const mime = decodeText(bytes.subarray(pos, pos + mimeLen), 0) || 'image/jpeg';
        pos += mimeLen;
        const descLen = view.getUint32(pos, false);
        pos += 4 + descLen + 16; // skip width/height/depth/colors
        if (pos + 4 <= offset + length) {
          const dataLen = view.getUint32(pos, false);
          pos += 4;
          if (pos + dataLen <= offset + length && dataLen > 0) {
            meta.coverArtBlob = new Blob([bytes.slice(pos, pos + dataLen)], {type: mime});
          }
        }
      } catch {
        // Ignore malformed picture block
      }
    }

    offset += length;
    if (isLast) break;
  }
}

function parseWavMetadata(buffer: ArrayBuffer, meta: ParsedAudioMetadata): void {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 44) return;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') return;

  let offset = 12;
  let byteRate = 0;
  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkSize = view.getUint32(offset + 4, true);
    offset += 8;
    if (chunkId === 'fmt ' && chunkSize >= 16 && offset + 16 <= bytes.length) {
      meta.channels = view.getUint16(offset + 2, true);
      meta.sampleRate = view.getUint32(offset + 4, true);
      byteRate = view.getUint32(offset + 8, true);
      meta.bitDepth = view.getUint16(offset + 14, true);
      if (byteRate > 0) {
        meta.bitrate = Math.round((byteRate * 8) / 1000);
      }
    } else if (chunkId === 'data' && byteRate > 0) {
      meta.duration = chunkSize / byteRate;
    }
    offset += chunkSize + (chunkSize % 2);
  }
}

function parseId3v2Metadata(buffer: ArrayBuffer, meta: ParsedAudioMetadata): void {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 10) return;
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return; // 'ID3'

  const version = bytes[3];
  if (version < 3 || version > 4) return;
  const tagSize = readSyncSafeInt(view, 6);
  const limit = Math.min(bytes.length, 10 + tagSize);

  let pos = 10;
  while (pos + 10 <= limit) {
    const frameId = String.fromCharCode(
      bytes[pos],
      bytes[pos + 1],
      bytes[pos + 2],
      bytes[pos + 3],
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      version === 4
        ? readSyncSafeInt(view, pos + 4)
        : view.getUint32(pos + 4, false);
    pos += 10;
    if (frameSize <= 0 || pos + frameSize > limit) break;

    const frameBytes = bytes.subarray(pos, pos + frameSize);
    const enc = frameBytes[0];

    if (frameId === 'TIT2') {
      const v = decodeText(frameBytes.subarray(1), enc);
      if (v) meta.title = v;
    } else if (frameId === 'TPE1') {
      const v = decodeText(frameBytes.subarray(1), enc);
      if (v) meta.artist = v;
    } else if (frameId === 'TALB') {
      const v = decodeText(frameBytes.subarray(1), enc);
      if (v) meta.album = v;
    } else if (frameId === 'TCON') {
      const v = decodeText(frameBytes.subarray(1), enc);
      if (v) meta.genre = v.replace(/^\(\d+\)/, '').trim();
    } else if (frameId === 'TYER' || frameId === 'TDRC') {
      const v = decodeText(frameBytes.subarray(1), enc);
      const yr = parseInt(v.slice(0, 4), 10);
      if (!Number.isNaN(yr)) meta.year = yr;
    } else if (frameId === 'USLT' && frameBytes.length > 5) {
      // enc (1) + lang (3) + content descriptor (null-terminated) + lyrics
      let cursor = 4;
      const isUtf16 = enc === 1 || enc === 2;
      if (isUtf16) {
        while (cursor + 1 < frameBytes.length) {
          if (frameBytes[cursor] === 0 && frameBytes[cursor + 1] === 0) {
            cursor += 2;
            break;
          }
          cursor += 2;
        }
      } else {
        while (cursor < frameBytes.length && frameBytes[cursor] !== 0) {
          cursor++;
        }
        cursor++;
      }
      if (cursor < frameBytes.length) {
        const text = decodeText(frameBytes.subarray(cursor), enc);
        if (text) meta.lyrics = parseLrc(text);
      }
    } else if (frameId === 'APIC' && !meta.coverArtBlob && frameBytes.length > 6) {
      let cursor = 1;
      let mimeEnd = cursor;
      while (mimeEnd < frameBytes.length && frameBytes[mimeEnd] !== 0) {
        mimeEnd++;
      }
      const mime = decodeText(frameBytes.subarray(cursor, mimeEnd), 0) || 'image/jpeg';
      cursor = mimeEnd + 2; // skip null + picture type byte
      const isUtf16 = enc === 1 || enc === 2;
      if (isUtf16) {
        while (cursor + 1 < frameBytes.length) {
          if (frameBytes[cursor] === 0 && frameBytes[cursor + 1] === 0) {
            cursor += 2;
            break;
          }
          cursor += 2;
        }
      } else {
        while (cursor < frameBytes.length && frameBytes[cursor] !== 0) {
          cursor++;
        }
        cursor++;
      }
      if (cursor < frameBytes.length) {
        const imgBytes = frameBytes.slice(cursor);
        if (imgBytes.length > 16) {
          meta.coverArtBlob = new Blob([imgBytes], {
            type: mime.includes('/') ? mime : 'image/jpeg',
          });
        }
      }
    }

    pos += frameSize;
  }
}

function parseMp4Atoms(buffer: ArrayBuffer, meta: ParsedAudioMetadata): void {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  function scanBox(start: number, end: number): void {
    let pos = start;
    while (pos + 8 <= end) {
      let size = view.getUint32(pos, false);
      const type = String.fromCharCode(
        bytes[pos + 4],
        bytes[pos + 5],
        bytes[pos + 6],
        bytes[pos + 7],
      );
      if (size === 0) size = end - pos;
      if (size < 8 || pos + size > end) break;

      const payloadStart = pos + 8;
      const boxEnd = pos + size;

      if (type === 'alac') {
        meta.format = 'ALAC';
        meta.isLossless = true;
        if (size >= 36) {
          meta.bitDepth = bytes[pos + 21] || 16;
          meta.channels = bytes[pos + 25] || 2;
        }
      } else if (type === 'moov' || type === 'trak' || type === 'mdia' || type === 'minf' || type === 'stbl' || type === 'udta' || type === 'ilst') {
        scanBox(payloadStart, boxEnd);
      } else if (type === 'meta') {
        scanBox(payloadStart + 4, boxEnd);
      } else if (type === 'stsd') {
        scanBox(payloadStart + 8, boxEnd);
      } else if (type === 'mdhd' && size >= 24) {
        const version = bytes[payloadStart];
        if (version === 0 && payloadStart + 20 <= boxEnd) {
          const timescale = view.getUint32(payloadStart + 12, false);
          const duration = view.getUint32(payloadStart + 16, false);
          if (timescale > 0) {
            meta.sampleRate = timescale;
            meta.duration = duration / timescale;
          }
        }
      } else if (
        type === '\xa9nam' ||
        type === '\xa9ART' ||
        type === '\xa9alb' ||
        type === '\xa9day' ||
        type === '\xa9gen' ||
        type === '\xa9lyr' ||
        type === 'covr'
      ) {
        // Locate inner 'data' atom
        let inner = payloadStart;
        while (inner + 16 <= boxEnd) {
          const innerSize = view.getUint32(inner, false);
          const innerType = String.fromCharCode(
            bytes[inner + 4],
            bytes[inner + 5],
            bytes[inner + 6],
            bytes[inner + 7],
          );
          if (innerSize < 16 || inner + innerSize > boxEnd) break;
          if (innerType === 'data') {
            const dataType = view.getUint32(inner + 8, false);
            const dataBytes = bytes.subarray(inner + 16, inner + innerSize);
            if (type === 'covr' && !meta.coverArtBlob) {
              const mime = dataType === 14 ? 'image/png' : 'image/jpeg';
              meta.coverArtBlob = new Blob([dataBytes.slice()], {type: mime});
            } else {
              const text = decodeText(dataBytes, 3);
              if (text) {
                if (type === '\xa9nam') meta.title = text;
                else if (type === '\xa9ART') meta.artist = text;
                else if (type === '\xa9alb') meta.album = text;
                else if (type === '\xa9gen') meta.genre = text;
                else if (type === '\xa9day') {
                  const yr = parseInt(text.slice(0, 4), 10);
                  if (!Number.isNaN(yr)) meta.year = yr;
                } else if (type === '\xa9lyr') {
                  meta.lyrics = parseLrc(text);
                }
              }
            }
          }
          inner += innerSize;
        }
      }

      pos = boxEnd;
    }
  }

  scanBox(0, Math.min(bytes.length, 4 * 1024 * 1024));
}

export async function extractAudioMetadata(file: File): Promise<ParsedAudioMetadata> {
  const format = detectFormatFromFile(file.name, file.type);
  const cleaned = cleanFileTitle(file.name);
  const meta: ParsedAudioMetadata = {
    title: cleaned.title,
    artist: cleaned.artist,
    album: 'Local Library',
    format,
    isLossless: isLosslessFormat(format),
  };

  try {
    const headerSize = Math.min(file.size, 2 * 1024 * 1024);
    const buffer = await file.slice(0, headerSize).arrayBuffer();

    if (format === 'FLAC') {
      parseFlacMetadata(buffer, meta);
    } else if (format === 'WAV') {
      parseWavMetadata(buffer, meta);
    } else if (format === 'MP3') {
      parseId3v2Metadata(buffer, meta);
    } else if (format === 'M4A' || format === 'ALAC' || format === 'AAC') {
      parseMp4Atoms(buffer, meta);
    }
  } catch {
    // Fallback gracefully to filename-derived metadata
  }

  // Probe duration & audio properties via HTMLAudioElement if metadata header didn't supply duration
  if (!meta.duration || !Number.isFinite(meta.duration)) {
    meta.duration = await probeAudioDuration(file);
  }

  if (!meta.bitrate && meta.duration && meta.duration > 0) {
    meta.bitrate = Math.round((file.size * 8) / meta.duration / 1000);
  }

  return meta;
}

function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = () => {
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 3500);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };

    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };

    audio.src = url;
  });
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}
