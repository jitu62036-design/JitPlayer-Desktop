/**
 * JitPlayer Native libmpv / mpv Backend (JSON IPC over Windows Named Pipe)
 * Communicates with the bundled mpv / libmpv runtime for hardware-accelerated
 * playback of MKV, MP4, AVI, MOV, WebM, WMV, HEVC, FLAC, and other formats.
 */

const { spawn } = require('child_process');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

class MpvBackend extends EventEmitter {
  constructor(app) {
    super();
    this.app = app;
    this.process = null;
    this.socket = null;
    this.pipeName =
      process.platform === 'win32'
        ? `\\\\.\\pipe\\jitplayer-mpv-${process.pid}`
        : `/tmp/jitplayer-mpv-${process.pid}.sock`;
    this.requestId = 1;
    this.pending = new Map();
    this.buffer = '';
    this.binaryPath = this.resolveBinaryPath();
    this.connected = false;
  }

  resolveBinaryPath() {
    const exeName = process.platform === 'win32' ? 'mpv.exe' : 'mpv';
    const candidates = [
      process.resourcesPath ? path.join(process.resourcesPath, 'mpv', exeName) : null,
      path.join(__dirname, '..', 'native', 'mpv', exeName),
      path.join(process.cwd(), 'native', 'mpv', exeName),
    ].filter(Boolean);

    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      } catch {
        // ignore inaccessible paths
      }
    }
    return null;
  }

  isAvailable() {
    return Boolean(this.binaryPath);
  }

  getInfo() {
    return {
      available: this.isAvailable(),
      engine: this.isAvailable() ? 'libmpv' : 'html5-fallback',
      binaryPath: this.binaryPath || null,
      pipeName: this.pipeName,
      connected: this.connected,
    };
  }

  async start(options = {}) {
    if (!this.isAvailable()) {
      throw new Error('Bundled mpv binary not found in resources/mpv/. Falling back to HTML5 media engine.');
    }
    if (this.process && this.connected) {
      return true;
    }

    await this.stop();

    const hwdec = options.hwdec === false ? 'no' : 'auto-safe';
    const args = [
      `--input-ipc-server=${this.pipeName}`,
      '--idle=yes',
      '--force-window=yes',
      '--keep-open=yes',
      `--hwdec=${hwdec}`,
      '--vo=gpu',
      '--gpu-context=auto',
      '--title=JitPlayer Video',
      '--no-terminal',
      '--osc=no',
      '--osd-level=1',
      '--sub-auto=fuzzy',
      '--audio-display=no',
    ];

    if (options.wid) {
      args.push(`--wid=${String(options.wid)}`);
    }

    this.process = spawn(this.binaryPath, args, {
      stdio: 'ignore',
      windowsHide: Boolean(options.wid),
    });

    this.process.on('exit', (code) => {
      this.connected = false;
      this.process = null;
      this.emit('exit', code);
    });

    this.process.on('error', (err) => {
      this.connected = false;
      this.emit('error', err);
    });

    await this.connectIpc(15);
    this.setupPropertyObservers();
    return true;
  }

  connectIpc(retries = 15) {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const tryConnect = () => {
        attempts += 1;
        const socket = net.createConnection(this.pipeName);

        socket.once('connect', () => {
          this.socket = socket;
          this.connected = true;
          this.buffer = '';
          socket.on('data', (chunk) => this.handleData(chunk));
          socket.on('close', () => {
            this.connected = false;
            this.rejectPending(new Error('mpv IPC connection closed'));
          });
          resolve(true);
        });

        socket.once('error', () => {
          socket.destroy();
          if (attempts >= retries) {
            reject(new Error('Timed out connecting to mpv IPC pipe'));
          } else {
            setTimeout(tryConnect, 120);
          }
        });
      };
      tryConnect();
    });
  }

  handleData(chunk) {
    this.buffer += chunk.toString('utf8');
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }

      if (msg.request_id && this.pending.has(msg.request_id)) {
        const entry = this.pending.get(msg.request_id);
        this.pending.delete(msg.request_id);
        if (msg.error && msg.error !== 'success') {
          entry.reject(new Error(msg.error));
        } else {
          entry.resolve(msg.data);
        }
      } else if (msg.event === 'property-change') {
        this.emit('property', { name: msg.name, data: msg.data });
      } else if (msg.event) {
        this.emit('event', msg);
      }
    }
  }

  rejectPending(err) {
    for (const [, entry] of this.pending.entries()) {
      entry.reject(err);
    }
    this.pending.clear();
  }

  sendCommand(commandArray) {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.connected) {
        reject(new Error('mpv backend is not connected'));
        return;
      }
      const id = this.requestId++;
      this.pending.set(id, { resolve, reject });
      const payload = JSON.stringify({ command: commandArray, request_id: id }) + '\n';
      this.socket.write(payload, 'utf8');
    });
  }

  setupPropertyObservers() {
    const props = [
      'time-pos',
      'duration',
      'pause',
      'volume',
      'mute',
      'speed',
      'track-list',
      'sub-delay',
      'video-params',
      'eof-reached',
      'hwdec-current',
    ];
    props.forEach((prop, idx) => {
      this.sendCommand(['observe_property', idx + 1, prop]).catch(() => {});
    });
  }

  async loadFile(filePath, options = {}) {
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('Invalid media file path');
    }
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Media file not found: ${resolved}`);
    }
    if (!this.connected) {
      await this.start(options);
    }
    await this.sendCommand(['loadfile', resolved, 'replace']);
    if (typeof options.startTime === 'number' && options.startTime > 0) {
      await this.seek(options.startTime, 'absolute');
    }
    if (typeof options.speed === 'number') {
      await this.setSpeed(options.speed);
    }
    if (typeof options.volume === 'number') {
      await this.setVolume(options.volume);
    }
    return true;
  }

  async setPaused(paused) {
    return this.sendCommand(['set_property', 'pause', Boolean(paused)]);
  }

  async togglePause() {
    return this.sendCommand(['cycle', 'pause']);
  }

  async seek(seconds, mode = 'absolute') {
    const clamped = Number(seconds);
    if (!Number.isFinite(clamped)) return;
    return this.sendCommand(['seek', clamped, mode]);
  }

  async setVolume(percent) {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    return this.sendCommand(['set_property', 'volume', clamped]);
  }

  async setSpeed(rate) {
    const clamped = Math.max(0.25, Math.min(4, Number(rate) || 1));
    return this.sendCommand(['set_property', 'speed', clamped]);
  }

  async setAudioTrack(trackId) {
    return this.sendCommand(['set_property', 'aid', trackId === null ? 'no' : trackId]);
  }

  async setSubtitleTrack(trackId) {
    return this.sendCommand(['set_property', 'sid', trackId === null ? 'no' : trackId]);
  }

  async addExternalSubtitle(filePath) {
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error('Subtitle file does not exist');
    }
    return this.sendCommand(['sub-add', resolved, 'select']);
  }

  async setSubtitleDelay(seconds) {
    const delay = Number(seconds);
    if (!Number.isFinite(delay)) return;
    return this.sendCommand(['set_property', 'sub-delay', delay]);
  }

  async setAspectRatio(ratio) {
    // e.g. '16:9', '4:3', '2.35:1', '-1' (auto)
    return this.sendCommand(['set_property', 'video-aspect-override', String(ratio || '-1')]);
  }

  async setHardwareDecoding(enabled) {
    return this.sendCommand(['set_property', 'hwdec', enabled ? 'auto-safe' : 'no']);
  }

  async stop() {
    if (this.socket) {
      try {
        await this.sendCommand(['quit']);
      } catch {
        // ignore quit errors
      }
      this.socket.destroy();
      this.socket = null;
    }
    if (this.process) {
      try {
        this.process.kill();
      } catch {
        // ignore
      }
      this.process = null;
    }
    this.connected = false;
    this.rejectPending(new Error('mpv backend stopped'));
  }
}

module.exports = { MpvBackend };
