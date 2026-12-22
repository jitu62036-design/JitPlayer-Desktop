import React from 'react';
import {
  Home,
  Film,
  Music,
  FolderOpen,
  ListMusic,
  Heart,
  History,
  Settings,
  Disc3,
} from 'lucide-react';
import type { NavSection } from '../types/media';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  counts: {
    videos: number;
    music: number;
    folders: number;
    playlists: number;
    favorites: number;
    recent: number;
  };
  playingFrom: string;
  nowPlayingOpen: boolean;
  hasActiveTrack: boolean;
  onOpenNowPlaying: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: keyof SidebarProps['counts'];
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'videos', label: 'Videos', icon: Film, countKey: 'videos' },
  { id: 'music', label: 'Music', icon: Music, countKey: 'music' },
  { id: 'folders', label: 'Folders', icon: FolderOpen, countKey: 'folders' },
  { id: 'playlists', label: 'Playlists', icon: ListMusic, countKey: 'playlists' },
  { id: 'favorites', label: 'Favorites', icon: Heart, countKey: 'favorites' },
  { id: 'recent', label: 'Recently Played', icon: History, countKey: 'recent' },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelect,
  counts,
  playingFrom,
  nowPlayingOpen,
  hasActiveTrack,
  onOpenNowPlaying,
}: SidebarProps) {
  return (
    <aside
      className="jp-theme-transition flex w-[232px] shrink-0 flex-col justify-between border-r px-3 py-4 max-md:w-[70px] max-md:px-2"
      style={{
        backgroundColor: 'var(--jp-sidebar-bg)',
        borderColor: 'var(--jp-divider)',
      }}
    >
      <div className="space-y-1.5">
        {hasActiveTrack && (
          <button
            type="button"
            onClick={onOpenNowPlaying}
            className="jp-theme-transition mb-2 flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-transform active:scale-[0.99] max-md:justify-center max-md:px-0"
            style={
              nowPlayingOpen
                ? {
                    backgroundColor: 'var(--jp-accent-muted)',
                    borderColor: 'var(--jp-border-strong)',
                    color: 'var(--jp-text-primary)',
                    boxShadow: '0 0 18px var(--jp-accent-glow)',
                  }
                : {
                    backgroundColor: 'transparent',
                    borderColor: 'transparent',
                    color: 'var(--jp-text-secondary)',
                  }
            }
          >
            <span
              className="jp-theme-transition flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: nowPlayingOpen ? 'var(--jp-accent)' : 'rgba(255,255,255,0.08)',
                color: nowPlayingOpen ? 'var(--jp-accent-contrast)' : 'var(--jp-text-secondary)',
              }}
            >
              <Disc3 className="h-3.5 w-3.5" />
            </span>
            <span className="truncate max-md:hidden">Now Playing</span>
          </button>
        )}

        <nav className="space-y-0.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = !nowPlayingOpen && activeSection === item.id;
            const count = item.countKey ? counts[item.countKey] : undefined;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className="jp-theme-transition group flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors max-md:justify-center max-md:px-0"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--jp-accent-muted)',
                        borderColor: 'var(--jp-border-strong)',
                        color: 'var(--jp-text-primary)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        borderColor: 'transparent',
                        color: 'var(--jp-text-secondary)',
                      }
                }
                title={item.label}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive ? 'text-[var(--jp-accent-bright)]' : 'group-hover:text-[var(--jp-text-primary)]'
                    }`}
                  />
                  <span className="truncate whitespace-nowrap max-md:hidden">{item.label}</span>
                </span>
                {typeof count === 'number' && (
                  <span
                    className="tabular-nums text-xs max-md:hidden"
                    style={{
                      color: isActive ? 'var(--jp-text-primary)' : 'var(--jp-text-muted)',
                    }}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div
        className="border-t pt-3 px-2 text-xs max-md:hidden"
        style={{ borderColor: 'var(--jp-divider)' }}
      >
        <div className="flex items-center gap-2 text-[var(--jp-text-muted)]">
          <Heart className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--jp-accent)' }} />
          <span className="truncate">
            Playing from: <span className="font-medium text-[var(--jp-text-primary)]">{playingFrom}</span>
          </span>
        </div>
      </div>
    </aside>
  );
}
