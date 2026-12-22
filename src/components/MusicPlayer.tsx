import React, { useState } from 'react';
import {
  Heart,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Sliders,
  Timer,
  Volume2,
  Volume1,
  VolumeX,
  ListMusic,
  Maximize2,
  Minimize2,
  Music2,
  Gauge,
} from 'lucide-react';
import type { MediaTrack, RepeatMode } from '../types/media';
import { formatDuration } from '../utils/metadataParser';
import { UpNextQueue } from './UpNextQueue';

interface MusicPlayerProps {
  track: MediaTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isFavorite: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackSpeed: number;
  equalizerEnabled: boolean;
  sleepTimerRemaining: number | null;
  queue: MediaTrack[];
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSpeedChange: (speed: number) => void;
  onOpenEqualizer: () => void;
  onOpenSleepTimer: () => void;
  onPlayTrack: (id: string) => void;
  onReorderQueue: (from: number, to: number) => void;
  onRemoveFromQueue: (id: string) => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0, 4.0];

export function MusicPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isFavorite,
  shuffle,
  repeat,
  playbackSpeed,
  equalizerEnabled,
  sleepTimerRemaining,
  queue,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onToggleShuffle,
  onCycleRepeat,
  onSpeedChange,
  onOpenEqualizer,
  onOpenSleepTimer,
  onPlayTrack,
  onReorderQueue,
  onRemoveFromQueue,
}: MusicPlayerProps) {
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [isFullscreenArt, setIsFullscreenArt] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const effectiveDuration = Math.max(duration || track.duration || 0, 0);
  const progressPct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const displayVolume = isMuted ? 0 : Math.round(volume * 100);

  const aspectClass =
    track.artworkAspect === 'landscape'
      ? 'aspect-video w-full max-w-[540px]'
      : track.artworkAspect === 'portrait'
        ? 'aspect-[3/4] max-h-[420px] w-auto'
        : 'aspect-square w-full max-w-[390px]';

  // Build upcoming queue excluding the currently playing track for the inline card
  const currentIdx = queue.findIndex((t) => t.id === track.id);
  const upcomingTracks =
    currentIdx >= 0
      ? [...queue.slice(currentIdx + 1), ...queue.slice(0, currentIdx)]
      : queue;

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  const formatSleepRemaining = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  if (isFullscreenArt) {
    return (
      <div
        className="jp-theme-transition fixed inset-0 z-50 flex flex-col items-center justify-center p-8"
        style={{
          background:
            'radial-gradient(circle at 35% 30%, var(--jp-dominant) 0%, var(--jp-dominant-deep) 45%, #000000 88%)',
        }}
      >
        <button
          type="button"
          onClick={() => setIsFullscreenArt(false)}
          className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white transition-colors hover:bg-white/10"
          aria-label="Exit fullscreen Now Playing"
        >
          <Minimize2 className="h-4 w-4" />
        </button>

        <div
          className={`jp-theme-transition relative overflow-hidden rounded-3xl border-2 ${aspectClass} max-w-[600px]`}
          style={{
            borderColor: 'var(--jp-accent)',
            boxShadow: '0 24px 80px -12px var(--jp-accent-glow)',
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
            <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-zinc-500">
              <Music2 className="h-20 w-20" />
            </div>
          )}
        </div>

        <div className="mt-8 w-full max-w-xl text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
            {track.title}
          </h1>
          <p className="mt-1.5 text-sm text-white/70">
            {track.artist} · {track.album}
          </p>

          <div className="mt-6">
            <input
              type="range"
              min={0}
              max={effectiveDuration || 1}
              step={0.1}
              value={Math.min(currentTime, effectiveDuration || 1)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek track"
              className="jp-slider w-full"
              style={{
                background: `linear-gradient(to right, var(--jp-accent) ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%)`,
                borderRadius: 9999,
                height: 4,
              }}
            />
            <div className="mt-2 flex justify-between font-mono-tabular text-xs text-white/60">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(effectiveDuration)}</span>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <SkipBack className="h-6 w-6 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="jp-theme-transition flex h-16 w-16 items-center justify-center rounded-full border-2 text-white transition-transform hover:scale-105 active:scale-95"
              style={{
                backgroundColor: 'var(--jp-accent-muted)',
                borderColor: 'var(--jp-accent)',
                boxShadow: '0 0 28px var(--jp-accent-glow)',
              }}
            >
              {isPlaying ? <Pause className="h-7 w-7 fill-white" /> : <Play className="h-7 w-7 translate-x-0.5 fill-white" />}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <SkipForward className="h-6 w-6 fill-current" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="jp-view-enter flex h-full w-full flex-col overflow-y-auto jp-scroll px-6 py-6 lg:px-10 lg:py-8">
      <div className="mx-auto grid w-full max-w-[1220px] flex-1 items-center gap-8 lg:grid-cols-[minmax(320px,46%)_1fr] lg:gap-12">
        {/* Left Column: Large Aspect-Preserving Artwork */}
        <div className="flex flex-col items-center justify-center">
          <div className="group relative flex w-full items-center justify-center">
            <div
              className={`jp-theme-transition relative overflow-hidden rounded-[22px] border-[3px] ${aspectClass}`}
              style={{
                borderColor: 'var(--jp-accent)',
                boxShadow: '0 22px 64px -18px var(--jp-accent-glow), 0 0 24px -4px var(--jp-accent-muted)',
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
                <div
                  className="flex h-full w-full flex-col items-center justify-center gap-3"
                  style={{
                    background: 'linear-gradient(145deg, var(--jp-dominant) 0%, #0d0d10 100%)',
                  }}
                >
                  <Music2 className="h-20 w-20 text-white/30" />
                  <span className="text-xs text-white/50">No embedded artwork</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsFullscreenArt(true)}
                aria-label="Expand Now Playing"
                title="Full-screen Now Playing"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl bg-black/55 text-white opacity-0 backdrop-blur-md transition-opacity hover:bg-black/80 group-hover:opacity-100"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {track.isSample && (
            <p className="mt-4 text-center text-xs text-[var(--jp-text-muted)]">
              Built-in sample audio · Drag and drop MP3, FLAC, or WAV files to extract real embedded artwork
            </p>
          )}
        </div>

        {/* Right Column: Controls matching desktop JitPlayer reference */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* Header Row: Title, Artist · Album, Heart */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display truncate text-3xl font-semibold tracking-tight text-[var(--jp-text-primary)]">
                {track.title}
              </h1>
              <p className="mt-1 truncate text-sm text-[var(--jp-text-secondary)]">
                <span>{track.artist}</span>
                <span aria-hidden="true" className="mx-2 opacity-60">·</span>
                <span>{track.album}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              className="jp-theme-transition mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-transform hover:scale-105 active:scale-95"
              style={{
                borderColor: isFavorite ? 'var(--jp-accent)' : 'transparent',
                backgroundColor: isFavorite ? 'var(--jp-accent-muted)' : 'transparent',
                color: isFavorite ? 'var(--jp-accent-bright)' : 'var(--jp-text-primary)',
              }}
            >
              <Heart className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Seekbar */}
          <div>
            <input
              type="range"
              min={0}
              max={effectiveDuration || 1}
              step={0.1}
              value={Math.min(currentTime, effectiveDuration || 1)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Playback seekbar"
              className="jp-slider w-full"
              style={{
                background: `linear-gradient(to right, var(--jp-accent) ${progressPct}%, var(--jp-track-bg) ${progressPct}%)`,
                borderRadius: 9999,
                height: 4,
              }}
            />
            <div className="mt-2 flex items-center justify-between font-mono-tabular text-xs text-[var(--jp-text-secondary)]">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(effectiveDuration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between px-2 sm:px-6">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Toggle shuffle"
              title="Shuffle"
              className="jp-theme-transition flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: shuffle ? 'var(--jp-accent-bright)' : 'var(--jp-text-secondary)' }}
            >
              <Shuffle className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              title="Previous (P)"
              className="jp-theme-transition flex h-12 w-12 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: 'var(--jp-text-primary)' }}
            >
              <SkipBack className="h-6 w-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title="Play / Pause (Space)"
              className="jp-theme-transition flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 transition-transform hover:scale-105 active:scale-95"
              style={{
                backgroundColor: 'var(--jp-accent-muted)',
                borderColor: 'var(--jp-accent)',
                color: '#ffffff',
                boxShadow: '0 0 26px var(--jp-accent-glow)',
              }}
            >
              {isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              title="Next (N)"
              className="jp-theme-transition flex h-12 w-12 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: 'var(--jp-text-primary)' }}
            >
              <SkipForward className="h-6 w-6 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeat}`}
              title={`Repeat: ${repeat}`}
              className="jp-theme-transition flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: repeat !== 'off' ? 'var(--jp-accent-bright)' : 'var(--jp-text-secondary)' }}
            >
              {repeat === 'one' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
            </button>
          </div>

          {/* 4 Secondary Control Tiles matching screenshot */}
          <div className="grid grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={onToggleShuffle}
              className="jp-theme-transition flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors"
              style={
                shuffle
                  ? {
                      backgroundColor: 'var(--jp-accent-muted)',
                      borderColor: 'var(--jp-border-strong)',
                      color: 'var(--jp-text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--jp-surface)',
                      borderColor: 'var(--jp-border)',
                      color: 'var(--jp-text-secondary)',
                    }
              }
            >
              <Shuffle className="h-4 w-4" style={shuffle ? { color: 'var(--jp-accent-bright)' } : undefined} />
              <span className="whitespace-nowrap">Shuffle</span>
            </button>

            <button
              type="button"
              onClick={onOpenEqualizer}
              className="jp-theme-transition flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors"
              style={
                equalizerEnabled
                  ? {
                      backgroundColor: 'var(--jp-accent-muted)',
                      borderColor: 'var(--jp-border-strong)',
                      color: 'var(--jp-text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--jp-surface)',
                      borderColor: 'var(--jp-border)',
                      color: 'var(--jp-text-secondary)',
                    }
              }
            >
              <Sliders className="h-4 w-4" style={equalizerEnabled ? { color: 'var(--jp-accent-bright)' } : undefined} />
              <span className="whitespace-nowrap">Equalizer</span>
            </button>

            <button
              type="button"
              onClick={onOpenSleepTimer}
              className="jp-theme-transition flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors"
              style={
                sleepTimerRemaining !== null
                  ? {
                      backgroundColor: 'var(--jp-accent-muted)',
                      borderColor: 'var(--jp-border-strong)',
                      color: 'var(--jp-text-primary)',
                    }
                  : {
                      backgroundColor: 'var(--jp-surface)',
                      borderColor: 'var(--jp-border)',
                      color: 'var(--jp-text-secondary)',
                    }
              }
            >
              <Timer
                className="h-4 w-4"
                style={sleepTimerRemaining !== null ? { color: 'var(--jp-accent-bright)' } : undefined}
              />
              <span className="whitespace-nowrap tabular-nums">
                {sleepTimerRemaining !== null ? formatSleepRemaining(sleepTimerRemaining) : 'Sleep Timer'}
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSpeedMenu((prev) => !prev)}
                className="jp-theme-transition flex w-full flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition-colors"
                style={
                  playbackSpeed !== 1
                    ? {
                        backgroundColor: 'var(--jp-accent-muted)',
                        borderColor: 'var(--jp-border-strong)',
                        color: 'var(--jp-text-primary)',
                      }
                    : {
                        backgroundColor: 'var(--jp-surface)',
                        borderColor: 'var(--jp-border)',
                        color: 'var(--jp-text-secondary)',
                      }
                }
              >
                <span className="flex items-center gap-1 font-mono-tabular text-[13px] font-semibold">
                  <Gauge className="h-3.5 w-3.5" />
                  {playbackSpeed.toFixed(playbackSpeed % 1 === 0 ? 1 : 2)}x
                </span>
                <span className="whitespace-nowrap">Speed</span>
              </button>

              {showSpeedMenu && (
                <div
                  className="jp-theme-transition absolute bottom-full right-0 z-30 mb-2 w-32 rounded-xl border p-1.5 backdrop-blur-xl"
                  style={{
                    backgroundColor: 'var(--jp-card-bg)',
                    borderColor: 'var(--jp-border)',
                  }}
                >
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        onSpeedChange(spd);
                        setShowSpeedMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs transition-colors hover:bg-white/10"
                      style={
                        Math.abs(playbackSpeed - spd) < 0.01
                          ? { color: 'var(--jp-accent-bright)', backgroundColor: 'var(--jp-accent-muted)' }
                          : { color: 'var(--jp-text-secondary)' }
                      }
                    >
                      <span>{spd.toFixed(spd % 1 === 0 ? 1 : 2)}x</span>
                      {spd === 1 && <span className="text-[10px] opacity-70">Normal</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Volume Control Bar */}
          <div
            className="jp-theme-transition flex items-center gap-3 rounded-xl border px-4 py-2.5"
            style={{
              backgroundColor: 'var(--jp-surface)',
              borderColor: 'var(--jp-border)',
            }}
          >
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-[var(--jp-text-secondary)] transition-colors hover:text-[var(--jp-text-primary)]"
            >
              <VolumeIcon className="h-4 w-4" />
            </button>

            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="jp-slider flex-1"
              style={{
                background: `linear-gradient(to right, var(--jp-accent) ${displayVolume}%, var(--jp-track-bg) ${displayVolume}%)`,
                borderRadius: 9999,
                height: 4,
              }}
            />

            <span className="font-mono-tabular w-10 text-right text-xs font-medium text-[var(--jp-text-secondary)]">
              {displayVolume}%
            </span>
          </div>

          {/* Up Next Section */}
          <UpNextQueue
            tracks={showQueueDrawer ? queue : upcomingTracks}
            currentTrackId={track.id}
            onPlayTrack={onPlayTrack}
            onReorder={(from, to) => {
              if (showQueueDrawer) {
                onReorderQueue(from, to);
              } else {
                const fromTrack = upcomingTracks[from];
                const toTrack = upcomingTracks[to];
                const realFrom = queue.findIndex((t) => t.id === fromTrack?.id);
                const realTo = queue.findIndex((t) => t.id === toTrack?.id);
                if (realFrom >= 0 && realTo >= 0) {
                  onReorderQueue(realFrom, realTo);
                }
              }
            }}
            onRemove={onRemoveFromQueue}
            onOpenFullQueue={() => setShowQueueDrawer((prev) => !prev)}
            maxItems={showQueueDrawer ? undefined : 3}
          />

          {showQueueDrawer && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowQueueDrawer(false)}
                className="flex items-center gap-1.5 text-xs text-[var(--jp-text-muted)] hover:text-[var(--jp-text-primary)]"
              >
                <ListMusic className="h-3.5 w-3.5" />
                Collapse full queue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
