import React from 'react';
import { X, Download } from 'lucide-react';
import type { UpdateCheckResult } from '../types/media';
import { SafeMarkdown } from '../utils/markdownRenderer';
import { getElectronApi } from '../utils/electronBridge';

interface UpdateModalProps {
  result: UpdateCheckResult;
  onClose: () => void;
}

export function UpdateModal({ result, onClose }: UpdateModalProps) {
  const handleUpdateNow = () => {
    const targetUrl = result.downloadUrl || result.htmlUrl;
    if (!targetUrl || !targetUrl.startsWith('https://')) return;
    const electron = getElectronApi();
    if (electron) {
      electron.app.openExternal(targetUrl);
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        className="jp-theme-transition flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--jp-card-bg)',
          borderColor: 'var(--jp-border-strong)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--jp-text-primary)]">
              Update Available — v{result.latestVersion}
            </h2>
            <p className="mt-1 text-xs text-[var(--jp-text-secondary)]">
              Current version v{result.currentVersion} · {result.repository}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close update dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-secondary)] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="jp-scroll mt-4 flex-1 overflow-y-auto rounded-xl border p-4"
          style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'rgba(0,0,0,0.28)' }}
        >
          {result.releaseNotes ? (
            <SafeMarkdown content={result.releaseNotes} />
          ) : (
            <p className="text-sm text-[var(--jp-text-secondary)]">
              No release notes were published for this version. Your settings, playlists, favorites, and playback history are preserved during updates.
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-4 py-2 text-xs font-medium text-[var(--jp-text-secondary)] hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
            style={{ borderColor: 'var(--jp-divider)' }}
          >
            Later
          </button>
          <button
            type="button"
            onClick={handleUpdateNow}
            className="jp-theme-transition flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--jp-accent)',
              color: 'var(--jp-accent-contrast)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            Update Now
          </button>
        </div>
      </div>
    </div>
  );
}
