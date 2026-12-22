/**
 * JitPlayer Windows Desktop Main Process
 * Electron 10/11 x64 with context isolation, secure IPC, taskbar playback controls,
 * media key shortcuts, file associations, local offline storage, native libmpv backend,
 * and GitHub Releases update checking.
 */

const { app, BrowserWindow, ipcMain, dialog, globalShortcut, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { pathToFileURL } = require('url');
const { MpvBackend } = require('./mpv-backend.cjs');

const APP_ID = 'com.jitplayer.windows';
const AUDIO_EXTS = new Set(['.mp3', '.flac', '.wav', '.m4a', '.aac', '.ogg', '.opus', '.wma', '.alac']);
const VIDEO_EXTS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.webm', '.wmv', '.m4v', '.flv', '.ts', '.hevc']);
const SUB_EXTS = new Set(['.srt', '.vtt', '.ass', '.ssa', '.sub']);

let mainWindow = null;
let mpv = null;
let pendingOpenFiles = [];

const isDev = !app.isPackaged;
const userDataPath = app.getPath('userData');
const storeFilePath = path.join(userDataPath, 'jitplayer-store.json');

app.setAppUserModelId(APP_ID);

// Ensure single instance so File Explorer opens files inside the running player
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const files = extractMediaArgs(commandLine);
    if (files.length > 0) {
      pendingOpenFiles.push(...files);
      flushPendingFiles();
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function extractMediaArgs(argv) {
  if (!Array.isArray(argv)) return [];
  return argv
    .slice(1)
    .filter((arg) => typeof arg === 'string' && !arg.startsWith('--'))
    .filter((arg) => {
      const ext = path.extname(arg).toLowerCase();
      return (AUDIO_EXTS.has(ext) || VIDEO_EXTS.has(ext)) && fs.existsSync(arg);
    })
    .map((arg) => path.resolve(arg));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    flushPendingFiles();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('window:fullscreen', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('window:fullscreen', false);
  });

  // Restrict external navigation strictly to HTTPS links opened in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow.webContents.getURL();
    if (url !== current && !url.startsWith('file://') && !url.startsWith('http://localhost:')) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    }
  });

  registerTaskbarControls(false);
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function flushPendingFiles() {
  if (!mainWindow || pendingOpenFiles.length === 0) return;
  const files = [...pendingOpenFiles];
  pendingOpenFiles = [];
  mainWindow.webContents.send('media:open-files', files.map(buildFileDescriptor));
}

function buildFileDescriptor(filePath) {
  const resolved = path.resolve(filePath);
  const stats = fs.statSync(resolved);
  const ext = path.extname(resolved).toLowerCase();
  const isVideo = VIDEO_EXTS.has(ext);
  return {
    path: resolved,
    fileUrl: pathToFileURL(resolved).href,
    name: path.basename(resolved, ext),
    fileName: path.basename(resolved),
    folder: path.dirname(resolved),
    folderName: path.basename(path.dirname(resolved)),
    ext,
    type: isVideo ? 'video' : 'audio',
    sizeBytes: stats.size,
    modifiedAt: stats.mtimeMs,
  };
}

function scanDirectoryRecursive(dirPath, results = [], depth = 0) {
  if (depth > 8) return results;
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === '$RECYCLE.BIN' || entry.name === 'System Volume Information') {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      scanDirectoryRecursive(fullPath, results, depth + 1);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (AUDIO_EXTS.has(ext) || VIDEO_EXTS.has(ext)) {
        try {
          results.push(buildFileDescriptor(fullPath));
        } catch {
          // skip unreadable file
        }
      }
    }
  }
  return results;
}

function makeThumbIcon(svgPathData) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="white">${svgPathData}</svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
}

function registerTaskbarControls(isPlaying) {
  if (process.platform !== 'win32' || !mainWindow) return;
  try {
    const prevIcon = makeThumbIcon('<path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>');
    const playIcon = isPlaying
      ? makeThumbIcon('<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>')
      : makeThumbIcon('<path d="M8 5v14l11-7z"/>');
    const nextIcon = makeThumbIcon('<path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>');

    mainWindow.setThumbarButtons([
      {
        tooltip: 'Previous',
        icon: prevIcon,
        click: () => mainWindow?.webContents.send('media:control', 'previous'),
      },
      {
        tooltip: isPlaying ? 'Pause' : 'Play',
        icon: playIcon,
        click: () => mainWindow?.webContents.send('media:control', 'toggle-play'),
      },
      {
        tooltip: 'Next',
        icon: nextIcon,
        click: () => mainWindow?.webContents.send('media:control', 'next'),
      },
    ]);
  } catch {
    // thumbar buttons require window handle on Windows
  }
}

function registerMediaKeys() {
  const bindings = [
    ['MediaPlayPause', 'toggle-play'],
    ['MediaNextTrack', 'next'],
    ['MediaPreviousTrack', 'previous'],
    ['MediaStop', 'stop'],
  ];
  for (const [accelerator, action] of bindings) {
    try {
      globalShortcut.register(accelerator, () => {
        mainWindow?.webContents.send('media:control', action);
      });
    } catch {
      // ignore if another app holds the key
    }
  }
}

function readJsonStore() {
  try {
    if (!fs.existsSync(storeFilePath)) return {};
    const raw = fs.readFileSync(storeFilePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeJsonStore(data) {
  fs.mkdirSync(userDataPath, { recursive: true });
  const tempPath = `${storeFilePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, storeFilePath);
}

function fetchGitHubRelease(repoSlug) {
  return new Promise((resolve, reject) => {
    if (typeof repoSlug !== 'string' || !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repoSlug.trim())) {
      reject(new Error('Invalid GitHub repository format. Expected owner/repository.'));
      return;
    }
    const cleanRepo = repoSlug.trim();
    const requestOptions = {
      hostname: 'api.github.com',
      path: `/repos/${cleanRepo}/releases/latest`,
      method: 'GET',
      headers: {
        'User-Agent': `JitPlayer/${app.getVersion()} (Windows x64)`,
        Accept: 'application/vnd.github+json',
      },
    };
    const req = https.request(requestOptions, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        if (res.statusCode === 404) {
          resolve({ status: 'no-release', currentVersion: app.getVersion(), repository: cleanRepo });
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`GitHub API returned HTTP ${res.statusCode}`));
          return;
        }
        try {
          const data = JSON.parse(body);
          const asset = Array.isArray(data.assets)
            ? data.assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.exe'))
            : null;
          resolve({
            status: 'ok',
            currentVersion: app.getVersion(),
            latestVersion: String(data.tag_name || '').replace(/^v/i, ''),
            releaseName: data.name || data.tag_name || 'New Release',
            releaseNotes: data.body || '',
            publishedAt: data.published_at || null,
            htmlUrl: isSafeExternalUrl(data.html_url) ? data.html_url : null,
            downloadUrl: asset && isSafeExternalUrl(asset.browser_download_url) ? asset.browser_download_url : null,
            repository: cleanRepo,
          });
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => {
      req.destroy(new Error('Update check timed out'));
    });
    req.end();
  });
}

function setupIpc() {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:toggle-fullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });
  ipcMain.handle('window:get-state', () => ({
    maximized: mainWindow ? mainWindow.isMaximized() : false,
    fullscreen: mainWindow ? mainWindow.isFullScreen() : false,
  }));

  // App metadata & runtime capabilities
  ipcMain.handle('app:get-info', () => ({
    name: 'JitPlayer',
    version: app.getVersion(),
    appId: APP_ID,
    platform: process.platform,
    arch: process.arch,
    electronVersion: process.versions.electron,
    userDataPath,
    mpv: mpv ? mpv.getInfo() : { available: false, engine: 'html5-fallback' },
  }));

  // Taskbar playback state
  ipcMain.handle('taskbar:set-playing', (_event, isPlaying) => {
    registerTaskbarControls(Boolean(isPlaying));
  });

  // Native dialogs & offline media scanning
  ipcMain.handle('dialog:open-files', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Media Files',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Media Files',
          extensions: ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'm4v', 'mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus'],
        },
        { name: 'Videos', extensions: ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'm4v', 'flv', 'ts'] },
        { name: 'Music', extensions: ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma'] },
      ],
    });
    if (result.canceled) return [];
    return result.filePaths.map(buildFileDescriptor);
  });

  ipcMain.handle('dialog:open-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Media Folder to Scan',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const folderPath = path.resolve(result.filePaths[0]);
    const files = scanDirectoryRecursive(folderPath);
    return { folderPath, files };
  });

  ipcMain.handle('dialog:open-subtitle', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Load External Subtitle',
      properties: ['openFile'],
      filters: [{ name: 'Subtitles', extensions: ['srt', 'vtt', 'ass', 'ssa', 'sub'] }],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = path.resolve(result.filePaths[0]);
    const ext = path.extname(filePath).toLowerCase();
    if (!SUB_EXTS.has(ext)) return null;
    return {
      path: filePath,
      fileName: path.basename(filePath),
      content: fs.readFileSync(filePath, 'utf8'),
    };
  });

  ipcMain.handle('library:scan-folder', async (_event, folderPath) => {
    if (typeof folderPath !== 'string' || !fs.existsSync(folderPath)) return [];
    return scanDirectoryRecursive(path.resolve(folderPath));
  });

  // Persistent local JSON store (preserved across app updates in AppData\Roaming\JitPlayer)
  ipcMain.handle('store:get', (_event, key) => {
    const store = readJsonStore();
    return key ? store[key] : store;
  });

  ipcMain.handle('store:set', (_event, key, value) => {
    if (typeof key !== 'string') return false;
    const store = readJsonStore();
    store[key] = value;
    writeJsonStore(store);
    return true;
  });

  // External link opening (HTTPS only)
  ipcMain.handle('shell:open-external', (_event, url) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  // GitHub Releases update checker
  ipcMain.handle('updater:check', async (_event, repoSlug) => {
    return fetchGitHubRelease(repoSlug);
  });

  // Native libmpv IPC bridge
  ipcMain.handle('mpv:info', () => mpv.getInfo());
  ipcMain.handle('mpv:load', (_event, filePath, options) => mpv.loadFile(filePath, options));
  ipcMain.handle('mpv:toggle-pause', () => mpv.togglePause());
  ipcMain.handle('mpv:set-paused', (_event, paused) => mpv.setPaused(paused));
  ipcMain.handle('mpv:seek', (_event, seconds, mode) => mpv.seek(seconds, mode));
  ipcMain.handle('mpv:set-volume', (_event, volume) => mpv.setVolume(volume));
  ipcMain.handle('mpv:set-speed', (_event, speed) => mpv.setSpeed(speed));
  ipcMain.handle('mpv:set-audio-track', (_event, id) => mpv.setAudioTrack(id));
  ipcMain.handle('mpv:set-subtitle-track', (_event, id) => mpv.setSubtitleTrack(id));
  ipcMain.handle('mpv:add-subtitle', (_event, filePath) => mpv.addExternalSubtitle(filePath));
  ipcMain.handle('mpv:set-sub-delay', (_event, delay) => mpv.setSubtitleDelay(delay));
  ipcMain.handle('mpv:set-aspect', (_event, ratio) => mpv.setAspectRatio(ratio));
  ipcMain.handle('mpv:set-hwdec', (_event, enabled) => mpv.setHardwareDecoding(enabled));
  ipcMain.handle('mpv:stop', () => mpv.stop());
}

app.whenReady().then(() => {
  pendingOpenFiles = extractMediaArgs(process.argv);
  mpv = new MpvBackend(app);
  mpv.on('property', (payload) => {
    mainWindow?.webContents.send('mpv:property', payload);
  });
  mpv.on('event', (payload) => {
    mainWindow?.webContents.send('mpv:event', payload);
  });

  setupIpc();
  createWindow();
  registerMediaKeys();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  mpv?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
