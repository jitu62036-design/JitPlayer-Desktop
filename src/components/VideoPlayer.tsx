import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Subtitles,
  ArrowLeft,
  Settings2,
  Upload,
} from 'lucide-react';
import type {
  AspectRatioMode,
  MediaTrack,
  SubtitleSettings,
  SubtitleTrack,
} from '../types/media';
import { formatDuration, parseSubtitleFile } from '../utils/metadataParser';
import { getElectronApi } from '../utils/electronBridge';

interface VideoPlayerProps {
  track: MediaTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: number;
  hardwareAcceleration: boolean;
  subtitleSettings: SubtitleSettings;
  mpvAvailable: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onSpeedChange: (speed: number) => void;
  onSubDelayChange: (delay: number) => void;
  onTimeSyncFromVideo: (time: number, duration: number, playing: boolean) => void;
  onBack: () => void;
  onOpenLocalFile: () => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const ASPECT_OPTIONS: Array<{ id: AspectRatioMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: '16:9', label: '16:9' },
  { id: '4:3', label: '4:3' },
  { id: '21:9', label: '21:9' },
  { id: 'contain', label: 'Fit' },
  { id: 'fill', label: 'Fill' },
];

export function VideoPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playbackSpeed,
  hardwareAcceleration,
  subtitleSettings,
  mpvAvailable,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onSpeedChange,
  onSubDelayChange,
  onTimeSyncFromVideo,
  onBack,
  onOpenLocalFile,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('auto');
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>(() =>
    track.isSample
      ? [
          {
            id: 'sample-sub-en',
            label: 'English (Sample)',
            language: 'en',
            source: 'embedded',
            cues: [
              { id: 's1', start: 0.5, end: 5.5, text: 'Welcome to JitPlayer Desktop Video Engine.' },
              { id: 's2', start: 6.0, end: 12.0, text: 'Open any local MP4, MKV, MOV, or WebM file for full playback.' },
              { id: 's3', start: 12.5, end: 19.0, text: 'Subtitle sync, speed (0.25x–4x), and aspect ratios work in real time.' },
              { id: 's4', start: 19.5, end: 27.0, text: 'Double-click anywhere on the video to toggle full-screen mode.' },
            ],
          },
        ]
      : []
  );
  const [activeSubId, setActiveSubId] = useState<string | null>(
    track.isSample ? 'sample-sub-en' : null
  );
  const [selectedAudioTrack, setSelectedAudioTrack] = useState<string>('default');

  const isNativeSample = Boolean(track.isSample);
  const effectiveDuration = Math.max(duration || track.duration || 0, 0);
  const progressPct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  // Keep HTML5 <video> element in sync for real local video files
  useEffect(() => {
    if (isNativeSample || !videoRef.current) return;
    const v = videoRef.current;
    v.playbackRate = playbackSpeed;
    v.volume = isMuted ? 0 : volume;
    if (isPlaying) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [isNativeSample, isPlaying, playbackSpeed, volume, isMuted, track.url]);

  // Animated Canvas film preview for built-in sample reels (driven by actual audio clock)
  useEffect(() => {
    if (!isNativeSample) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 1280;
    const h = 720;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const t = currentTime;
    const style = track.sampleStyle || 'sunset';

    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (style === 'ocean') {
      bg.addColorStop(0, '#020b18');
      bg.addColorStop(0.55, '#0b4f78');
      bg.addColorStop(1, '#02070f');
    } else if (style === 'forest') {
      bg.addColorStop(0, '#03120b');
      bg.addColorStop(0.55, '#115e3f');
      bg.addColorStop(1, '#020806');
    } else {
      bg.addColorStop(0, '#140603');
      bg.addColorStop(0.55, '#8c330d');
      bg.addColorStop(1, '#0d0402');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Moving cinematic light bloom synced to time
    const sunX = w * (0.35 + Math.sin(t * 0.18) * 0.25);
    const sunY = h * (0.34 + Math.cos(t * 0.12) * 0.08);
    const glow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 460);
    glow.addColorStop(0, style === 'ocean' ? 'rgba(186,230,253,0.92)' : style === 'forest' ? 'rgba(167,243,208,0.85)' : 'rgba(254,240,138,0.92)');
    glow.addColorStop(0.35, style === 'ocean' ? 'rgba(14,165,233,0.45)' : style === 'forest' ? 'rgba(16,185,129,0.45)' : 'rgba(251,146,60,0.48)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Parallax mountain/wave silhouettes
    for (let layer = 0; layer < 4; layer++) {
      const baseY = h * (0.56 + layer * 0.1);
      const drift = t * (16 + layer * 14);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) {
        const y =
          baseY +
          Math.sin((x + drift) * (0.006 + layer * 0.0015)) * (38 - layer * 5) +
          Math.cos((x - drift * 0.6) * 0.014) * (16 - layer * 2);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = `rgba(5, 7, 10, ${0.3 + layer * 0.2})`;
      ctx.fill();
    }

    // Subtle film vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, 260, w / 2, h / 2, 760);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }, [isNativeSample, currentTime, track.sampleStyle]);

  // Auto-hide controls after inactivity while playing
  const scheduleHide = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying && !showSettingsMenu && !showSubMenu) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2800);
    }
  }, [isPlaying, showSettingsMenu, showSubMenu]);

  useEffect(() => {
    scheduleHide();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, showSettingsMenu, showSubMenu, scheduleHide]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const electron = getElectronApi();
    if (electron) {
      const next = await electron.window.toggleFullscreen();
      setIsFullscreen(next);
      return;
    }
    if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handlePiP = async () => {
    if (videoRef.current && document.pictureInPictureEnabled && !isNativeSample) {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else {
          await videoRef.current.requestPictureInPicture();
        }
      } catch {
        // ignore if unsupported by browser frame
      }
    }
  };

  const handleLoadExternalSubtitle = async () => {
    const electron = getElectronApi();
    if (electron) {
      const result = await electron.dialog.openSubtitle();
      if (result) {
        const cues = parseSubtitleFile(result.content);
        const newTrack: SubtitleTrack = {
          id: `ext-${Date.now()}`,
          label: result.fileName,
          language: 'ext',
          source: 'external',
          cues,
        };
        setSubtitles((prev) => [...prev, newTrack]);
        setActiveSubId(newTrack.id);
      }
      return;
    }
    subInputRef.current?.click();
  };

  const handleSubtitleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cues = parseSubtitleFile(text);
    const newTrack: SubtitleTrack = {
      id: `ext-${Date.now()}`,
      label: file.name,
      language: 'ext',
      source: 'external',
      cues,
    };
    setSubtitles((prev) => [...prev, newTrack]);
    setActiveSubId(newTrack.id);
    e.target.value = '';
  };

  const activeSubTrack = subtitles.find((s) => s.id === activeSubId) || null;
  const shiftedTime = currentTime - subtitleSettings.delaySeconds;
  const activeCue = activeSubTrack?.cues.find((c) => shiftedTime >= c.start && shiftedTime <= c.end) || null;

  const aspectClass =
    aspectRatio === '16:9'
      ? 'aspect-video h-auto max-h-full w-full'
      : aspectRatio === '4:3'
        ? 'aspect-[4/3] h-full max-w-full'
        : aspectRatio === '21:9'
          ? 'aspect-[21/9] h-auto max-h-full w-full'
          : aspectRatio === 'fill'
            ? 'h-full w-full object-cover'
            : 'h-full w-full object-contain';

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleHide}
      onDoubleClick={toggleFullscreen}
      className="relative flex h-full w-full flex-col overflow-hidden bg-black select-none"
    >
      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt"
        onChange={handleSubtitleFileInput}
        className="hidden"
      />

      {/* Video surface */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        {isNativeSample ? (
          <canvas
            ref={canvasRef}
            className={`${aspectClass} max-h-full max-w-full object-contain`}
          />
        ) : (
          <video
            ref={videoRef}
            src={track.url}
            className={`${aspectClass} max-h-full max-w-full`}
            playsInline
            onClick={onTogglePlay}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              onTimeSyncFromVideo(v.currentTime, v.duration || track.duration || 0, !v.paused);
            }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (track.resumePosition && track.resumePosition > 3 && track.resumePosition < v.duration - 4) {
                v.currentTime = track.resumePosition;
              }
              onTimeSyncFromVideo(v.currentTime, v.duration || track.duration || 0, !v.paused);
            }}
            onEnded={onNext}
          />
        )}

        {/* Active subtitle overlay */}
        {activeCue && (
          <div className="pointer-events-none absolute bottom-24 left-1/2 z-20 max-w-[80%] -translate-x-1/2 text-center">
            <span
              className="inline-block whitespace-pre-line rounded-lg px-3.5 py-1.5 font-medium leading-snug"
              style={{
                fontSize: `${subtitleSettings.fontSize}px`,
                color: subtitleSettings.color,
                backgroundColor: `rgba(0, 0, 0, ${subtitleSettings.backgroundOpacity})`,
              }}
            >
              {activeCue.text}
            </span>
          </div>
        )}

        {/* Top overlay bar (auto-hides) */}
        <div
          className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent px-5 py-4 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20"
              aria-label="Back to library"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-semibold text-white">{track.title}</h2>
              <p className="truncate text-xs text-white/65">
                {track.resolution || 'HD'}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {track.codec || 'Media'}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {mpvAvailable && hardwareAcceleration
                  ? 'libmpv HW Accel'
                  : isNativeSample
                    ? 'Sample Reel Preview'
                    : 'HTML5 Video Engine'}
              </p>
            </div>
          </div>

          {isNativeSample && (
            <button
              type="button"
              onClick={onOpenLocalFile}
              className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Open local video
            </button>
          )}
        </div>

        {/* Center play icon overlay on click when paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            aria-label="Play video"
            className="jp-theme-transition absolute z-10 flex h-20 w-20 items-center justify-center rounded-full border-2 bg-black/45 text-white backdrop-blur-md transition-transform hover:scale-105"
            style={{
              borderColor: 'var(--jp-accent)',
              boxShadow: '0 0 36px var(--jp-accent-glow)',
            }}
          >
            <Play className="h-8 w-8 translate-x-0.5 fill-white" />
          </button>
        )}

        {/* Bottom controls overlay (auto-hides) */}
        <div
          className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-5 pb-4 pt-12 transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Seekbar */}
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono-tabular w-12 text-right text-xs text-white/80">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={effectiveDuration || 1}
              step={0.1}
              value={Math.min(currentTime, effectiveDuration || 1)}
              onChange={(e) => {
                const target = Number(e.target.value);
                if (!isNativeSample && videoRef.current) {
                  videoRef.current.currentTime = target;
                }
                onSeek(target);
              }}
              aria-label="Video seekbar"
              className="jp-slider flex-1"
              style={{
                background: `linear-gradient(to right, var(--jp-accent) ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                borderRadius: 9999,
                height: 4,
              }}
            />
            <span className="font-mono-tabular w-12 text-xs text-white/80">
              {formatDuration(effectiveDuration)}
            </span>
          </div>

          {/* Control row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous video"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => onSeek(Math.max(0, currentTime - 10))}
                aria-label="Rewind 10 seconds"
                title="Rewind 10s"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="jp-theme-transition flex h-11 w-11 items-center justify-center rounded-full border text-white"
                style={{
                  backgroundColor: 'var(--jp-accent-muted)',
                  borderColor: 'var(--jp-accent)',
                }}
              >
                {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 translate-x-0.5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => onSeek(Math.min(effectiveDuration, currentTime + 10))}
                aria-label="Forward 10 seconds"
                title="Forward 10s"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next video"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>

              <div className="ml-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="text-white/85 hover:text-white"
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
                  aria-label="Video volume"
                  className="jp-slider w-20"
                  style={{
                    background: `linear-gradient(to right, var(--jp-accent) ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.22) ${(isMuted ? 0 : volume) * 100}%)`,
                    borderRadius: 9999,
                    height: 3,
                  }}
                />
                <span className="font-mono-tabular text-[11px] text-white/70 w-8">
                  {isMuted ? 0 : Math.round(volume * 100)}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 relative">
              {/* Subtitles popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowSubMenu((v) => !v);
                    setShowSettingsMenu(false);
                  }}
                  aria-label="Subtitles"
                  className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors hover:bg-white/10"
                  style={{ color: activeSubId ? 'var(--jp-accent-bright)' : 'rgba(255,255,255,0.85)' }}
                >
                  <Subtitles className="h-4 w-4" />
                  <span className="hidden sm:inline">Subtitles</span>
                </button>

                {showSubMenu && (
                  <div className="absolute bottom-full right-0 mb-2 w-64 rounded-xl border border-white/15 bg-zinc-950/95 p-3 text-xs text-white backdrop-blur-xl">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-semibold">Subtitles</span>
                      <button
                        type="button"
                        onClick={handleLoadExternalSubtitle}
                        className="underline decoration-white/30 hover:text-white"
                      >
                        Load .srt / .vtt
                      </button>
                    </div>
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setActiveSubId(null)}
                        className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-white/10 ${
                          activeSubId === null ? 'bg-white/10 text-white' : 'text-white/70'
                        }`}
                      >
                        Off
                      </button>
                      {subtitles.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setActiveSubId(sub.id)}
                          className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-white/10 ${
                            activeSubId === sub.id ? 'bg-white/10 text-white' : 'text-white/70'
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                          <span className="text-[10px] opacity-60">{sub.source}</span>
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 border-t border-white/10 pt-2.5">
                      <div className="mb-1 flex items-center justify-between text-white/70">
                        <span>Sync delay</span>
                        <span className="font-mono-tabular">{subtitleSettings.delaySeconds.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min={-5}
                        max={5}
                        step={0.1}
                        value={subtitleSettings.delaySeconds}
                        onChange={(e) => onSubDelayChange(Number(e.target.value))}
                        className="jp-slider w-full"
                        style={{ background: 'rgba(255,255,255,0.2)', height: 3, borderRadius: 9999 }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Playback settings (Speed, Aspect ratio, Audio track) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsMenu((v) => !v);
                    setShowSubMenu(false);
                  }}
                  aria-label="Video playback settings"
                  className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-white/85 hover:bg-white/10"
                >
                  <Settings2 className="h-4 w-4" />
                  <span className="font-mono-tabular">{playbackSpeed}x</span>
                </button>

                {showSettingsMenu && (
                  <div className="absolute bottom-full right-0 mb-2 w-64 space-y-3 rounded-xl border border-white/15 bg-zinc-950/95 p-3 text-xs text-white backdrop-blur-xl">
                    <div>
                      <div className="mb-1.5 font-semibold text-white/85">Playback Speed</div>
                      <div className="grid grid-cols-5 gap-1">
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => onSpeedChange(spd)}
                            className="rounded-md py-1 font-mono-tabular text-[11px] transition-colors hover:bg-white/15"
                            style={
                              Math.abs(playbackSpeed - spd) < 0.01
                                ? { backgroundColor: 'var(--jp-accent)', color: 'var(--jp-accent-contrast)' }
                                : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff' }
                            }
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 font-semibold text-white/85">Aspect Ratio</div>
                      <div className="grid grid-cols-3 gap-1">
                        {ASPECT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAspectRatio(opt.id)}
                            className="rounded-md py-1 text-[11px] transition-colors hover:bg-white/15"
                            style={
                              aspectRatio === opt.id
                                ? { backgroundColor: 'var(--jp-accent)', color: 'var(--jp-accent-contrast)' }
                                : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#fff' }
                            }
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 font-semibold text-white/85">Audio Track</div>
                      <select
                        value={selectedAudioTrack}
                        onChange={(e) => setSelectedAudioTrack(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2 py-1.5 text-xs text-white"
                      >
                        <option value="default">Track 1 — Default Stereo</option>
                      </select>
                      <p className="mt-1 text-[10px] text-white/50">
                        Multi-track selection activates automatically when libmpv opens an MKV/MP4 with multiple streams.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {!isNativeSample && (
                <button
                  type="button"
                  onClick={handlePiP}
                  aria-label="Picture in Picture"
                  title="Picture-in-Picture"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title="Full-screen (F or double-click)"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/85 hover:bg-white/10"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
