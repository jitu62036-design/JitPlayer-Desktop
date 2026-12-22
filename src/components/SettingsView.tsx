import React, { useState } from 'react';
import { FolderPlus, Trash2, RefreshCw, Info, Keyboard, Monitor, Palette, Sliders, Subtitles, Download } from 'lucide-react';
import type { AppSettings, RuntimeInfo, ThemeMode, UpdateCheckResult } from '../types/media';
import { APP_ID, APP_VERSION, INSTALLER_FILENAME } from '../utils/electronBridge';

interface SettingsViewProps {
  settings: AppSettings;
  runtime: RuntimeInfo;
  updateState: UpdateCheckResult | null;
  checkingUpdate: boolean;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onAddFolder: () => void;
  onRemoveFolder: (folder: string) => void;
  onCheckUpdates: () => void;
  onOpenUpdateModal: () => void;
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'amoled', label: 'AMOLED' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

const SHORTCUTS = [
  { keys: 'Space', desc: 'Play / Pause' },
  { keys: 'Left / Right', desc: 'Seek backward / forward 5 seconds' },
  { keys: 'Up / Down', desc: 'Volume up / down 5%' },
  { keys: 'N / P', desc: 'Next / Previous track' },
  { keys: 'M', desc: 'Mute / Unmute' },
  { keys: 'F', desc: 'Toggle full-screen (Video Player)' },
  { keys: 'Double-click video', desc: 'Enter / Exit full-screen' },
];

export function SettingsView({
  settings,
  runtime,
  updateState,
  checkingUpdate,
  onUpdateSettings,
  onAddFolder,
  onRemoveFolder,
  onCheckUpdates,
  onOpenUpdateModal,
}: SettingsViewProps) {
  const [repoDraft, setRepoDraft] = useState(settings.githubRepo);

  return (
    <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-3xl space-y-6 pb-10">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--jp-text-primary)]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--jp-text-secondary)]">
            Customize appearance, dynamic artwork theming, playback, subtitles, library folders, and updates.
          </p>
        </div>

        {/* Appearance & Theme */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
            <Monitor className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            Appearance
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: opt.id })}
                className="jp-theme-transition rounded-xl border py-2.5 text-xs font-medium"
                style={
                  settings.theme === opt.id
                    ? {
                        backgroundColor: 'var(--jp-accent-muted)',
                        borderColor: 'var(--jp-accent)',
                        color: 'var(--jp-text-primary)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'var(--jp-divider)',
                        color: 'var(--jp-text-secondary)',
                      }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Dynamic Artwork Color Theme */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
              <Palette className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
              Dynamic Artwork Colors
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ dynamicColors: !settings.dynamicColors })}
              className="jp-theme-transition rounded-lg border px-3 py-1 text-xs font-medium"
              style={
                settings.dynamicColors
                  ? {
                      backgroundColor: 'var(--jp-accent)',
                      borderColor: 'var(--jp-accent)',
                      color: 'var(--jp-accent-contrast)',
                    }
                  : {
                      borderColor: 'var(--jp-divider)',
                      color: 'var(--jp-text-secondary)',
                    }
              }
            >
              {settings.dynamicColors ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <p className="text-xs text-[var(--jp-text-secondary)]">
            Automatically extracts dominant and vibrant accent colors from the current song&apos;s actual album artwork pixels and fades the background into AMOLED black with 400ms transitions. Falls back to a neutral theme when artwork is unavailable.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-[var(--jp-text-secondary)]">
                <span>Background glow intensity</span>
                <span className="font-mono-tabular">{Math.round(settings.colorIntensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={settings.colorIntensity}
                onChange={(e) => onUpdateSettings({ colorIntensity: Number(e.target.value) })}
                className="jp-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--jp-accent) ${((settings.colorIntensity - 0.3) / 0.7) * 100}%, var(--jp-track-bg) ${((settings.colorIntensity - 0.3) / 0.7) * 100}%)`,
                  height: 4,
                  borderRadius: 9999,
                }}
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-[var(--jp-text-secondary)]">
                <span>Transition duration</span>
                <span className="font-mono-tabular">{settings.colorTransitionMs}ms</span>
              </div>
              <input
                type="range"
                min={150}
                max={800}
                step={50}
                value={settings.colorTransitionMs}
                onChange={(e) => onUpdateSettings({ colorTransitionMs: Number(e.target.value) })}
                className="jp-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--jp-accent) ${((settings.colorTransitionMs - 150) / 650) * 100}%, var(--jp-track-bg) ${((settings.colorTransitionMs - 150) / 650) * 100}%)`,
                  height: 4,
                  borderRadius: 9999,
                }}
              />
            </div>
          </div>
        </section>

        {/* Playback & Hardware Acceleration */}
        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
            <Sliders className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            Audio & Video Playback
          </div>
          {[
            {
              key: 'hardwareAcceleration' as const,
              title: 'Hardware acceleration (libmpv hwdec=auto-safe)',
              desc: runtime.mpvAvailable
                ? 'Active on bundled Windows libmpv backend for 4K / HEVC decoding.'
                : 'Applied when running inside the packaged Windows desktop app with bundled libmpv.',
            },
            {
              key: 'resumePlayback' as const,
              title: 'Resume playback from last position',
              desc: 'Remembers where you paused videos and long audio tracks locally.',
            },
            {
              key: 'autoplayNext' as const,
              title: 'Autoplay next item in queue',
              desc: 'Automatically advances to the next track when playback finishes.',
            },
          ].map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-4 py-1.5">
              <div>
                <div className="text-sm font-medium text-[var(--jp-text-primary)]">{row.title}</div>
                <div className="text-xs text-[var(--jp-text-muted)]">{row.desc}</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ [row.key]: !settings[row.key] })}
                className="jp-theme-transition shrink-0 rounded-lg border px-3 py-1 text-xs font-medium"
                style={
                  settings[row.key]
                    ? {
                        backgroundColor: 'var(--jp-accent-muted)',
                        borderColor: 'var(--jp-accent)',
                        color: 'var(--jp-text-primary)',
                      }
                    : { borderColor: 'var(--jp-divider)', color: 'var(--jp-text-secondary)' }
                }
              >
                {settings[row.key] ? 'On' : 'Off'}
              </button>
            </div>
          ))}
        </section>

        {/* Subtitles */}
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
            <Subtitles className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            Subtitles
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs text-[var(--jp-text-secondary)]">
                <span>Font size</span>
                <span className="font-mono-tabular">{settings.subtitles.fontSize}px</span>
              </div>
              <input
                type="range"
                min={14}
                max={34}
                step={1}
                value={settings.subtitles.fontSize}
                onChange={(e) =>
                  onUpdateSettings({
                    subtitles: { ...settings.subtitles, fontSize: Number(e.target.value) },
                  })
                }
                className="jp-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--jp-accent) ${((settings.subtitles.fontSize - 14) / 20) * 100}%, var(--jp-track-bg) ${((settings.subtitles.fontSize - 14) / 20) * 100}%)`,
                  height: 4,
                  borderRadius: 9999,
                }}
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-[var(--jp-text-secondary)]">
                <span>Background opacity</span>
                <span className="font-mono-tabular">{Math.round(settings.subtitles.backgroundOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.subtitles.backgroundOpacity}
                onChange={(e) =>
                  onUpdateSettings({
                    subtitles: { ...settings.subtitles, backgroundOpacity: Number(e.target.value) },
                  })
                }
                className="jp-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--jp-accent) ${settings.subtitles.backgroundOpacity * 100}%, var(--jp-track-bg) ${settings.subtitles.backgroundOpacity * 100}%)`,
                  height: 4,
                  borderRadius: 9999,
                }}
              />
            </div>
          </div>
        </section>

        {/* Media Folders */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--jp-text-primary)]">Media Folders</h2>
            <button
              type="button"
              onClick={onAddFolder}
              className="jp-theme-transition flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: 'var(--jp-accent)', color: 'var(--jp-accent-contrast)' }}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Add folder
            </button>
          </div>
          {settings.mediaFolders.length === 0 ? (
            <p className="text-xs text-[var(--jp-text-muted)]">
              No custom folders added yet. Add a local folder to scan audio and video files automatically.
            </p>
          ) : (
            <ul className="space-y-2">
              {settings.mediaFolders.map((folder) => (
                <li
                  key={folder}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--jp-divider)' }}
                >
                  <span className="font-mono-tabular truncate text-[var(--jp-text-primary)]">{folder}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder)}
                    className="text-[var(--jp-text-muted)] hover:text-red-400"
                    aria-label={`Remove ${folder}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Keyboard Shortcuts */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
            <Keyboard className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            Keyboard Shortcuts
          </div>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--jp-divider)' }}>
            {SHORTCUTS.map((sc) => (
              <div key={sc.keys} className="flex items-center justify-between py-2">
                <span className="text-[var(--jp-text-secondary)]">{sc.desc}</span>
                <span className="font-mono-tabular text-[var(--jp-text-primary)]">{sc.keys}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Updates (GitHub Releases — Windows repo only) */}
        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
              <Download className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
              Updates (GitHub Releases)
            </div>
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={onCheckUpdates}
              className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium text-[var(--jp-text-primary)] hover:bg-white/10 disabled:opacity-50"
              style={{ borderColor: 'var(--jp-divider)' }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              Check for Updates
            </button>
          </div>

          <p className="text-xs text-[var(--jp-text-muted)]">
            Uses your separate Windows JitPlayer GitHub repository only. Automatically populated when built via GitHub Actions.
          </p>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={repoDraft}
              onChange={(e) => setRepoDraft(e.target.value)}
              placeholder="owner/jitplayer-windows"
              className="flex-1 rounded-xl border bg-transparent px-3 py-1.5 font-mono-tabular text-xs text-[var(--jp-text-primary)] placeholder:text-[var(--jp-text-muted)] focus:outline-none"
              style={{ borderColor: 'var(--jp-divider)' }}
            />
            <button
              type="button"
              onClick={() => onUpdateSettings({ githubRepo: repoDraft.trim() })}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium text-[var(--jp-text-primary)] hover:bg-white/10"
              style={{ borderColor: 'var(--jp-divider)' }}
            >
              Save repo
            </button>
          </div>

          {updateState && (
            <div
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
              style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'rgba(0,0,0,0.22)' }}
            >
              <span className="text-[var(--jp-text-secondary)]">
                {updateState.status === 'update-available' &&
                  `New version v${updateState.latestVersion} is available.`}
                {updateState.status === 'up-to-date' &&
                  `You are on the latest version (v${updateState.currentVersion}).`}
                {updateState.status === 'no-release' &&
                  `No GitHub release has been published yet for ${updateState.repository}.`}
                {(updateState.status === 'unconfigured' || updateState.status === 'error') &&
                  (updateState.errorMessage || 'Could not check for updates.')}
              </span>
              {updateState.status === 'update-available' && (
                <button
                  type="button"
                  onClick={onOpenUpdateModal}
                  className="ml-3 shrink-0 font-semibold underline"
                  style={{ color: 'var(--jp-accent-bright)' }}
                >
                  View notes
                </button>
              )}
            </div>
          )}
        </section>

        {/* About JitPlayer */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--jp-text-primary)]">
            <Info className="h-4 w-4" style={{ color: 'var(--jp-accent-bright)' }} />
            About JitPlayer
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            <div className="text-[var(--jp-text-secondary)]">
              Version: <span className="font-mono-tabular text-[var(--jp-text-primary)]">{APP_VERSION}</span>
            </div>
            <div className="text-[var(--jp-text-secondary)]">
              Platform: <span className="text-[var(--jp-text-primary)]">Windows 10/11 (x64)</span>
            </div>
            <div className="text-[var(--jp-text-secondary)]">
              Application ID: <span className="font-mono-tabular text-[var(--jp-text-primary)]">{APP_ID}</span>
            </div>
            <div className="text-[var(--jp-text-secondary)]">
              Installer: <span className="font-mono-tabular text-[var(--jp-text-primary)]">{INSTALLER_FILENAME}</span>
            </div>
            <div className="text-[var(--jp-text-secondary)] sm:col-span-2">
              Active Engine: <span className="text-[var(--jp-text-primary)]">{runtime.engineLabel}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
