import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { EqualizerSettings } from '../types/media';
import { EQ_LABELS, EQ_PRESETS } from '../utils/audioEngine';

interface EqualizerModalProps {
  settings: EqualizerSettings;
  onChange: (next: EqualizerSettings) => void;
  onClose: () => void;
}

export function EqualizerModal({ settings, onChange, onClose }: EqualizerModalProps) {
  const handleBandChange = (index: number, value: number) => {
    const nextBands = [...settings.bands];
    nextBands[index] = value;
    onChange({ ...settings, enabled: true, preset: 'Custom', bands: nextBands });
  };

  const handlePreset = (name: string) => {
    const presetBands = EQ_PRESETS[name];
    if (!presetBands) return;
    onChange({ ...settings, enabled: true, preset: name, bands: [...presetBands] });
  };

  // Build SVG frequency response polyline
  const width = 460;
  const height = 84;
  const points = settings.bands
    .map((db, idx) => {
      const x = (idx / (settings.bands.length - 1)) * width;
      const y = height / 2 - (db / 12) * (height / 2 - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className="jp-theme-transition w-full max-w-xl rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--jp-card-bg)',
          borderColor: 'var(--jp-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--jp-text-primary)]">
              10-Band Equalizer
            </h2>
            <p className="text-xs text-[var(--jp-text-secondary)]">
              Real-time Web Audio filter curve applied to playback
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
              className="jp-theme-transition rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={
                settings.enabled
                  ? {
                      backgroundColor: 'var(--jp-accent-muted)',
                      borderColor: 'var(--jp-accent)',
                      color: 'var(--jp-text-primary)',
                    }
                  : {
                      backgroundColor: 'transparent',
                      borderColor: 'var(--jp-divider)',
                      color: 'var(--jp-text-secondary)',
                    }
              }
            >
              {settings.enabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close equalizer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-secondary)] hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {Object.keys(EQ_PRESETS).map((name) => {
            const active = settings.preset === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => handlePreset(name)}
                className="jp-theme-transition rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--jp-accent)',
                        borderColor: 'var(--jp-accent)',
                        color: 'var(--jp-accent-contrast)',
                      }
                    : {
                        backgroundColor: 'rgba(255,255,255,0.04)',
                        borderColor: 'var(--jp-divider)',
                        color: 'var(--jp-text-secondary)',
                      }
                }
              >
                {name}
              </button>
            );
          })}
        </div>

        {/* Curve preview */}
        <div
          className="mt-5 overflow-hidden rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'rgba(0,0,0,0.32)' }}
        >
          <svg viewBox={`0 0 ${width} ${height}`} className="h-20 w-full" preserveAspectRatio="none">
            <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
            <polyline
              fill="none"
              stroke={settings.enabled ? 'var(--jp-accent)' : 'rgba(255,255,255,0.3)'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />
          </svg>
        </div>

        {/* Sliders */}
        <div className="mt-5 grid grid-cols-10 gap-2">
          {settings.bands.map((db, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <span className="font-mono-tabular text-[10px] text-[var(--jp-text-muted)]">
                {db > 0 ? `+${db}` : db}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={db}
                onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                aria-label={`${EQ_LABELS[idx]} Hz`}
                className="h-28 w-1 cursor-pointer appearance-none rounded-full bg-white/15"
                style={{
                  writingMode: 'vertical-lr',
                  direction: 'rtl',
                  accentColor: 'var(--jp-accent)',
                }}
              />
              <span className="font-mono-tabular text-[10px] text-[var(--jp-text-secondary)]">
                {EQ_LABELS[idx]}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--jp-divider)' }}>
          <button
            type="button"
            onClick={() => handlePreset('Flat')}
            className="flex items-center gap-1.5 text-xs text-[var(--jp-text-secondary)] hover:text-[var(--jp-text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Flat
          </button>
          <button
            type="button"
            onClick={onClose}
            className="jp-theme-transition rounded-xl px-4 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--jp-accent)',
              color: 'var(--jp-accent-contrast)',
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
