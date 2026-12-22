export type NavSection =
  | 'home'
  | 'videos'
  | 'music'
  | 'folders'
  | 'playlists'
  | 'favorites'
  | 'recent'
  | 'settings';

export type ThemeMode = 'amoled' | 'dark' | 'light' | 'system';

export type RepeatMode = 'off' | 'all' | 'one';

export type AspectRatioMode = 'auto' | '16:9' | '4:3' | '21:9' | 'fill' | 'contain';

export type MediaType = 'audio' | 'video';

export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  fileName: string;
  filePath: string;
  folder: string;
  folderName: string;
  url: string;
  artworkUrl: string | null;
  artworkAspect: 'square' | 'landscape' | 'portrait';
  duration: number;
  sizeBytes: number;
  type: MediaType;
  resolution?: string;
  codec?: string;
  addedAt: number;
  lastPlayedAt?: number;
  resumePosition?: number;
  isSample?: boolean;
  sampleStyle?: 'sunset' | 'ocean' | 'forest' | 'crimson' | 'amber' | 'violet';
  sampleBpm?: number;
  sampleKey?: number[];
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  cues: SubtitleCue[];
  source: 'embedded' | 'external';
}

export interface AudioTrackOption {
  id: string | number;
  label: string;
  language: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
}

export interface ExtractedPalette {
  key: string;
  dominant: string;
  dominantDeep: string;
  accent: string;
  accentBright: string;
  accentMuted: string;
  accentGlow: string;
  accentContrast: string;
  surface: string;
  surfaceHover: string;
  border: string;
  borderStrong: string;
  isFallback: boolean;
}

export interface EqualizerSettings {
  enabled: boolean;
  preset: string;
  bands: number[]; // 10 bands in dB (-12 to +12)
}

export interface SubtitleSettings {
  fontSize: number; // px
  color: string;
  backgroundOpacity: number; // 0 to 1
  delaySeconds: number;
}

export interface AppSettings {
  theme: ThemeMode;
  dynamicColors: boolean;
  colorTransitionMs: number;
  colorIntensity: number; // 0.3 to 1.0
  hardwareAcceleration: boolean;
  resumePlayback: boolean;
  autoplayNext: boolean;
  autoCheckUpdates: boolean;
  githubRepo: string; // e.g. owner/repo (never hardcoded to Android repo)
  mediaFolders: string[];
  equalizer: EqualizerSettings;
  subtitles: SubtitleSettings;
}

export interface UpdateCheckResult {
  status: 'ok' | 'up-to-date' | 'update-available' | 'no-release' | 'unconfigured' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  releaseNotes?: string;
  publishedAt?: string | null;
  htmlUrl?: string | null;
  downloadUrl?: string | null;
  repository?: string;
  errorMessage?: string;
}

export interface ElectronFileDescriptor {
  path: string;
  fileUrl: string;
  name: string;
  fileName: string;
  folder: string;
  folderName: string;
  ext: string;
  type: MediaType;
  sizeBytes: number;
  modifiedAt: number;
}

export interface RuntimeInfo {
  isElectron: boolean;
  platform: string;
  arch: string;
  version: string;
  appId: string;
  mpvAvailable: boolean;
  engineLabel: string;
  userDataPath?: string;
}

export interface JitPlayerElectronAPI {
  isElectron: true;
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    close: () => Promise<void>;
    toggleFullscreen: () => Promise<boolean>;
    getState: () => Promise<{ maximized: boolean; fullscreen: boolean }>;
    onMaximizedChange: (cb: (maximized: boolean) => void) => () => void;
    onFullscreenChange: (cb: (fullscreen: boolean) => void) => () => void;
  };
  app: {
    getInfo: () => Promise<{
      name: string;
      version: string;
      appId: string;
      platform: string;
      arch: string;
      electronVersion: string;
      userDataPath: string;
      mpv: { available: boolean; engine: string; binaryPath: string | null; connected: boolean };
    }>;
    openExternal: (url: string) => Promise<boolean>;
  };
  taskbar: {
    setPlaying: (isPlaying: boolean) => Promise<void>;
  };
  dialog: {
    openFiles: () => Promise<ElectronFileDescriptor[]>;
    openFolder: () => Promise<{ folderPath: string; files: ElectronFileDescriptor[] } | null>;
    openSubtitle: () => Promise<{ path: string; fileName: string; content: string } | null>;
  };
  library: {
    scanFolder: (folderPath: string) => Promise<ElectronFileDescriptor[]>;
    onOpenFiles: (cb: (files: ElectronFileDescriptor[]) => void) => () => void;
  };
  media: {
    onControl: (cb: (action: string) => void) => () => void;
  };
  store: {
    get: (key?: string) => Promise<unknown>;
    set: (key: string, value: unknown) => Promise<boolean>;
  };
  updater: {
    check: (repoSlug: string) => Promise<{
      status: string;
      currentVersion: string;
      latestVersion?: string;
      releaseName?: string;
      releaseNotes?: string;
      publishedAt?: string | null;
      htmlUrl?: string | null;
      downloadUrl?: string | null;
      repository?: string;
    }>;
  };
  mpv: {
    getInfo: () => Promise<{ available: boolean; engine: string; binaryPath: string | null; connected: boolean }>;
    load: (filePath: string, options?: Record<string, unknown>) => Promise<boolean>;
    togglePause: () => Promise<unknown>;
    setPaused: (paused: boolean) => Promise<unknown>;
    seek: (seconds: number, mode?: string) => Promise<unknown>;
    setVolume: (volume: number) => Promise<unknown>;
    setSpeed: (speed: number) => Promise<unknown>;
    setAudioTrack: (id: string | number | null) => Promise<unknown>;
    setSubtitleTrack: (id: string | number | null) => Promise<unknown>;
    addSubtitle: (filePath: string) => Promise<unknown>;
    setSubDelay: (delay: number) => Promise<unknown>;
    setAspect: (ratio: string) => Promise<unknown>;
    setHwdec: (enabled: boolean) => Promise<unknown>;
    stop: () => Promise<unknown>;
    onProperty: (cb: (payload: { name: string; data: unknown }) => void) => () => void;
    onEvent: (cb: (payload: Record<string, unknown>) => void) => () => void;
  };
}

declare global {
  interface Window {
    jitplayer?: JitPlayerElectronAPI;
  }
}
