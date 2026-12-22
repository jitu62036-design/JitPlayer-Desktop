/**
 * Lightweight offline media metadata, embedded album artwork (ID3v2 APIC / FLAC),
 * and external subtitle (.srt / .vtt) parser.
 */

import type { SubtitleCue } from '../types/media';

export interface ParsedAudioMeta {
  title?: string;
  artist?: string;
  album?: string;
  artworkUrl?: string;
  artworkAspect?: 'square' | 'landscape' | 'portrait';
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 1 || encoding === 2) {
      const decoder = new TextDecoder(encoding === 2 ? 'utf-16be' : 'utf-16');
      return decoder.decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function parseApicFrame(bytes: Uint8Array): string | null {
  if (bytes.length < 16) return null;
  const encoding = bytes[0];
  let idx = 1;
  // MIME type (null-terminated ASCII)
  let mimeEnd = idx;
  while (mimeEnd < bytes.length && bytes[mimeEnd] !== 0) mimeEnd++;
  const mime = new TextDecoder('iso-8859-1').decode(bytes.slice(idx, mimeEnd)) || 'image/jpeg';
  idx = mimeEnd + 1;
  if (idx >= bytes.length) return null;
  // Skip picture type byte
  idx += 1;
  // Skip description (null-terminated depending on encoding)
  if (encoding === 1 || encoding === 2) {
    while (idx + 1 < bytes.length && !(bytes[idx] === 0 && bytes[idx + 1] === 0)) {
      idx += 2;
    }
    idx += 2;
  } else {
    while (idx < bytes.length && bytes[idx] !== 0) {
      idx += 1;
    }
    idx += 1;
  }
  if (idx >= bytes.length) return null;
  const imageBytes = bytes.slice(idx);
  const blob = new Blob([imageBytes], { type: mime });
  return URL.createObjectURL(blob);
}

export async function parseAudioMetadata(file: File): Promise<ParsedAudioMeta> {
  const result: ParsedAudioMeta = {};
  try {
    // Read up to 2MB header slice to extract ID3v2 tags & embedded artwork quickly
    const slice = file.slice(0, Math.min(file.size, 2 * 1024 * 1024));
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);

    if (
      bytes.length > 10 &&
      bytes[0] === 0x49 && // I
      bytes[1] === 0x44 && // D
      bytes[2] === 0x33    // 3
    ) {
      const majorVersion = bytes[3];
      const tagSize = readSynchsafeInt(view, 6);
      const limit = Math.min(bytes.length, 10 + tagSize);
      let offset = 10;

      while (offset + 10 <= limit) {
        const frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        const frameSize =
          majorVersion === 4
            ? readSynchsafeInt(view, offset + 4)
            : view.getUint32(offset + 4, false);

        if (frameSize <= 0 || offset + 10 + frameSize > bytes.length) break;
        const frameData = bytes.slice(offset + 10, offset + 10 + frameSize);

        if (frameId === 'TIT2') result.title = decodeTextFrame(frameData);
        else if (frameId === 'TPE1') result.artist = decodeTextFrame(frameData);
        else if (frameId === 'TALB') result.album = decodeTextFrame(frameData);
        else if (frameId === 'APIC' && !result.artworkUrl) {
          const url = parseApicFrame(frameData);
          if (url) result.artworkUrl = url;
        }
        offset += 10 + frameSize;
      }
    }

    // Basic FLAC metadata picture block parser
    if (
      bytes.length > 8 &&
      bytes[0] === 0x66 && // f
      bytes[1] === 0x4c && // L
      bytes[2] === 0x61 && // a
      bytes[3] === 0x43    // C
    ) {
      let offset = 4;
      while (offset + 4 < bytes.length) {
        const header = bytes[offset];
        const isLast = (header & 0x80) !== 0;
        const blockType = header & 0x7f;
        const blockLen = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
        offset += 4;
        if (offset + blockLen > bytes.length) break;

        if (blockType === 6 && blockLen > 32 && !result.artworkUrl) {
          const mimeLen = view.getUint32(offset + 4, false);
          let p = offset + 8;
          const mime = new TextDecoder('iso-8859-1').decode(bytes.slice(p, p + mimeLen)) || 'image/jpeg';
          p += mimeLen;
          const descLen = view.getUint32(p, false);
          p += 4 + descLen + 16; // skip width/height/depth/colors
          const picLen = view.getUint32(p, false);
          p += 4;
          if (p + picLen <= bytes.length) {
            const picBytes = bytes.slice(p, p + picLen);
            result.artworkUrl = URL.createObjectURL(new Blob([picBytes], { type: mime }));
          }
        }
        offset += blockLen;
        if (isLast) break;
      }
    }

    if (result.artworkUrl) {
      result.artworkAspect = await detectArtworkAspect(result.artworkUrl);
    }
  } catch {
    // Graceful fallback to filename metadata
  }
  return result;
}

export function detectArtworkAspect(url: string): Promise<'square' | 'landscape' | 'portrait'> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
      if (ratio > 1.18) resolve('landscape');
      else if (ratio < 0.82) resolve('portrait');
      else resolve('square');
    };
    img.onerror = () => resolve('square');
    img.src = url;
  });
}

export async function generateVideoThumbnailFromUrl(videoUrl: string): Promise<{
  thumbnailUrl: string | null;
  duration: number;
  resolution: string | undefined;
  aspect: 'square' | 'landscape' | 'portrait';
}> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    const finish = (payload: {
      thumbnailUrl: string | null;
      duration: number;
      resolution: string | undefined;
      aspect: 'square' | 'landscape' | 'portrait';
    }) => {
      if (settled) return;
      settled = true;
      video.src = '';
      resolve(payload);
    };

    const timer = window.setTimeout(() => {
      finish({ thumbnailUrl: null, duration: 0, resolution: undefined, aspect: 'landscape' });
    }, 4500);

    video.onloadedmetadata = () => {
      const target = Math.min(Math.max(1, video.duration * 0.15), 10);
      video.currentTime = Number.isFinite(target) ? target : 0;
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 360;
      const ratio = w / Math.max(1, h);
      const aspect = ratio > 1.18 ? 'landscape' : ratio < 0.82 ? 'portrait' : 'square';
      let thumbnailUrl: string | null = null;
      try {
        const canvas = document.createElement('canvas');
        const maxW = 480;
        const scale = Math.min(1, maxW / w);
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailUrl = canvas.toDataURL('image/jpeg', 0.82);
        }
      } catch {
        thumbnailUrl = null;
      }
      finish({
        thumbnailUrl,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        resolution: w && h ? `${w}×${h}` : undefined,
        aspect,
      });
    };

    video.onerror = () => {
      window.clearTimeout(timer);
      finish({ thumbnailUrl: null, duration: 0, resolution: undefined, aspect: 'landscape' });
    };

    video.src = videoUrl;
  });
}

export function getAudioDurationFromUrl(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const timeout = window.setTimeout(() => resolve(0), 3000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      resolve(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    audio.onerror = () => {
      window.clearTimeout(timeout);
      resolve(0);
    };
    audio.src = url;
  });
}

function parseTimestamp(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export function parseSubtitleFile(content: string): SubtitleCue[] {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/^WEBVTT[^\n]*\n+/, '');
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  blocks.forEach((block, index) => {
    const lines = block.trim().split('\n');
    if (lines.length === 0) return;
    const timeLineIdx = lines.findIndex((line) => line.includes('-->'));
    if (timeLineIdx === -1) return;
    const [startRaw, endRaw] = lines[timeLineIdx].split('-->');
    const start = parseTimestamp(startRaw);
    const end = parseTimestamp(endRaw.trim().split(/\s+/)[0]);
    const text = lines
      .slice(timeLineIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (text && end >= start) {
      cues.push({ id: `cue-${index}`, start, end, text });
    }
  });
  return cues;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}
