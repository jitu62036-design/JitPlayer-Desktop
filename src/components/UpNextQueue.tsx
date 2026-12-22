import React, { useState } from 'react';
import { X, Play, Music2 } from 'lucide-react';
import type { MediaTrack } from '../types/media';
import { formatDuration } from '../utils/metadataParser';

interface UpNextQueueProps {
  tracks: MediaTrack[];
  currentTrackId: string | null;
  onPlayTrack: (trackId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (trackId: string) => void;
  onOpenFullQueue?: () => void;
  compact?: boolean;
  maxItems?: number;
}

/** Three horizontal-line drag handle (as specifically required — not six-dot handles) */
function ThreeLineHandle() {
  return (
    <svg
      width="16"
      height="14"
      viewBox="0 0 16 14"
      fill="none"
      aria-hidden="true"
      className="shrink-0 opacity-60 transition-opacity group-hover:opacity-100"
    >
      <line x1="1" y1="2.5" x2="15" y2="2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="1" y1="7" x2="15" y2="7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="1" y1="11.5" x2="15" y2="11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function UpNextQueue({
  tracks,
  currentTrackId,
  onPlayTrack,
  onReorder,
  onRemove,
  onOpenFullQueue,
  compact = false,
  maxItems,
}: UpNextQueueProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const visibleTracks = maxItems ? tracks.slice(0, maxItems) : tracks;

  const handleDragStart = (index: number, e: React.DragEvent) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== index) {
      setOverIndex(index);
    }
  };

  const handleDrop = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    const rawFrom = e.dataTransfer.getData('text/plain');
    const fromIdx = dragIndex !== null ? dragIndex : Number(rawFrom);
    if (Number.isInteger(fromIdx) && fromIdx !== index && fromIdx >= 0 && fromIdx < tracks.length) {
      onReorder(fromIdx, index);
    }
    setDragIndex(null);
    setOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div
      className="jp-theme-transition rounded-2xl border p-4"
      style={{
        backgroundColor: 'var(--jp-surface)',
        borderColor: 'var(--jp-border)',
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <span
          className="jp-theme-transition font-display text-xs font-semibold tracking-wider"
          style={{ color: 'var(--jp-accent-bright)' }}
        >
          Up Next
        </span>
        {onOpenFullQueue ? (
          <button
            type="button"
            onClick={onOpenFullQueue}
            className="text-xs font-medium text-[var(--jp-text-secondary)] transition-colors hover:text-[var(--jp-text-primary)] whitespace-nowrap shrink-0"
          >
            Queue ({tracks.length}) &rsaquo;
          </button>
        ) : (
          <span className="tabular-nums text-xs text-[var(--jp-text-muted)]">{tracks.length} tracks</span>
        )}
      </div>

      {visibleTracks.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--jp-text-muted)]">
          Your queue is empty. Add songs from your library or drag media files here.
        </div>
      ) : (
        <ul className="space-y-1">
          {visibleTracks.map((track, idx) => {
            const isCurrent = track.id === currentTrackId;
            const isDragging = dragIndex === idx;
            const isOver = overIndex === idx && dragIndex !== idx;

            return (
              <li
                key={track.id}
                draggable
                onDragStart={(e) => handleDragStart(idx, e)}
                onDragOver={(e) => handleDragOver(idx, e)}
                onDrop={(e) => handleDrop(idx, e)}
                onDragEnd={handleDragEnd}
                className={`group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-all ${
                  isDragging ? 'opacity-40' : 'opacity-100'
                }`}
                style={{
                  backgroundColor: isOver
                    ? 'var(--jp-accent-muted)'
                    : isCurrent
                      ? 'rgba(255,255,255,0.06)'
                      : 'transparent',
                  borderTop: isOver ? '2px solid var(--jp-accent)' : '2px solid transparent',
                }}
              >
                <div
                  className="cursor-grab active:cursor-grabbing text-[var(--jp-text-muted)] hover:text-[var(--jp-text-primary)]"
                  title="Drag to reorder"
                >
                  <ThreeLineHandle />
                </div>

                <button
                  type="button"
                  onClick={() => onPlayTrack(track.id)}
                  className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border"
                  style={{
                    width: compact ? 38 : 44,
                    height: compact ? 38 : 44,
                    borderColor: isCurrent ? 'var(--jp-accent)' : 'var(--jp-divider)',
                  }}
                >
                  {track.artworkUrl ? (
                    <img
                      src={track.artworkUrl}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/5 text-[var(--jp-text-muted)]">
                      <Music2 className="h-4 w-4" />
                    </div>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-3.5 w-3.5 fill-white text-white" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayTrack(track.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div
                    className="truncate text-sm font-medium"
                    style={{
                      color: isCurrent ? 'var(--jp-accent-bright)' : 'var(--jp-text-primary)',
                    }}
                  >
                    {track.title}
                  </div>
                  <div className="truncate text-xs text-[var(--jp-text-secondary)]">
                    {track.artist}
                  </div>
                </button>

                <span className="font-mono-tabular shrink-0 text-xs text-[var(--jp-text-muted)]">
                  {formatDuration(track.duration)}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(track.id);
                  }}
                  aria-label={`Remove ${track.title} from queue`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--jp-text-muted)] opacity-0 transition-all hover:bg-white/10 hover:text-[var(--jp-text-primary)] group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
