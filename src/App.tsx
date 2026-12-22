import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import type {
  AppSettings,
  ElectronFileDescriptor,
  ExtractedPalette,
  MediaTrack,
  NavSection,
  Playlist,
  RepeatMode,
  RuntimeInfo,
  UpdateCheckResult,
} from './types/media';
import { getSampleLibrary } from './utils/sampleLibrary';
import {
  NEUTRAL_FALLBACK_PALETTE,
  applyPaletteToDocument,
  extractPaletteFromArtwork,
} from './utils/colorExtractor';
import {
  generateVideoThumbnailFromUrl,
  getAudioDurationFromUrl,
  parseAudioMetadata,
} from './utils/metadataParser';
import { EQ_PRESETS, audioEqualizer } from './utils/audioEngine';
import {
  APP_ID,
  APP_VERSION,
  getElectronApi,
  getRuntimeInfo,
  loadStoredValue,
  saveStoredValue,
} from './utils/electronBridge';
import { checkForUpdates, getBuildTimeRepo } from './utils/updateChecker';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { MusicPlayer } from './components/MusicPlayer';
import { VideoPlayer } from './components/VideoPlayer';
import { MiniPlayer } from './components/MiniPlayer';
import { MediaLibraryViews } from './components/MediaLibraryViews';
import { EqualizerModal } from './components/EqualizerModal';
import { SleepTimerModal } from './components/SleepTimerModal';
import { UpdateModal } from './components/UpdateModal';
import { SettingsView } from './components/SettingsView';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'amoled',
  dynamicColors: true,
  colorTransitionMs: 400,
  colorIntensity: 0.85,
  hardwareAcceleration: true,
  resumePlayback: true,
  autoplayNext: true,
  autoCheckUpdates: true,
  githubRepo: getBuildTimeRepo(),
  mediaFolders: [],
  equalizer: {
    enabled: false,
    preset: 'Flat',
    bands: [...EQ_PRESETS.Flat],
  },
  subtitles: {
    fontSize: 20,
    color: '#ffffff',
    backgroundOpacity: 0.72,
    delaySeconds: 0,
  },
};

const AUDIO_EXT_RE = /\.(mp3|flac|wav|m4a|aac|ogg|opus|wma|alac)$/i;
const VIDEO_EXT_RE = /\.(mp4|mkv|avi|mov|webm|wmv|m4v|flv|ts|hevc)$/i;

export default function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [runtime, setRuntime] = useState<RuntimeInfo>({
    isElectron: false,
    platform: 'browser-preview',
    arch: 'web',
    version: APP_VERSION,
    appId: APP_ID,
    mpvAvailable: false,
    engineLabel: 'Browser Preview (HTML5 + Web Audio)',
  });

  const [tracks, setTracks] = useState<MediaTrack[]>(() => getSampleLibrary());
  const [queueIds, setQueueIds] = useState<string[]>(() =>
    getSampleLibrary()
      .filter((t) => t.type === 'audio')
      .map((t) => t.id)
  );
  const [currentTrackId, setCurrentTrackId] = useState<string>(() => {
    const first = getSampleLibrary().find((t) => t.type === 'audio');
    return first ? first.id : '';
  });
  const [playingFrom, setPlayingFrom] = useState<string>('Music Library');
  const [activeSection, setActiveSection] = useState<NavSection>('music');
  const [nowPlayingOpen, setNowPlayingOpen] = useState<boolean>(true);
  const [sectionHistory, setSectionHistory] = useState<NavSection[]>([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.72);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(['sample-audio-1', 'sample-audio-2']);
  const [recentIds, setRecentIds] = useState<string[]>(['sample-audio-1']);
  const [playlists, setPlaylists] = useState<Playlist[]>([
    {
      id: 'pl-evening',
      name: 'Evening Mix',
      description: 'Ambient & mellow selections',
      trackIds: ['sample-audio-1', 'sample-audio-2', 'sample-audio-4'],
      createdAt: Date.now() - 86400000,
    },
  ]);
  const [resumeMap, setResumeMap] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [palette, setPalette] = useState<ExtractedPalette>(NEUTRAL_FALLBACK_PALETTE);

  const [showEqualizer, setShowEqualizer] = useState(false);
  const [showSleepTimer, setShowSleepTimer] = useState(false);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [updateState, setUpdateState] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || null,
    [tracks, currentTrackId]
  );

  const queueTracks = useMemo(
    () =>
      queueIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is MediaTrack => Boolean(t)),
    [queueIds, tracks]
  );

  const videoFolderCount = useMemo(() => {
    const folders = new Set(tracks.filter((t) => t.type === 'video').map((t) => t.folder));
    return folders.size;
  }, [tracks]);

  // Load persisted state & runtime info on mount
  useEffect(() => {
    getRuntimeInfo().then(setRuntime);

    (async () => {
      const [savedFavs, savedRecents, savedPlaylists, savedSettings, savedVol, savedResume] =
        await Promise.all([
          loadStoredValue<string[]>('favorites', ['sample-audio-1', 'sample-audio-2']),
          loadStoredValue<string[]>('recent', ['sample-audio-1']),
          loadStoredValue<Playlist[]>('playlists', [
            {
              id: 'pl-evening',
              name: 'Evening Mix',
              description: 'Ambient & mellow selections',
              trackIds: ['sample-audio-1', 'sample-audio-2', 'sample-audio-4'],
              createdAt: Date.now() - 86400000,
            },
          ]),
          loadStoredValue<Partial<AppSettings>>('settings', {}),
          loadStoredValue<number>('volume', 0.72),
          loadStoredValue<Record<string, number>>('resumePositions', {}),
        ]);

      setFavoriteIds(savedFavs);
      setRecentIds(savedRecents);
      setPlaylists(savedPlaylists);
      setVolume(Math.max(0, Math.min(1, savedVol)));
      setResumeMap(savedResume);

      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...savedSettings,
        githubRepo: savedSettings.githubRepo || getBuildTimeRepo(),
        equalizer: {
          ...DEFAULT_SETTINGS.equalizer,
          ...(savedSettings.equalizer || {}),
        },
        subtitles: {
          ...DEFAULT_SETTINGS.subtitles,
          ...(savedSettings.subtitles || {}),
        },
      };
      setSettings(mergedSettings);

      // Silent auto-check on launch only if Windows repository is configured
      if (mergedSettings.autoCheckUpdates && mergedSettings.githubRepo) {
        const res = await checkForUpdates(mergedSettings.githubRepo);
        setUpdateState(res);
        if (res.status === 'update-available') {
          setShowUpdateModal(true);
        }
      }
    })();
  }, []);

  // Persist changes locally
  useEffect(() => {
    saveStoredValue('favorites', favoriteIds);
  }, [favoriteIds]);
  useEffect(() => {
    saveStoredValue('recent', recentIds);
  }, [recentIds]);
  useEffect(() => {
    saveStoredValue('playlists', playlists);
  }, [playlists]);
  useEffect(() => {
    saveStoredValue('settings', settings);
  }, [settings]);
  useEffect(() => {
    saveStoredValue('volume', volume);
  }, [volume]);
  useEffect(() => {
    saveStoredValue('resumePositions', resumeMap);
  }, [resumeMap]);

  // Apply theme mode (AMOLED / Dark / Light / System)
  useEffect(() => {
    const applyTheme = () => {
      let effective = settings.theme;
      if (effective === 'system') {
        effective = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'amoled';
      }
      const root = document.documentElement;
      root.setAttribute('data-theme', effective);
      if (effective === 'light') {
        root.classList.remove('dark');
      } else {
        root.classList.add('dark');
      }
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  // Real dynamic artwork color extraction whenever the active track changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const nextPalette = await extractPaletteFromArtwork(currentTrack?.artworkUrl || null);
      if (!cancelled) {
        setPalette(nextPalette);
        applyPaletteToDocument(
          nextPalette,
          settings.dynamicColors,
          settings.colorIntensity,
          settings.colorTransitionMs
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.artworkUrl, settings.dynamicColors, settings.colorIntensity, settings.colorTransitionMs]);

  // Re-apply palette settings immediately when toggled
  useEffect(() => {
    applyPaletteToDocument(
      palette,
      settings.dynamicColors,
      settings.colorIntensity,
      settings.colorTransitionMs
    );
  }, [palette, settings.dynamicColors, settings.colorIntensity, settings.colorTransitionMs]);

  // Sync audio element properties & Web Audio equalizer
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
    audio.playbackRate = playbackSpeed;
    audioEqualizer.update(settings.equalizer.enabled, settings.equalizer.bands);
  }, [volume, isMuted, playbackSpeed, settings.equalizer]);

  // Determine whether the hidden <audio> tag handles audio (music OR sample video reel soundtrack)
  const audioHandlesPlayback = Boolean(
    currentTrack && (currentTrack.type === 'audio' || currentTrack.isSample)
  );

  // Sync play/pause & src on <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (!audioHandlesPlayback) {
      audio.pause();
      return;
    }

    if (audio.src !== currentTrack.url) {
      audio.src = currentTrack.url;
      audio.load();
      audio.playbackRate = playbackSpeed;
      audio.volume = isMuted ? 0 : volume;
      const resumeAt = settings.resumePlayback ? resumeMap[currentTrack.id] : 0;
      if (resumeAt && resumeAt > 2 && resumeAt < (currentTrack.duration || 9999) - 2) {
        audio.currentTime = resumeAt;
      }
    }

    if (isPlaying) {
      audioEqualizer.ensureConnected(audio);
      audioEqualizer.resume();
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentTrack?.id, currentTrack?.url, audioHandlesPlayback, isPlaying]);

  // Update Windows taskbar thumbnail playback button state
  useEffect(() => {
    const electron = getElectronApi();
    electron?.taskbar.setPlaying(isPlaying);
  }, [isPlaying]);

  // Sleep timer countdown with gentle fade-out
  useEffect(() => {
    if (sleepTimerRemaining === null) {
      audioEqualizer.setFadeMultiplier(1);
      return;
    }
    if (sleepTimerRemaining <= 0) {
      setIsPlaying(false);
      setSleepTimerRemaining(null);
      audioEqualizer.setFadeMultiplier(1);
      showToast('Sleep timer finished — playback paused.');
      return;
    }
    if (sleepTimerRemaining <= 10) {
      audioEqualizer.setFadeMultiplier(sleepTimerRemaining / 10);
    }
    const timer = window.setTimeout(() => {
      setSleepTimerRemaining((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepTimerRemaining, showToast]);

  const recordRecent = useCallback((id: string) => {
    setRecentIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 30));
  }, []);

  const playTrackById = useCallback(
    (id: string, sourceLabel?: string, contextQueue?: MediaTrack[]) => {
      const target = tracks.find((t) => t.id === id);
      if (!target) return;
      if (contextQueue && contextQueue.length > 0) {
        setQueueIds(contextQueue.map((t) => t.id));
      } else if (!queueIds.includes(id)) {
        setQueueIds((prev) => [...prev, id]);
      }
      if (sourceLabel) setPlayingFrom(sourceLabel);
      setCurrentTrackId(id);
      setCurrentTime(settings.resumePlayback ? resumeMap[id] || 0 : 0);
      setDuration(target.duration || 0);
      setIsPlaying(true);
      setNowPlayingOpen(true);
      recordRecent(id);
    },
    [tracks, queueIds, settings.resumePlayback, resumeMap, recordRecent]
  );

  const handleNext = useCallback(() => {
    if (queueIds.length === 0) return;
    if (repeat === 'one' && currentTrackId) {
      if (audioRef.current) audioRef.current.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(true);
      return;
    }
    if (shuffle && queueIds.length > 1) {
      const candidates = queueIds.filter((id) => id !== currentTrackId);
      const nextId = candidates[Math.floor(Math.random() * candidates.length)];
      playTrackById(nextId);
      return;
    }
    const idx = queueIds.indexOf(currentTrackId);
    const nextIdx = idx + 1;
    if (nextIdx < queueIds.length) {
      playTrackById(queueIds[nextIdx]);
    } else if (repeat === 'all') {
      playTrackById(queueIds[0]);
    } else {
      setIsPlaying(false);
    }
  }, [queueIds, currentTrackId, repeat, shuffle, playTrackById]);

  const handlePrev = useCallback(() => {
    if (currentTime > 3) {
      if (audioRef.current) audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queueIds.length === 0) return;
    const idx = queueIds.indexOf(currentTrackId);
    const prevIdx = idx > 0 ? idx - 1 : queueIds.length - 1;
    playTrackById(queueIds[prevIdx]);
  }, [currentTime, queueIds, currentTrackId, playTrackById]);

  const handleSeek = useCallback((time: number) => {
    setCurrentTime(time);
    if (audioRef.current && audioHandlesPlayback) {
      audioRef.current.currentTime = time;
    }
    if (currentTrackId) {
      setResumeMap((prev) => ({ ...prev, [currentTrackId]: time }));
    }
  }, [audioHandlesPlayback, currentTrackId]);

  // Windows media keys (Electron IPC) + browser Media Session API
  useEffect(() => {
    const electron = getElectronApi();
    const unsubControl = electron?.media.onControl((action) => {
      if (action === 'toggle-play') setIsPlaying((p) => !p);
      else if (action === 'next') handleNext();
      else if (action === 'previous') handlePrev();
      else if (action === 'stop') setIsPlaying(false);
    });
    const unsubMax = electron?.window.onMaximizedChange((m) => setIsMaximized(m));
    return () => {
      unsubControl?.();
      unsubMax?.();
    };
  }, [handleNext, handlePrev]);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork: currentTrack.artworkUrl
        ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
        : [],
    });
    navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
    navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
    navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
  }, [currentTrack, handleNext, handlePrev]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(Math.min(duration || currentTrack?.duration || 0, currentTime + 5));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(Math.max(0, currentTime - 5));
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => Math.min(1, Number((v + 0.05).toFixed(2))));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'n') {
        handleNext();
      } else if (e.key.toLowerCase() === 'p') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSeek, handleNext, handlePrev, duration, currentTime, currentTrack?.duration]);

  // Import local files (browser File objects OR Electron descriptors)
  const importBrowserFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      const imported: MediaTrack[] = [];

      for (const file of files) {
        const isVideo = VIDEO_EXT_RE.test(file.name) || file.type.startsWith('video/');
        const isAudio = AUDIO_EXT_RE.test(file.name) || file.type.startsWith('audio/');
        if (!isVideo && !isAudio) continue;

        const objectUrl = URL.createObjectURL(file);
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        const folderParts = relPath.split('/').slice(0, -1);
        const folderName = folderParts[folderParts.length - 1] || 'Local Files';
        const folder = folderParts.length > 0 ? folderParts.join('/') : 'Local Files';
        const baseName = file.name.replace(/\.[^.]+$/, '');

        if (isVideo) {
          const thumb = await generateVideoThumbnailFromUrl(objectUrl);
          imported.push({
            id: `local-v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title: baseName,
            artist: 'Local Video',
            album: folderName,
            fileName: file.name,
            filePath: relPath,
            folder,
            folderName,
            url: objectUrl,
            artworkUrl: thumb.thumbnailUrl,
            artworkAspect: thumb.aspect,
            duration: thumb.duration,
            sizeBytes: file.size,
            type: 'video',
            resolution: thumb.resolution,
            codec: file.name.split('.').pop()?.toUpperCase(),
            addedAt: Date.now(),
          });
        } else {
          const [meta, audioDur] = await Promise.all([
            parseAudioMetadata(file),
            getAudioDurationFromUrl(objectUrl),
          ]);
          imported.push({
            id: `local-a-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title: meta.title || baseName,
            artist: meta.artist || 'Unknown Artist',
            album: meta.album || folderName,
            fileName: file.name,
            filePath: relPath,
            folder,
            folderName,
            url: objectUrl,
            artworkUrl: meta.artworkUrl || null,
            artworkAspect: meta.artworkAspect || 'square',
            duration: audioDur,
            sizeBytes: file.size,
            type: 'audio',
            codec: file.name.split('.').pop()?.toUpperCase(),
            addedAt: Date.now(),
          });
        }
      }

      if (imported.length > 0) {
        setTracks((prev) => [...imported, ...prev]);
        const newAudioIds = imported.filter((t) => t.type === 'audio').map((t) => t.id);
        if (newAudioIds.length > 0) {
          setQueueIds((prev) => [...newAudioIds, ...prev]);
        }
        const first = imported[0];
        setCurrentTrackId(first.id);
        setCurrentTime(0);
        setDuration(first.duration || 0);
        setIsPlaying(true);
        setNowPlayingOpen(true);
        setPlayingFrom(first.folderName);
        recordRecent(first.id);
        showToast(`Added ${imported.length} media ${imported.length === 1 ? 'file' : 'files'} to JitPlayer.`);
      }
    },
    [recordRecent, showToast]
  );

  const importElectronFiles = useCallback(
    async (descriptors: ElectronFileDescriptor[], folderPathToSave?: string) => {
      const imported: MediaTrack[] = [];
      for (const desc of descriptors) {
        let thumbUrl: string | null = null;
        let durationSec = 0;
        let resolution: string | undefined;
        let aspect: 'square' | 'landscape' | 'portrait' = desc.type === 'video' ? 'landscape' : 'square';

        if (desc.type === 'video') {
          const thumb = await generateVideoThumbnailFromUrl(desc.fileUrl);
          thumbUrl = thumb.thumbnailUrl;
          durationSec = thumb.duration;
          resolution = thumb.resolution;
          aspect = thumb.aspect;
        } else {
          durationSec = await getAudioDurationFromUrl(desc.fileUrl);
        }

        imported.push({
          id: `elec-${desc.path}`,
          title: desc.name,
          artist: desc.type === 'video' ? 'Local Video' : 'Local Audio',
          album: desc.folderName,
          fileName: desc.fileName,
          filePath: desc.path,
          folder: desc.folder,
          folderName: desc.folderName,
          url: desc.fileUrl,
          artworkUrl: thumbUrl,
          artworkAspect: aspect,
          duration: durationSec,
          sizeBytes: desc.sizeBytes,
          type: desc.type,
          resolution,
          codec: desc.ext.replace('.', '').toUpperCase(),
          addedAt: desc.modifiedAt || Date.now(),
        });
      }

      if (folderPathToSave) {
        setSettings((prev) => ({
          ...prev,
          mediaFolders: prev.mediaFolders.includes(folderPathToSave)
            ? prev.mediaFolders
            : [...prev.mediaFolders, folderPathToSave],
        }));
      }

      if (imported.length > 0) {
        setTracks((prev) => {
          const existingPaths = new Set(prev.map((t) => t.filePath));
          const unique = imported.filter((t) => !existingPaths.has(t.filePath));
          return [...unique, ...prev];
        });
        showToast(`Loaded ${imported.length} files from Windows storage.`);
      }
    },
    [showToast]
  );

  // Receive files opened via Windows File Explorer association
  useEffect(() => {
    const electron = getElectronApi();
    if (!electron) return;
    return electron.library.onOpenFiles((files) => {
      importElectronFiles(files);
    });
  }, [importElectronFiles]);

  const handleOpenFiles = async () => {
    const electron = getElectronApi();
    if (electron) {
      const files = await electron.dialog.openFiles();
      if (files.length > 0) await importElectronFiles(files);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleOpenFolder = async () => {
    const electron = getElectronApi();
    if (electron) {
      const result = await electron.dialog.openFolder();
      if (result) await importElectronFiles(result.files, result.folderPath);
      return;
    }
    folderInputRef.current?.click();
  };

  const handleRefreshLibrary = async () => {
    const electron = getElectronApi();
    if (electron && settings.mediaFolders.length > 0) {
      const scanned: ElectronFileDescriptor[] = [];
      for (const folder of settings.mediaFolders) {
        const res = await electron.library.scanFolder(folder);
        scanned.push(...res);
      }
      await importElectronFiles(scanned);
      return;
    }
    showToast('Library refreshed.');
  };

  const handleToggleFavorite = (id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleReorderQueue = (fromIndex: number, toIndex: number) => {
    setQueueIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveFromQueue = (id: string) => {
    setQueueIds((prev) => prev.filter((x) => x !== id));
  };

  const handleAddToQueue = (id: string) => {
    setQueueIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    showToast('Added to Up Next queue.');
  };

  const handleSelectSection = (section: NavSection) => {
    setSectionHistory((prev) => [...prev.slice(-10), activeSection]);
    setActiveSection(section);
    setNowPlayingOpen(false);
  };

  const handleBack = () => {
    if (nowPlayingOpen) {
      setNowPlayingOpen(false);
      return;
    }
    const prev = sectionHistory[sectionHistory.length - 1];
    if (prev) {
      setSectionHistory((h) => h.slice(0, -1));
      setActiveSection(prev);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    const res = await checkForUpdates(settings.githubRepo);
    setUpdateState(res);
    setCheckingUpdate(false);
    if (res.status === 'update-available') {
      setShowUpdateModal(true);
    }
  };

  const handleToggleMaximizePreview = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsMaximized(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsMaximized(false);
    }
  };

  const bgGradient =
    settings.theme === 'light'
      ? 'var(--jp-bg-base)'
      : `radial-gradient(circle at 26% 32%, color-mix(in srgb, var(--jp-dominant) ${Math.round(
          settings.colorIntensity * 100
        )}%, #000000) 0%, color-mix(in srgb, var(--jp-dominant-deep) ${Math.round(
          settings.colorIntensity * 90
        )}%, #000000) 46%, ${settings.theme === 'dark' ? '#0b0c10' : '#000000'} 86%)`;

  return (
    <div
      className="jp-theme-transition relative flex h-screen w-screen flex-col overflow-hidden"
      style={{ background: bgGradient }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files?.length > 0) {
          importBrowserFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden real <audio> element wired to Web Audio API 10-band EQ */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (!audioHandlesPlayback) return;
          setCurrentTime(el.currentTime);
          if (el.duration && Number.isFinite(el.duration)) setDuration(el.duration);
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (!audioHandlesPlayback) return;
          if (el.duration && Number.isFinite(el.duration)) setDuration(el.duration);
        }}
        onEnded={() => {
          if (!audioHandlesPlayback) return;
          if (settings.autoplayNext || repeat !== 'off') handleNext();
          else setIsPlaying(false);
        }}
      />

      {/* Hidden browser file & folder pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,video/*,.mkv,.avi,.wmv,.flac,.opus"
        onChange={(e) => {
          if (e.target.files) importBrowserFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={(e) => {
          if (e.target.files) importBrowserFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Custom Windows 11 Title Bar */}
      <TitleBar
        title={nowPlayingOpen && currentTrack ? 'JitPlayer' : `JitPlayer`}
        showBack={nowPlayingOpen || sectionHistory.length > 0}
        onBack={handleBack}
        isMaximized={isMaximized}
        onToggleMaximizePreview={handleToggleMaximizePreview}
      />

      {/* Workspace Shell */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          activeSection={activeSection}
          onSelect={handleSelectSection}
          counts={{
            videos: tracks.filter((t) => t.type === 'video').length,
            music: tracks.filter((t) => t.type === 'audio').length,
            folders: videoFolderCount,
            playlists: playlists.length,
            favorites: favoriteIds.length,
            recent: recentIds.length,
          }}
          playingFrom={playingFrom}
          nowPlayingOpen={nowPlayingOpen}
          hasActiveTrack={Boolean(currentTrack)}
          onOpenNowPlaying={() => setNowPlayingOpen(true)}
        />

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {nowPlayingOpen && currentTrack ? (
            currentTrack.type === 'video' ? (
              <VideoPlayer
                track={currentTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                playbackSpeed={playbackSpeed}
                hardwareAcceleration={settings.hardwareAcceleration}
                subtitleSettings={settings.subtitles}
                mpvAvailable={runtime.mpvAvailable}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onPrev={handlePrev}
                onNext={handleNext}
                onSeek={handleSeek}
                onVolumeChange={(v) => {
                  setVolume(v);
                  if (v > 0 && isMuted) setIsMuted(false);
                }}
                onToggleMute={() => setIsMuted((m) => !m)}
                onSpeedChange={setPlaybackSpeed}
                onSubDelayChange={(delay) =>
                  setSettings((prev) => ({
                    ...prev,
                    subtitles: { ...prev.subtitles, delaySeconds: delay },
                  }))
                }
                onTimeSyncFromVideo={(t, d, playing) => {
                  setCurrentTime(t);
                  if (d > 0) setDuration(d);
                  setIsPlaying(playing);
                }}
                onBack={() => {
                  setNowPlayingOpen(false);
                  setActiveSection('videos');
                }}
                onOpenLocalFile={handleOpenFiles}
              />
            ) : (
              <MusicPlayer
                track={currentTrack}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                isFavorite={favoriteIds.includes(currentTrack.id)}
                shuffle={shuffle}
                repeat={repeat}
                playbackSpeed={playbackSpeed}
                equalizerEnabled={settings.equalizer.enabled}
                sleepTimerRemaining={sleepTimerRemaining}
                queue={queueTracks.filter((t) => t.type === 'audio')}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onPrev={handlePrev}
                onNext={handleNext}
                onSeek={handleSeek}
                onVolumeChange={(v) => {
                  setVolume(v);
                  if (v > 0 && isMuted) setIsMuted(false);
                }}
                onToggleMute={() => setIsMuted((m) => !m)}
                onToggleFavorite={() => handleToggleFavorite(currentTrack.id)}
                onToggleShuffle={() => setShuffle((s) => !s)}
                onCycleRepeat={() =>
                  setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
                }
                onSpeedChange={setPlaybackSpeed}
                onOpenEqualizer={() => setShowEqualizer(true)}
                onOpenSleepTimer={() => setShowSleepTimer(true)}
                onPlayTrack={(id) => playTrackById(id)}
                onReorderQueue={handleReorderQueue}
                onRemoveFromQueue={handleRemoveFromQueue}
              />
            )
          ) : activeSection === 'settings' ? (
            <SettingsView
              settings={settings}
              runtime={runtime}
              updateState={updateState}
              checkingUpdate={checkingUpdate}
              onUpdateSettings={(partial) => setSettings((prev) => ({ ...prev, ...partial }))}
              onAddFolder={handleOpenFolder}
              onRemoveFolder={(folder) =>
                setSettings((prev) => ({
                  ...prev,
                  mediaFolders: prev.mediaFolders.filter((f) => f !== folder),
                }))
              }
              onCheckUpdates={handleCheckUpdates}
              onOpenUpdateModal={() => setShowUpdateModal(true)}
            />
          ) : (
            <MediaLibraryViews
              section={activeSection}
              tracks={tracks}
              favoriteIds={favoriteIds}
              recentIds={recentIds}
              playlists={playlists}
              currentTrackId={currentTrackId}
              onPlayTrack={(track, sourceLabel, contextQueue) =>
                playTrackById(track.id, sourceLabel, contextQueue)
              }
              onToggleFavorite={handleToggleFavorite}
              onAddToQueue={handleAddToQueue}
              onOpenFiles={handleOpenFiles}
              onOpenFolder={handleOpenFolder}
              onRefresh={handleRefreshLibrary}
              onCreatePlaylist={(name, description) => {
                setPlaylists((prev) => [
                  { id: `pl-${Date.now()}`, name, description, trackIds: [], createdAt: Date.now() },
                  ...prev,
                ]);
                showToast(`Created playlist "${name}".`);
              }}
              onDeletePlaylist={(id) => setPlaylists((prev) => prev.filter((p) => p.id !== id))}
              onAddTrackToPlaylist={(plId, trackId) => {
                setPlaylists((prev) =>
                  prev.map((p) =>
                    p.id === plId && !p.trackIds.includes(trackId)
                      ? { ...p, trackIds: [...p.trackIds, trackId] }
                      : p
                  )
                );
                showToast('Added to playlist.');
              }}
              onRemoveTrackFromPlaylist={(plId, trackId) =>
                setPlaylists((prev) =>
                  prev.map((p) =>
                    p.id === plId ? { ...p, trackIds: p.trackIds.filter((x) => x !== trackId) } : p
                  )
                )
              }
            />
          )}
        </main>
      </div>

      {/* Persistent Mini-Player when browsing library views */}
      {!nowPlayingOpen && currentTrack && (
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={isMuted}
          isFavorite={favoriteIds.includes(currentTrack.id)}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolumeChange={(v) => {
            setVolume(v);
            if (v > 0 && isMuted) setIsMuted(false);
          }}
          onToggleMute={() => setIsMuted((m) => !m)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack.id)}
          onExpand={() => setNowPlayingOpen(true)}
        />
      )}

      {/* Drag-and-drop overlay */}
      {isDragOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
          <div
            className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-14 py-12 text-center"
            style={{ borderColor: 'var(--jp-accent)', backgroundColor: 'var(--jp-surface)' }}
          >
            <UploadCloud className="h-12 w-12" style={{ color: 'var(--jp-accent-bright)' }} />
            <div className="font-display text-lg font-semibold text-white">Drop media files to play</div>
            <div className="text-xs text-white/70">MP3, FLAC, WAV, M4A, OGG, MP4, MKV, AVI, MOV, WebM</div>
          </div>
        </div>
      )}

      {/* Modals */}
      {showEqualizer && (
        <EqualizerModal
          settings={settings.equalizer}
          onChange={(eq) => setSettings((prev) => ({ ...prev, equalizer: eq }))}
          onClose={() => setShowEqualizer(false)}
        />
      )}

      {showSleepTimer && (
        <SleepTimerModal
          remainingSeconds={sleepTimerRemaining}
          onSetTimer={setSleepTimerRemaining}
          onClose={() => setShowSleepTimer(false)}
        />
      )}

      {showUpdateModal && updateState?.status === 'update-available' && (
        <UpdateModal result={updateState} onClose={() => setShowUpdateModal(false)} />
      )}

      {/* Transient toast notification */}
      {toastMessage && (
        <div
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2 text-xs font-medium text-white backdrop-blur-xl"
          style={{
            backgroundColor: 'rgba(14, 14, 18, 0.92)',
            borderColor: 'var(--jp-border-strong)',
          }}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
