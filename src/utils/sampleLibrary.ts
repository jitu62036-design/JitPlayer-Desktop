/**
 * Offline Sample Media Library for JitPlayer Preview & First-Run Testing
 * Generates real raster Canvas album artwork (varied aspect ratios: 16:9 and 1:1)
 * so the real pixel color extractor extracts authentic dynamic palettes from each
 * image, AND generates genuine playable WAV audio blobs using harmonic synthesis
 * so audio playback, seeking, speed, volume, and the 10-band equalizer work offline.
 */

import type { MediaTrack } from '../types/media';

interface SampleSpec {
  id: string;
  title: string;
  artist: string;
  album: string;
  fileName: string;
  folder: string;
  folderName: string;
  type: 'audio' | 'video';
  duration: number;
  sizeBytes: number;
  artworkAspect: 'square' | 'landscape';
  resolution?: string;
  codec: string;
  sampleStyle: 'amber' | 'ocean' | 'forest' | 'crimson' | 'violet' | 'sunset';
  colors: [string, string, string, string];
  freqs: number[];
  bpm: number;
}

const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'sample-audio-1',
    title: 'Warm Horizon',
    artist: 'Aarav Mehta',
    album: 'Amber Sessions',
    fileName: 'Warm Horizon - Aarav Mehta.wav',
    folder: 'C:\\Music\\Amber Sessions',
    folderName: 'Amber Sessions',
    type: 'audio',
    duration: 28,
    sizeBytes: 4939244,
    artworkAspect: 'landscape',
    codec: 'PCM 44.1kHz',
    sampleStyle: 'amber',
    colors: ['#1a0c04', '#9a4308', '#f59e0b', '#fde68a'],
    freqs: [220, 277.18, 329.63, 440],
    bpm: 92,
  },
  {
    id: 'sample-audio-2',
    title: 'Midnight Tide',
    artist: 'Elena Ross',
    album: 'Pacific Nocturnes',
    fileName: 'Midnight Tide - Elena Ross.wav',
    folder: 'C:\\Music\\Pacific Nocturnes',
    folderName: 'Pacific Nocturnes',
    type: 'audio',
    duration: 26,
    sizeBytes: 4586444,
    artworkAspect: 'square',
    codec: 'PCM 44.1kHz',
    sampleStyle: 'ocean',
    colors: ['#030e1c', '#0b4f8c', '#0ea5e9', '#bae6fd'],
    freqs: [196, 246.94, 293.66, 392],
    bpm: 84,
  },
  {
    id: 'sample-audio-3',
    title: 'Velvet Dusk',
    artist: 'Kabir Sen & Mira',
    album: 'City After Rain',
    fileName: 'Velvet Dusk - Kabir Sen.wav',
    folder: 'C:\\Music\\City After Rain',
    folderName: 'City After Rain',
    type: 'audio',
    duration: 24,
    sizeBytes: 4233644,
    artworkAspect: 'square',
    codec: 'PCM 44.1kHz',
    sampleStyle: 'crimson',
    colors: ['#18050d', '#881337', '#f43f5e', '#fecdd3'],
    freqs: [233.08, 293.66, 349.23, 466.16],
    bpm: 96,
  },
  {
    id: 'sample-audio-4',
    title: 'Emerald Drift',
    artist: 'Nora Lind',
    album: 'Northern Pines',
    fileName: 'Emerald Drift - Nora Lind.wav',
    folder: 'C:\\Music\\Northern Pines',
    folderName: 'Northern Pines',
    type: 'audio',
    duration: 30,
    sizeBytes: 5292044,
    artworkAspect: 'landscape',
    codec: 'PCM 44.1kHz',
    sampleStyle: 'forest',
    colors: ['#04140d', '#0f5c41', '#10b981', '#a7f3d0'],
    freqs: [174.61, 220, 261.63, 349.23],
    bpm: 78,
  },
  {
    id: 'sample-audio-5',
    title: 'Ultraviolet Echo',
    artist: 'Rohan Dev',
    album: 'Quiet Frequencies',
    fileName: 'Ultraviolet Echo - Rohan Dev.wav',
    folder: 'C:\\Music\\Quiet Frequencies',
    folderName: 'Quiet Frequencies',
    type: 'audio',
    duration: 25,
    sizeBytes: 4410044,
    artworkAspect: 'square',
    codec: 'PCM 44.1kHz',
    sampleStyle: 'violet',
    colors: ['#0f0722', '#4c1d95', '#8b5cf6', '#ddd6fe'],
    freqs: [261.63, 311.13, 392, 466.16],
    bpm: 100,
  },
  {
    id: 'sample-video-1',
    title: 'Solar Ridge — Sample Reel',
    artist: 'JitPlayer Sample Media',
    album: 'Built-in Demo Films',
    fileName: 'Solar_Ridge_4K_Sample.mp4',
    folder: 'C:\\Videos\\Demo Reels',
    folderName: 'Demo Reels',
    type: 'video',
    duration: 32,
    sizeBytes: 184220160,
    artworkAspect: 'landscape',
    resolution: '3840×2160',
    codec: 'HEVC / Sample Canvas',
    sampleStyle: 'sunset',
    colors: ['#18080a', '#9a3412', '#fb923c', '#fef08a'],
    freqs: [164.81, 207.65, 246.94, 329.63],
    bpm: 74,
  },
  {
    id: 'sample-video-2',
    title: 'Fjord Light — Sample Reel',
    artist: 'JitPlayer Sample Media',
    album: 'Built-in Demo Films',
    fileName: 'Fjord_Light_1080p_Sample.mkv',
    folder: 'C:\\Videos\\Nature Clips',
    folderName: 'Nature Clips',
    type: 'video',
    duration: 28,
    sizeBytes: 94112540,
    artworkAspect: 'landscape',
    resolution: '1920×1080',
    codec: 'H.264 / Sample Canvas',
    sampleStyle: 'ocean',
    colors: ['#04121b', '#0f4c5c', '#38bdf8', '#e0f2fe'],
    freqs: [146.83, 220, 293.66, 369.99],
    bpm: 68,
  },
  {
    id: 'sample-video-3',
    title: 'Botanic Canopy — Sample Reel',
    artist: 'JitPlayer Sample Media',
    album: 'Built-in Demo Films',
    fileName: 'Botanic_Canopy_2K_Sample.mp4',
    folder: 'C:\\Videos\\Nature Clips',
    folderName: 'Nature Clips',
    type: 'video',
    duration: 26,
    sizeBytes: 128450900,
    artworkAspect: 'landscape',
    resolution: '2560×1440',
    codec: 'VP9 / Sample Canvas',
    sampleStyle: 'forest',
    colors: ['#05150e', '#166534', '#22c55e', '#bbf7d0'],
    freqs: [196, 261.63, 329.63, 392],
    bpm: 80,
  },
];

function renderArtworkDataUrl(spec: SampleSpec): string {
  const w = spec.artworkAspect === 'landscape' ? 960 : 640;
  const h = spec.artworkAspect === 'landscape' ? 540 : 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const [c0, c1, c2, c3] = spec.colors;

  // Deep atmospheric base gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, c0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft luminous orb
  const orb = ctx.createRadialGradient(w * 0.62, h * 0.36, 12, w * 0.62, h * 0.36, Math.max(w, h) * 0.56);
  orb.addColorStop(0, c3);
  orb.addColorStop(0.28, c2);
  orb.addColorStop(0.7, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  // Secondary warm/cool bloom
  const orb2 = ctx.createRadialGradient(w * 0.2, h * 0.78, 8, w * 0.2, h * 0.78, Math.max(w, h) * 0.45);
  orb2.addColorStop(0, c2);
  orb2.addColorStop(0.65, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Artistic style geometry (vinyl grooves / ridge horizon / aurora ribbons)
  if (spec.sampleStyle === 'amber' || spec.sampleStyle === 'sunset') {
    // Layered mountain ridge silhouettes with warm rim glow
    const layers = 4;
    for (let l = 0; l < layers; l++) {
      const baseY = h * (0.56 + l * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const wave =
          Math.sin(x * 0.008 + l * 1.9) * (32 - l * 4) +
          Math.cos(x * 0.019 + l * 0.7) * (16 - l * 2);
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(10, 6, 4, ${0.32 + l * 0.18})`;
      ctx.fill();
    }
    // Crisp solar disc
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.36, h * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = c3;
    ctx.fill();
  } else if (spec.sampleStyle === 'ocean') {
    // Reflective water rings and horizon
    ctx.fillStyle = 'rgba(2, 10, 22, 0.42)';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.strokeStyle = c3;
    ctx.globalAlpha = 0.32;
    for (let i = 0; i < 14; i++) {
      const y = h * 0.58 + i * (h * 0.028);
      ctx.lineWidth = Math.max(1, 3 - i * 0.15);
      ctx.beginPath();
      ctx.moveTo(w * (0.28 - i * 0.015), y);
      ctx.lineTo(w * (0.72 + i * 0.015), y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Soft moon circle
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.34, Math.min(w, h) * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.fill();
  } else if (spec.sampleStyle === 'forest') {
    // Atmospheric mist arcs & soft vertical shafts
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 8; i++) {
      const x = w * (0.1 + i * 0.11);
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x - 45, h);
      ctx.lineTo(x - 75, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * (0.12 * r), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (spec.sampleStyle === 'crimson') {
    // Warm vinyl-inspired concentric reflections
    const cx = w * 0.5;
    const cy = h * 0.5;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) * (0.08 + i * 0.018), 0, Math.PI * 2);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(254, 205, 211, 0.28)' : 'rgba(12, 4, 8, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = c2;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.032, 0, Math.PI * 2);
    ctx.fillStyle = c0;
    ctx.fill();
  } else {
    // Violet translucent harmonic waves
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const y = h * 0.5 + Math.sin(x * 0.012 + i * 0.7) * (60 + i * 18) * Math.cos(x * 0.003);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 2 === 0 ? c3 : c2;
      ctx.globalAlpha = 0.25 + (i % 3) * 0.12;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Subtle corner vignette for depth
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Subtle typographic title imprint on artwork corner (editorial sleeve feel)
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `600 ${Math.round(h * 0.052)}px "Outfit", sans-serif`;
  ctx.fillText(spec.title, w * 0.055, h * 0.87);
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = `500 ${Math.round(h * 0.032)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(spec.artist, w * 0.055, h * 0.925);

  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Generates a real PCM 16-bit WAV audio Blob with lush warm ambient chords
 * and a soft pulse so built-in sample tracks actually play offline.
 */
function synthesizeWavBlobUrl(freqs: number[], durationSec: number, bpm: number): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const beatLen = 60 / bpm;
  const chordShift = [1, 0.890899, 0.749154, 0.943874]; // warm I - bVII - V - VI progression

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / (beatLen * 4)) % chordShift.length;
    const mult = chordShift[barIdx];

    // Smooth pad chord
    let sig = 0;
    for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
      const f = freqs[fIdx] * mult;
      const slowDrift = 1 + Math.sin(t * (0.4 + fIdx * 0.13)) * 0.002;
      sig += Math.sin(2 * Math.PI * f * slowDrift * t) * (0.14 / (1 + fIdx * 0.18));
    }

    // Gentle plucked arpeggio note on eighth notes
    const arpStep = Math.floor(t / (beatLen * 0.5));
    const arpLocal = t % (beatLen * 0.5);
    const arpFreq = freqs[arpStep % freqs.length] * mult * 2;
    const arpEnv = Math.exp(-arpLocal * 8.5);
    sig += Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.1;

    // Soft warm bass pulse
    const beatLocal = t % beatLen;
    const kickEnv = Math.exp(-beatLocal * 12);
    const bassFreq = (freqs[0] * mult) / 2;
    sig += Math.sin(2 * Math.PI * bassFreq * t) * (0.18 + kickEnv * 0.16);

    // Master fade-in / fade-out
    const fadeIn = Math.min(1, t / 1.2);
    const fadeOut = Math.min(1, (durationSec - t) / 1.8);
    const sample = Math.max(-0.92, Math.min(0.92, sig * fadeIn * fadeOut * 0.75));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

let cachedTracks: MediaTrack[] | null = null;

export function getSampleLibrary(): MediaTrack[] {
  if (cachedTracks) return cachedTracks;

  const now = Date.now();
  cachedTracks = SAMPLE_SPECS.map((spec, idx) => ({
    id: spec.id,
    title: spec.title,
    artist: spec.artist,
    album: spec.album,
    fileName: spec.fileName,
    filePath: `${spec.folder}\\${spec.fileName}`,
    folder: spec.folder,
    folderName: spec.folderName,
    url: synthesizeWavBlobUrl(spec.freqs, spec.duration, spec.bpm),
    artworkUrl: renderArtworkDataUrl(spec),
    artworkAspect: spec.artworkAspect,
    duration: spec.duration,
    sizeBytes: spec.sizeBytes,
    type: spec.type,
    resolution: spec.resolution,
    codec: spec.codec,
    addedAt: now - (SAMPLE_SPECS.length - idx) * 86400000,
    isSample: true,
    sampleStyle: spec.sampleStyle,
    sampleBpm: spec.bpm,
    sampleKey: spec.freqs,
  }));

  return cachedTracks;
}
