/**
 * Real Artwork Pixel Color Extractor for JitPlayer
 * Reads actual image pixels via an offscreen <canvas>, buckets hues weighted by
 * saturation and mid-range luminance, derives WCAG-readable contrast tokens,
 * caches palettes in memory + localStorage, and returns a neutral fallback when
 * artwork is unavailable.
 */

import type { ExtractedPalette } from '../types/media';

const CACHE_KEY = 'jitplayer_palette_cache_v1';
const memoryCache = new Map<string, ExtractedPalette>();
let cacheLoaded = false;

export const NEUTRAL_FALLBACK_PALETTE: ExtractedPalette = {
  key: 'neutral-fallback',
  dominant: '#24252a',
  dominantDeep: '#09090b',
  accent: '#d4d4d8',
  accentBright: '#f4f4f5',
  accentMuted: 'rgba(212, 212, 216, 0.22)',
  accentGlow: 'rgba(212, 212, 216, 0.25)',
  accentContrast: '#0b0c0f',
  surface: 'rgba(24, 24, 28, 0.72)',
  surfaceHover: 'rgba(38, 38, 44, 0.84)',
  border: 'rgba(255, 255, 255, 0.1)',
  borderStrong: 'rgba(212, 212, 216, 0.5)',
  isFallback: true,
};

function loadCache() {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, ExtractedPalette>;
    Object.entries(parsed).forEach(([k, v]) => {
      if (v && typeof v.accent === 'string') {
        memoryCache.set(k, v);
      }
    });
  } catch {
    // ignore corrupt cache
  }
}

function saveCache() {
  try {
    // Cap persisted entries at 80 to keep storage light
    const entries = Array.from(memoryCache.entries()).slice(-80);
    const obj: Record<string, ExtractedPalette> = {};
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hn) * 255),
    Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const transform = (v: number) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function makePaletteFromHsl(
  key: string,
  domH: number,
  domS: number,
  accH: number,
  accS: number,
  accL: number
): ExtractedPalette {
  const clampedDomS = Math.min(0.62, Math.max(0.22, domS));
  const clampedAccS = Math.min(0.88, Math.max(0.55, accS));
  const clampedAccL = Math.min(0.64, Math.max(0.48, accL));

  const domRgb = hslToRgb(domH, clampedDomS, 0.22);
  const deepRgb = hslToRgb(domH, clampedDomS * 0.85, 0.07);
  const accRgb = hslToRgb(accH, clampedAccS, clampedAccL);
  const brightRgb = hslToRgb(accH, Math.min(0.95, clampedAccS + 0.05), Math.min(0.76, clampedAccL + 0.14));
  const surfRgb = hslToRgb(domH, clampedDomS * 0.65, 0.11);
  const surfHoverRgb = hslToRgb(domH, clampedDomS * 0.72, 0.16);

  const lum = relativeLuminance(accRgb[0], accRgb[1], accRgb[2]);
  const accentContrast = lum > 0.42 ? '#0b0b0e' : '#ffffff';

  return {
    key,
    dominant: rgbToHex(...domRgb),
    dominantDeep: rgbToHex(...deepRgb),
    accent: rgbToHex(...accRgb),
    accentBright: rgbToHex(...brightRgb),
    accentMuted: `rgba(${accRgb[0]}, ${accRgb[1]}, ${accRgb[2]}, 0.22)`,
    accentGlow: `rgba(${accRgb[0]}, ${accRgb[1]}, ${accRgb[2]}, 0.42)`,
    accentContrast,
    surface: `rgba(${surfRgb[0]}, ${surfRgb[1]}, ${surfRgb[2]}, 0.72)`,
    surfaceHover: `rgba(${surfHoverRgb[0]}, ${surfHoverRgb[1]}, ${surfHoverRgb[2]}, 0.84)`,
    border: `rgba(${accRgb[0]}, ${accRgb[1]}, ${accRgb[2]}, 0.22)`,
    borderStrong: `rgba(${accRgb[0]}, ${accRgb[1]}, ${accRgb[2]}, 0.72)`,
    isFallback: false,
  };
}

function cacheKeyForUrl(url: string): string {
  // Keep data URL cache keys short and collision-resistant
  if (url.length > 180) {
    let hash = 2166136261;
    for (let i = 0; i < url.length; i++) {
      hash ^= url.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `img_${url.length}_${(hash >>> 0).toString(16)}`;
  }
  return url;
}

export function extractPaletteFromImageData(
  data: Uint8ClampedArray,
  cacheKey: string
): ExtractedPalette {
  const HUE_BINS = 36; // 10-degree buckets
  const binWeight = new Float32Array(HUE_BINS);
  const binSatSum = new Float32Array(HUE_BINS);
  const binLumSum = new Float32Array(HUE_BINS);
  const binCount = new Uint32Array(HUE_BINS);

  const domBins = new Float32Array(HUE_BINS);
  const domSatSum = new Float32Array(HUE_BINS);
  const domCount = new Uint32Array(HUE_BINS);

  let totalValid = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const [h, s, l] = rgbToHsl(r, g, b);
    totalValid++;

    const bin = Math.floor(h / 10) % HUE_BINS;

    // Dominant atmospheric color (includes muted/darker rich tones)
    if (l > 0.06 && l < 0.88 && s > 0.08) {
      const domW = s * 0.7 + (1 - Math.abs(l - 0.35)) * 0.3;
      domBins[bin] += domW;
      domSatSum[bin] += s;
      domCount[bin]++;
    }

    // Vibrant accent color (favors saturated mid-luminance pixels)
    if (s > 0.22 && l > 0.16 && l < 0.82) {
      const lumPreference = 1 - Math.abs(l - 0.52) * 1.6;
      const weight = s * s * Math.max(0.15, lumPreference);
      binWeight[bin] += weight;
      binSatSum[bin] += s * weight;
      binLumSum[bin] += l * weight;
      binCount[bin]++;
    }
  }

  if (totalValid === 0) {
    return { ...NEUTRAL_FALLBACK_PALETTE, key: cacheKey };
  }

  // Find dominant hue bin
  let bestDomBin = -1;
  let bestDomWeight = 0;
  for (let b = 0; b < HUE_BINS; b++) {
    if (domBins[b] > bestDomWeight) {
      bestDomWeight = domBins[b];
      bestDomBin = b;
    }
  }

  // Find vibrant accent hue bin
  let bestAccBin = -1;
  let bestAccWeight = 0;
  for (let b = 0; b < HUE_BINS; b++) {
    if (binWeight[b] > bestAccWeight) {
      bestAccWeight = binWeight[b];
      bestAccBin = b;
    }
  }

  if (bestAccBin === -1 && bestDomBin === -1) {
    // Truly monochrome artwork — return neutral fallback
    return { ...NEUTRAL_FALLBACK_PALETTE, key: cacheKey };
  }

  const accBin = bestAccBin !== -1 ? bestAccBin : bestDomBin;
  const domBin = bestDomBin !== -1 ? bestDomBin : accBin;

  const accH = accBin * 10 + 5;
  const accS =
    binWeight[accBin] > 0
      ? binSatSum[accBin] / binWeight[accBin]
      : domCount[domBin] > 0
        ? domSatSum[domBin] / domCount[domBin]
        : 0.6;
  const accL = binWeight[accBin] > 0 ? binLumSum[accBin] / binWeight[accBin] : 0.56;

  const domH = domBin * 10 + 5;
  const domS = domCount[domBin] > 0 ? domSatSum[domBin] / domCount[domBin] : accS * 0.7;

  return makePaletteFromHsl(cacheKey, domH, domS, accH, accS, accL);
}

export async function extractPaletteFromArtwork(artworkUrl: string | null): Promise<ExtractedPalette> {
  if (!artworkUrl) {
    return NEUTRAL_FALLBACK_PALETTE;
  }

  loadCache();
  const key = cacheKeyForUrl(artworkUrl);
  const cached = memoryCache.get(key);
  if (cached) {
    return cached;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timeout = window.setTimeout(() => {
      resolve(NEUTRAL_FALLBACK_PALETTE);
    }, 3500);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(NEUTRAL_FALLBACK_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const palette = extractPaletteFromImageData(imageData.data, key);
        memoryCache.set(key, palette);
        saveCache();
        resolve(palette);
      } catch {
        // Canvas tainted or decode error -> neutral fallback
        resolve(NEUTRAL_FALLBACK_PALETTE);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(NEUTRAL_FALLBACK_PALETTE);
    };

    img.src = artworkUrl;
  });
}

export function applyPaletteToDocument(
  palette: ExtractedPalette,
  dynamicEnabled: boolean,
  intensity: number,
  transitionMs: number
) {
  const root = document.documentElement;
  const active = dynamicEnabled ? palette : NEUTRAL_FALLBACK_PALETTE;
  const clampedIntensity = Math.max(0.2, Math.min(1, intensity));

  root.style.setProperty('--jp-accent', active.accent);
  root.style.setProperty('--jp-accent-bright', active.accentBright);
  root.style.setProperty('--jp-accent-muted', active.accentMuted);
  root.style.setProperty('--jp-accent-glow', active.accentGlow);
  root.style.setProperty('--jp-accent-contrast', active.accentContrast);
  root.style.setProperty('--jp-dominant', active.dominant);
  root.style.setProperty('--jp-dominant-deep', active.dominantDeep);
  root.style.setProperty('--jp-surface', active.surface);
  root.style.setProperty('--jp-surface-hover', active.surfaceHover);
  root.style.setProperty('--jp-border', active.border);
  root.style.setProperty('--jp-border-strong', active.borderStrong);
  root.style.setProperty('--jp-color-intensity', String(clampedIntensity));
  root.style.setProperty('--jp-transition-ms', `${transitionMs}ms`);
}
