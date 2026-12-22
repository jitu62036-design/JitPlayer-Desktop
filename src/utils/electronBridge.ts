/**
 * Typed bridge over window.jitplayer (Electron IPC) vs browser preview runtime.
 * Never simulates unavailable native features.
 */

import type { JitPlayerElectronAPI, RuntimeInfo } from '../types/media';

export const APP_VERSION = '1.0.0';
export const APP_ID = 'com.jitplayer.windows';
export const INSTALLER_FILENAME = `JitPlayer-Setup-${APP_VERSION}.exe`;

export function getElectronApi(): JitPlayerElectronAPI | null {
  if (typeof window !== 'undefined' && window.jitplayer?.isElectron) {
    return window.jitplayer;
  }
  return null;
}

export function isElectronRuntime(): boolean {
  return Boolean(getElectronApi());
}

export async function getRuntimeInfo(): Promise<RuntimeInfo> {
  const api = getElectronApi();
  if (api) {
    try {
      const info = await api.app.getInfo();
      return {
        isElectron: true,
        platform: info.platform,
        arch: info.arch,
        version: info.version,
        appId: info.appId,
        mpvAvailable: info.mpv.available,
        engineLabel: info.mpv.available ? 'libmpv Native Engine' : 'Electron HTML5 Engine',
        userDataPath: info.userDataPath,
      };
    } catch {
      // fall through
    }
  }
  return {
    isElectron: false,
    platform: 'browser-preview',
    arch: 'web',
    version: APP_VERSION,
    appId: APP_ID,
    mpvAvailable: false,
    engineLabel: 'Browser Preview (HTML5 + Web Audio)',
  };
}

export async function loadStoredValue<T>(key: string, fallback: T): Promise<T> {
  const api = getElectronApi();
  if (api) {
    try {
      const val = await api.store.get(key);
      if (val !== undefined && val !== null) return val as T;
    } catch {
      // fall back to localStorage
    }
  }
  try {
    const raw = localStorage.getItem(`jitplayer_${key}`);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore corrupt JSON
  }
  return fallback;
}

export async function saveStoredValue<T>(key: string, value: T): Promise<void> {
  const api = getElectronApi();
  if (api) {
    try {
      await api.store.set(key, value);
      return;
    } catch {
      // fallback
    }
  }
  try {
    localStorage.setItem(`jitplayer_${key}`, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}
