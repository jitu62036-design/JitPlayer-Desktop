import React, { useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  FolderPlus,
  FilePlus2,
  Play,
  Heart,
  Folder,
  Film,
  Music2,
  Plus,
  Trash2,
  ArrowLeft,
  ListPlus,
} from 'lucide-react';
import type { MediaTrack, NavSection, Playlist } from '../types/media';
import { formatDuration, formatFileSize } from '../utils/metadataParser';

interface MediaLibraryViewsProps {
  section: Exclude<NavSection, 'settings'>;
  tracks: MediaTrack[];
  favoriteIds: string[];
  recentIds: string[];
  playlists: Playlist[];
  currentTrackId: string | null;
  onPlayTrack: (track: MediaTrack, sourceLabel: string, contextQueue?: MediaTrack[]) => void;
  onToggleFavorite: (id: string) => void;
  onAddToQueue: (id: string) => void;
  onOpenFiles: () => void;
  onOpenFolder: () => void;
  onRefresh: () => void;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (id: string) => void;
  onAddTrackToPlaylist: (playlistId: string, trackId: string) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
}

type SortKey = 'title' | 'artist' | 'duration' | 'addedAt' | 'sizeBytes';

export function MediaLibraryViews({
  section,
  tracks,
  favoriteIds,
  recentIds,
  playlists,
  currentTrackId,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onOpenFiles,
  onOpenFolder,
  onRefresh,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onRemoveTrackFromPlaylist,
}: MediaLibraryViewsProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('addedAt');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'audio' | 'video'>('all');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistMenuTrackId, setPlaylistMenuTrackId] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const videos = useMemo(() => tracks.filter((t) => t.type === 'video'), [tracks]);
  const music = useMemo(() => tracks.filter((t) => t.type === 'audio'), [tracks]);

  // Folders section is strictly VIDEO-ONLY per requirements
  const videoFolders = useMemo(() => {
    const map = new Map<string, { folder: string; folderName: string; items: MediaTrack[] }>();
    videos.forEach((v) => {
      const existing = map.get(v.folder);
      if (existing) existing.items.push(v);
      else map.set(v.folder, { folder: v.folder, folderName: v.folderName || v.folder, items: [v] });
    });
    return Array.from(map.values()).sort((a, b) => a.folderName.localeCompare(b.folderName));
  }, [videos]);

  const sortAndFilter = (list: MediaTrack[]) => {
    const q = search.trim().toLowerCase();
    const filtered = list.filter((t) => {
      if (mediaFilter !== 'all' && t.type !== mediaFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      if (sortKey === 'title') return a.title.localeCompare(b.title);
      if (sortKey === 'artist') return a.artist.localeCompare(b.artist);
      if (sortKey === 'duration') return b.duration - a.duration;
      if (sortKey === 'sizeBytes') return b.sizeBytes - a.sizeBytes;
      return b.addedAt - a.addedAt;
    });
  };

  const renderToolbar = (title: string, subtitle: string, showTypeFilter = false) => (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[var(--jp-text-primary)]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[var(--jp-text-secondary)]">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-1.5"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <Search className="h-3.5 w-3.5 text-[var(--jp-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search library..."
            className="w-40 bg-transparent text-xs text-[var(--jp-text-primary)] placeholder:text-[var(--jp-text-muted)] focus:outline-none"
          />
        </div>

        {showTypeFilter && (
          <div
            className="flex items-center rounded-xl border p-0.5 text-xs"
            style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
          >
            {(['all', 'audio', 'video'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setMediaFilter(f)}
                className="rounded-lg px-2.5 py-1 capitalize transition-colors"
                style={
                  mediaFilter === f
                    ? { backgroundColor: 'var(--jp-accent-muted)', color: 'var(--jp-text-primary)' }
                    : { color: 'var(--jp-text-muted)' }
                }
              >
                {f}
              </button>
            ))}
          </div>
        )}

        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          aria-label="Sort media"
          className="rounded-xl border px-2.5 py-1.5 text-xs text-[var(--jp-text-primary)] focus:outline-none"
          style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
        >
          <option value="addedAt" className="bg-zinc-900">Recently added</option>
          <option value="title" className="bg-zinc-900">Title</option>
          <option value="artist" className="bg-zinc-900">Artist</option>
          <option value="duration" className="bg-zinc-900">Duration</option>
          <option value="sizeBytes" className="bg-zinc-900">File size</option>
        </select>

        <button
          type="button"
          onClick={onRefresh}
          title="Refresh library"
          className="flex h-8 w-8 items-center justify-center rounded-xl border text-[var(--jp-text-secondary)] hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
          style={{ borderColor: 'var(--jp-divider)' }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenFiles}
          className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium text-[var(--jp-text-primary)] hover:bg-white/10 whitespace-nowrap"
          style={{ borderColor: 'var(--jp-divider)' }}
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          Open files
        </button>

        <button
          type="button"
          onClick={onOpenFolder}
          className="jp-theme-transition flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          style={{
            backgroundColor: 'var(--jp-accent)',
            color: 'var(--jp-accent-contrast)',
          }}
        >
          <FolderPlus className="h-3.5 w-3.5" />
          Add folder
        </button>
      </div>
    </div>
  );

  const renderTrackTable = (
    list: MediaTrack[],
    sourceLabel: string,
    playlistContextId?: string
  ) => {
    if (list.length === 0) {
      return (
        <div
          className="rounded-2xl border py-14 text-center"
          style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'var(--jp-surface)' }}
        >
          <p className="text-sm font-medium text-[var(--jp-text-primary)]">No matching media found</p>
          <p className="mt-1 text-xs text-[var(--jp-text-muted)]">
            Try clearing your search filter or drag local audio and video files into JitPlayer.
          </p>
        </div>
      );
    }

    return (
      <div
        className="overflow-hidden rounded-2xl border"
        style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'var(--jp-surface)' }}
      >
        <div className="divide-y" style={{ borderColor: 'var(--jp-divider)' }}>
          {list.map((track) => {
            const isCurrent = track.id === currentTrackId;
            const isFav = favSet.has(track.id);

            return (
              <div
                key={track.id}
                className="group relative flex items-center gap-3.5 px-4 py-2.5 transition-colors hover:bg-white/[0.04]"
                style={isCurrent ? { backgroundColor: 'var(--jp-accent-muted)' } : undefined}
              >
                <button
                  type="button"
                  onClick={() => onPlayTrack(track, sourceLabel, list)}
                  className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
                  style={{ borderColor: isCurrent ? 'var(--jp-accent)' : 'var(--jp-divider)' }}
                >
                  {track.artworkUrl ? (
                    <img
                      src={track.artworkUrl}
                      alt={track.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : track.type === 'video' ? (
                    <Film className="h-5 w-5 text-[var(--jp-text-muted)]" />
                  ) : (
                    <Music2 className="h-5 w-5 text-[var(--jp-text-muted)]" />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-white text-white" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlayTrack(track, sourceLabel, list)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div
                    className="truncate text-sm font-medium"
                    style={{ color: isCurrent ? 'var(--jp-accent-bright)' : 'var(--jp-text-primary)' }}
                  >
                    {track.title}
                  </div>
                  <div className="truncate text-xs text-[var(--jp-text-secondary)]">
                    <span>{track.artist}</span>
                    <span aria-hidden="true" className="mx-1.5 opacity-60">·</span>
                    <span>{track.fileName}</span>
                  </div>
                </button>

                <div className="hidden items-center gap-4 text-xs text-[var(--jp-text-muted)] md:flex shrink-0 tabular-nums">
                  {track.resolution && <span className="font-mono-tabular">{track.resolution}</span>}
                  <span className="w-16 text-right">{formatFileSize(track.sizeBytes)}</span>
                  <span className="font-mono-tabular w-12 text-right">{formatDuration(track.duration)}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track.id)}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10"
                    style={{ color: isFav ? 'var(--jp-accent-bright)' : 'var(--jp-text-muted)' }}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>

                  {track.type === 'audio' && (
                    <button
                      type="button"
                      onClick={() => onAddToQueue(track.id)}
                      title="Add to queue"
                      aria-label="Add to queue"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-muted)] hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
                    >
                      <ListPlus className="h-4 w-4" />
                    </button>
                  )}

                  {playlists.length > 0 && !playlistContextId && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setPlaylistMenuTrackId((prev) => (prev === track.id ? null : track.id))
                        }
                        title="Add to playlist"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-muted)] hover:bg-white/10 hover:text-[var(--jp-text-primary)]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      {playlistMenuTrackId === track.id && (
                        <div
                          className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border p-1 backdrop-blur-xl"
                          style={{ backgroundColor: 'var(--jp-card-bg)', borderColor: 'var(--jp-border)' }}
                        >
                          {playlists.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              onClick={() => {
                                onAddTrackToPlaylist(pl.id, track.id);
                                setPlaylistMenuTrackId(null);
                              }}
                              className="flex w-full items-center truncate rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--jp-text-primary)] hover:bg-white/10"
                            >
                              {pl.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {playlistContextId && (
                    <button
                      type="button"
                      onClick={() => onRemoveTrackFromPlaylist(playlistContextId, track.id)}
                      aria-label="Remove from playlist"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-muted)] hover:bg-red-500/20 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderVideoGrid = (list: MediaTrack[], sourceLabel: string) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((video) => (
        <button
          key={video.id}
          type="button"
          onClick={() => onPlayTrack(video, sourceLabel, list)}
          className="jp-theme-transition group flex flex-col overflow-hidden rounded-2xl border text-left transition-transform hover:-translate-y-0.5"
          style={{
            backgroundColor: 'var(--jp-surface)',
            borderColor: video.id === currentTrackId ? 'var(--jp-accent)' : 'var(--jp-divider)',
          }}
        >
          <div className="relative aspect-video w-full overflow-hidden bg-black">
            {video.artworkUrl ? (
              <img
                src={video.artworkUrl}
                alt={video.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-white/30">
                <Film className="h-10 w-10" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <span className="font-mono-tabular absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
              {formatDuration(video.duration)}
            </span>
          </div>
          <div className="p-3.5">
            <div className="truncate text-sm font-medium text-[var(--jp-text-primary)]">{video.title}</div>
            <div className="mt-1 truncate text-xs text-[var(--jp-text-secondary)]">
              {video.resolution || 'HD'}
              <span aria-hidden="true" className="mx-1.5 opacity-60">·</span>
              {formatFileSize(video.sizeBytes)}
              <span aria-hidden="true" className="mx-1.5 opacity-60">·</span>
              {video.folderName}
            </div>
          </div>
        </button>
      ))}
    </div>
  );

  // HOME
  if (section === 'home') {
    const recentTracks = recentIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is MediaTrack => Boolean(t));

    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Home', 'Your offline music and video library in one workspace.', true)}

        {/* Quick stats row (unboxed editorial divider style) */}
        <div
          className="mb-8 grid grid-cols-2 gap-6 border-y py-5 sm:grid-cols-4"
          style={{ borderColor: 'var(--jp-divider)' }}
        >
          <div>
            <div className="font-display tabular-nums text-2xl font-semibold text-[var(--jp-text-primary)]">
              {music.length}
            </div>
            <div className="text-xs text-[var(--jp-text-muted)]">Music tracks</div>
          </div>
          <div>
            <div className="font-display tabular-nums text-2xl font-semibold text-[var(--jp-text-primary)]">
              {videos.length}
            </div>
            <div className="text-xs text-[var(--jp-text-muted)]">Videos</div>
          </div>
          <div>
            <div className="font-display tabular-nums text-2xl font-semibold text-[var(--jp-text-primary)]">
              {videoFolders.length}
            </div>
            <div className="text-xs text-[var(--jp-text-muted)]">Video folders</div>
          </div>
          <div>
            <div className="font-display tabular-nums text-2xl font-semibold text-[var(--jp-text-primary)]">
              {favoriteIds.length}
            </div>
            <div className="text-xs text-[var(--jp-text-muted)]">Favorites</div>
          </div>
        </div>

        {recentTracks.length > 0 && (
          <section className="mb-8">
            <h2 className="font-display mb-3 text-base font-semibold text-[var(--jp-text-primary)]">
              Continue Listening & Watching
            </h2>
            {renderTrackTable(sortAndFilter(recentTracks).slice(0, 4), 'Recently Played')}
          </section>
        )}

        <section className="mb-8">
          <h2 className="font-display mb-3 text-base font-semibold text-[var(--jp-text-primary)]">
            Featured Videos
          </h2>
          {renderVideoGrid(sortAndFilter(videos).slice(0, 3), 'Videos')}
        </section>

        <section>
          <h2 className="font-display mb-3 text-base font-semibold text-[var(--jp-text-primary)]">
            Music Library
          </h2>
          {renderTrackTable(sortAndFilter(music), 'Music Library')}
        </section>
      </div>
    );
  }

  // VIDEOS
  if (section === 'videos') {
    const filtered = sortAndFilter(videos);
    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Videos', `${videos.length} video files detected · MP4, MKV, AVI, MOV, WebM, WMV, HEVC`)}
        {renderVideoGrid(filtered, 'Videos')}
      </div>
    );
  }

  // MUSIC
  if (section === 'music') {
    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Music', `${music.length} audio tracks · Embedded album art drives dynamic color theming`)}
        {renderTrackTable(sortAndFilter(music), 'Music Library')}
      </div>
    );
  }

  // FOLDERS (Strictly VIDEO-ONLY per requirements)
  if (section === 'folders') {
    const activeFolder = videoFolders.find((f) => f.folder === selectedFolder);
    if (activeFolder) {
      return (
        <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
          <button
            type="button"
            onClick={() => setSelectedFolder(null)}
            className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--jp-text-secondary)] hover:text-[var(--jp-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All video folders
          </button>
          {renderToolbar(activeFolder.folderName, `${activeFolder.items.length} videos · ${activeFolder.folder}`)}
          {renderVideoGrid(sortAndFilter(activeFolder.items), activeFolder.folderName)}
        </div>
      );
    }

    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Folders', 'Video folders only. Select a folder to browse and play its videos.')}
        {videoFolders.length === 0 ? (
          <div
            className="rounded-2xl border py-14 text-center"
            style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'var(--jp-surface)' }}
          >
            <p className="text-sm font-medium text-[var(--jp-text-primary)]">No video folders yet</p>
            <p className="mt-1 text-xs text-[var(--jp-text-muted)]">Add a folder containing video files to browse it here.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videoFolders.map((folder) => (
              <button
                key={folder.folder}
                type="button"
                onClick={() => setSelectedFolder(folder.folder)}
                className="jp-theme-transition flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors hover:bg-white/[0.06]"
                style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
              >
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--jp-accent-muted)', color: 'var(--jp-accent-bright)' }}
                >
                  <Folder className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--jp-text-primary)]">
                    {folder.folderName}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-[var(--jp-text-secondary)]">
                    {folder.items.length} {folder.items.length === 1 ? 'video' : 'videos'} · {folder.folder}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // PLAYLISTS
  if (section === 'playlists') {
    const activePlaylist = playlists.find((p) => p.id === selectedPlaylistId);
    if (activePlaylist) {
      const playlistTracks = activePlaylist.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is MediaTrack => Boolean(t));

      return (
        <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
          <button
            type="button"
            onClick={() => setSelectedPlaylistId(null)}
            className="mb-4 flex items-center gap-1.5 text-xs font-medium text-[var(--jp-text-secondary)] hover:text-[var(--jp-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All playlists
          </button>
          {renderToolbar(activePlaylist.name, `${playlistTracks.length} items · Saved locally`)}
          {renderTrackTable(sortAndFilter(playlistTracks), activePlaylist.name, activePlaylist.id)}
        </div>
      );
    }

    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Playlists', 'Create and manage offline playlists preserved across updates.')}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newPlaylistName.trim()) return;
            onCreatePlaylist(newPlaylistName.trim(), 'Local playlist');
            setNewPlaylistName('');
          }}
          className="mb-6 flex items-center gap-2"
        >
          <input
            type="text"
            value={newPlaylistName}
            onChange={(e) => setNewPlaylistName(e.target.value)}
            placeholder="New playlist name..."
            className="w-64 rounded-xl border bg-transparent px-3.5 py-2 text-sm text-[var(--jp-text-primary)] placeholder:text-[var(--jp-text-muted)] focus:outline-none"
            style={{ borderColor: 'var(--jp-divider)', backgroundColor: 'var(--jp-surface)' }}
          />
          <button
            type="submit"
            className="jp-theme-transition flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            style={{ backgroundColor: 'var(--jp-accent)', color: 'var(--jp-accent-contrast)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Create
          </button>
        </form>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              className="flex items-center justify-between gap-3 rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--jp-surface)', borderColor: 'var(--jp-divider)' }}
            >
              <button
                type="button"
                onClick={() => setSelectedPlaylistId(pl.id)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="truncate text-sm font-semibold text-[var(--jp-text-primary)]">{pl.name}</div>
                <div className="mt-0.5 text-xs text-[var(--jp-text-secondary)]">
                  {pl.trackIds.length} tracks
                </div>
              </button>
              <button
                type="button"
                onClick={() => onDeletePlaylist(pl.id)}
                aria-label={`Delete ${pl.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jp-text-muted)] hover:bg-red-500/20 hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // FAVORITES
  if (section === 'favorites') {
    const favTracks = tracks.filter((t) => favSet.has(t.id));
    return (
      <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
        {renderToolbar('Favorites', `${favTracks.length} liked songs and videos`, true)}
        {renderTrackTable(sortAndFilter(favTracks), 'Liked Songs')}
      </div>
    );
  }

  // RECENTLY PLAYED
  const recentTracks = recentIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is MediaTrack => Boolean(t));

  return (
    <div className="jp-view-enter jp-scroll h-full overflow-y-auto px-6 py-6 lg:px-10">
      {renderToolbar('Recently Played', `${recentTracks.length} recently played items`, true)}
      {renderTrackTable(sortAndFilter(recentTracks), 'Recently Played')}
    </div>
  );
}
