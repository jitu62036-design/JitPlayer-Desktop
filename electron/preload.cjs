/**
 * JitPlayer Secure Preload Script
 * Exposes a strictly scoped IPC bridge under window.jitplayer
 * with contextIsolation: true and nodeIntegration: false.
 */

const { contextBridge, ipcRenderer } = require('electron');

function onChannel(channel, callback) {
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('jitplayer', {
  isElectron: true,

  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
    getState: () => ipcRenderer.invoke('window:get-state'),
    onMaximizedChange: (cb) => onChannel('window:maximized', cb),
    onFullscreenChange: (cb) => onChannel('window:fullscreen', cb),
  },

  app: {
    getInfo: () => ipcRenderer.invoke('app:get-info'),
    openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  },

  taskbar: {
    setPlaying: (isPlaying) => ipcRenderer.invoke('taskbar:set-playing', isPlaying),
  },

  dialog: {
    openFiles: () => ipcRenderer.invoke('dialog:open-files'),
    openFolder: () => ipcRenderer.invoke('dialog:open-folder'),
    openSubtitle: () => ipcRenderer.invoke('dialog:open-subtitle'),
  },

  library: {
    scanFolder: (folderPath) => ipcRenderer.invoke('library:scan-folder', folderPath),
    onOpenFiles: (cb) => onChannel('media:open-files', cb),
  },

  media: {
    onControl: (cb) => onChannel('media:control', cb),
  },

  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
  },

  updater: {
    check: (repoSlug) => ipcRenderer.invoke('updater:check', repoSlug),
  },

  mpv: {
    getInfo: () => ipcRenderer.invoke('mpv:info'),
    load: (filePath, options) => ipcRenderer.invoke('mpv:load', filePath, options),
    togglePause: () => ipcRenderer.invoke('mpv:toggle-pause'),
    setPaused: (paused) => ipcRenderer.invoke('mpv:set-paused', paused),
    seek: (seconds, mode) => ipcRenderer.invoke('mpv:seek', seconds, mode),
    setVolume: (volume) => ipcRenderer.invoke('mpv:set-volume', volume),
    setSpeed: (speed) => ipcRenderer.invoke('mpv:set-speed', speed),
    setAudioTrack: (id) => ipcRenderer.invoke('mpv:set-audio-track', id),
    setSubtitleTrack: (id) => ipcRenderer.invoke('mpv:set-subtitle-track', id),
    addSubtitle: (filePath) => ipcRenderer.invoke('mpv:add-subtitle', filePath),
    setSubDelay: (delay) => ipcRenderer.invoke('mpv:set-sub-delay', delay),
    setAspect: (ratio) => ipcRenderer.invoke('mpv:set-aspect', ratio),
    setHwdec: (enabled) => ipcRenderer.invoke('mpv:set-hwdec', enabled),
    stop: () => ipcRenderer.invoke('mpv:stop'),
    onProperty: (cb) => onChannel('mpv:property', cb),
    onEvent: (cb) => onChannel('mpv:event', cb),
  },
});
