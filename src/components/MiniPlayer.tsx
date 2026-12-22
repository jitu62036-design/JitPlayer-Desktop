import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Volume2,
  VolumeX,
  Maximize2,
  Music2,
  Film,
} from 'lucide-react';
import type { MediaTrack } from '../types/media';
import { formatDuration } from '../utils/metadataParser';

interface MiniPlayerProps {
  track: MediaTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isFavorite: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: () => void;
  onExpand: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isFavorite,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onExpand,
}: MiniPlayerProps) {
  const effectiveDuration = Math.max(duration || track.duration || 0, 0);
  const progressPct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const volPct = isMuted ? 0 : Math.round(volume * 100);

  return (
    <div
      className="jp-theme-transition shrink-0 border-t px-4 py-2.5 backdrop-blur-xl"
      style={{
        background: 'linear-gradient(90deg, var(--jp-dominant-deep) 0%, var(--jp-sidebar-bg) 55%, var(--jp-titlebar-bg) 100%)',
        borderColor: 'var(--jp-border)',
      }}
    >
      {/* Slim interactive progress bar along top edge */}
      <div className="mb-2 flex items-center gap-3">
        <span className="font-mono-tabular w-10 text-right text-[11px] text-[var(--jp-text-muted)]">
          {formatDuration(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={effectiveDuration || 1}
          step={0.1}
          value={Math.min(currentTime, effectiveDuration || 1)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Mini player seekbar"
          className="jp-slider flex-1"
          style={{
            background: `linear-gradient(to right, var(--jp-accent) ${progressPct}%, var(--jp-track-bg) ${progressPct}%)`,
            borderRadius: 9999,
            height: 3,
          }}
        />
        <span className="font-mono-tabular w-10 text-[11px] text-[var(--jp-text-muted)]">
          {formatDuration(effectiveDuration)}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        {/* Track Info */}
        <button
          type="button"
          onClick={onExpand}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div
            className="jp-theme-transition flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
            style={{ borderColor: 'var(--jp-border-strong)' }}
          >
            {track.artworkUrl ? (
              <img
                src={track.artworkUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : track.type === 'video' ? (
              <Film className="h-4 w-4 text-[var(--jp-text-muted)]" />
            ) : (
              <Music2 className="h-4 w-4 text-[var(--jp-text-muted)]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-[var(--jp-text-primary)]">{track.title}</div>
            <div className="truncate text-xs text-[var(--jp-text-secondary)]">{track.artist}</div>
          </div>
        </button>

        {/* Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
            className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            style={{ color: isFavorite ? 'var(--jp-accent-bright)' : 'var(--jp-text-secondary)' }}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--jp-text-primary)] transition-colors hover:bg-white/10"
          >
            <SkipBack className="h-4 w-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="jp-theme-transition flex h-10 w-10 items-center justify-center rounded-full border text-white transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--jp-accent-muted)',
              borderColor: 'var(--jp-accent)',
              boxShadow: '0 0 14px var(--jp-accent-glow)',
            }}
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 translate-x-0.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--jp-text-primary)] transition-colors hover:bg-white/10"
          >
            <SkipForward className="h-4 w-4 fill-current" />
          </button>
        </div>

        {/* Volume & Expand */}
        <div className="hidden items-center gap-2.5 sm:flex sm:w-44 justify-end shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label="Toggle mute"
            className="text-[var(--jp-text-secondary)] hover:text-[var(--jp-text-primary)]"
          >
            {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Mini player volume"
            className="jp-slider w-20"
            style={{
              background: `linear-gradient(to right, var(--jp-accent) ${volPct}%, var(--jp-track-bg) ${volPct}%)`,
              borderRadius: 9999,
              height: 3,
            }}
          />
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open Now Playing"
            title="Open Now Playing"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
