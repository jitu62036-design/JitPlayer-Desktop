import React from 'react';
import { ChevronLeft, Minus, Square, Copy, X, Music2 } from 'lucide-react';
import { getElectronApi } from '../utils/electronBridge';

interface TitleBarProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  isMaximized: boolean;
  onToggleMaximizePreview: () => void;
}

export function TitleBar({
  title,
  showBack,
  onBack,
  isMaximized,
  onToggleMaximizePreview,
}: TitleBarProps) {
  const electron = getElectronApi();

  const handleMinimize = () => {
    if (electron) {
      electron.window.minimize();
    }
  };

  const handleMaximize = () => {
    if (electron) {
      electron.window.toggleMaximize();
    } else {
      onToggleMaximizePreview();
    }
  };

  const handleClose = () => {
    if (electron) {
      electron.window.close();
    }
  };

  return (
    <header
      className="jp-drag-region jp-theme-transition flex h-10 shrink-0 select-none items-center justify-between border-b px-3"
      style={{
        backgroundColor: 'var(--jp-titlebar-bg)',
        borderColor: 'var(--jp-divider)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {showBack && onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="jp-no-drag flex h-7 w-7 items-center justify-center rounded-md text-[var(--jp-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div
          className="jp-theme-transition flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
          style={{
            backgroundColor: 'var(--jp-accent)',
            color: 'var(--jp-accent-contrast)',
            boxShadow: '0 0 12px var(--jp-accent-glow)',
          }}
        >
          <Music2 className="h-3.5 w-3.5" strokeWidth={2.4} />
        </div>

        <span className="font-display text-sm font-semibold tracking-tight text-[var(--jp-text-primary)] whitespace-nowrap shrink-0">
          {title}
        </span>
      </div>

      <div className="jp-no-drag flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={handleMinimize}
          title={electron ? 'Minimize' : 'Minimize (desktop app only)'}
          aria-label="Minimize window"
          className="flex h-8 w-10 items-center justify-center rounded text-[var(--jp-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleMaximize}
          title={isMaximized ? 'Restore' : 'Maximize / Fullscreen'}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          className="flex h-8 w-10 items-center justify-center rounded text-[var(--jp-text-secondary)] transition-colors hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
        >
          {isMaximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
        </button>

        <button
          type="button"
          onClick={handleClose}
          title={electron ? 'Close' : 'Close (desktop app only)'}
          aria-label="Close window"
          className="flex h-8 w-10 items-center justify-center rounded text-[var(--jp-text-secondary)] transition-colors hover:bg-red-600 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
