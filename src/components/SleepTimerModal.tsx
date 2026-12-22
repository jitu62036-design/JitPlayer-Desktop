import React, { useState } from 'react';
import { X, Timer } from 'lucide-react';

interface SleepTimerModalProps {
  remainingSeconds: number | null;
  onSetTimer: (seconds: number | null) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: '15 min', seconds: 15 * 60 },
  { label: '30 min', seconds: 30 * 60 },
  { label: '45 min', seconds: 45 * 60 },
  { label: '60 min', seconds: 60 * 60 },
  { label: '90 min', seconds: 90 * 60 },
];

export function SleepTimerModal({ remainingSeconds, onSetTimer, onClose }: SleepTimerModalProps) {
  const [customMinutes, setCustomMinutes] = useState(20);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className="jp-theme-transition w-full max-w-sm rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--jp-card-bg)',
          borderColor: 'var(--jp-border)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            <h2 className="font-display text-lg font-semibold text-[var(--jp-text-primary)]">
              Sleep Timer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sleep timer"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-secondary)] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-[var(--jp-text-secondary)]">
          Playback pauses automatically with a gentle fade-out when the timer completes.
        </p>

        {remainingSeconds !== null && (
          <div
            className="mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--jp-accent-muted)',
              borderColor: 'var(--jp-border-strong)',
            }}
          >
            <span className="font-medium text-[var(--jp-text-primary)]">
              Active countdown: <span className="font-mono-tabular">{Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onSetTimer(null);
                onClose();
              }}
              className="font-semibold underline"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onSetTimer(preset.seconds);
                onClose();
              }}
              className="rounded-xl border py-2.5 text-sm font-medium text-[var(--jp-text-primary)] transition-colors hover:bg-white/10"
              style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'rgba(255,255,255,0.03)' }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 border-t pt-4" style={{ borderColor: 'var(--jp-divider)' }}>
          <input
            type="number"
            min={1}
            max={480}
            value={customMinutes}
            onChange={(e) => setCustomMinutes(Math.max(1, Math.min(480, Number(e.target.value) || 1)))}
            className="w-20 rounded-lg border bg-transparent px-2.5 py-2 font-mono-tabular text-sm text-[var(--jp-text-primary)]"
            style={{ borderColor: 'var(--jp-divider)' }}
          />
          <span className="text-xs text-[var(--jp-text-secondary)]">minutes</span>
          <button
            type="button"
            onClick={() => {
              onSetTimer(customMinutes * 60);
              onClose();
            }}
            className="jp-theme-transition ml-auto rounded-xl px-4 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--jp-accent)',
              color: 'var(--jp-accent-contrast)',
            }}
          >
            Start
          </button>
        </div>
      </div>
    </div>
  );
}
