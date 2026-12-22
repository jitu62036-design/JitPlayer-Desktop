/**
 * GitHub Releases Update Checker for JitPlayer Windows
 * Only queries the configured Windows repository (or build-time VITE_GITHUB_REPO).
 * Never hardcodes or queries any Android JitPlayer repository.
 */

import type { UpdateCheckResult } from '../types/media';
import { APP_VERSION, getElectronApi } from './electronBridge';

const REPO_PATTERN = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;

export function getBuildTimeRepo(): string {
  const fromEnv = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GITHUB_REPO;
  return typeof fromEnv === 'string' && REPO_PATTERN.test(fromEnv.trim()) ? fromEnv.trim() : '';
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function checkForUpdates(repoOverride?: string): Promise<UpdateCheckResult> {
  const repo = (repoOverride || getBuildTimeRepo()).trim();
  if (!repo) {
    return {
      status: 'unconfigured',
      currentVersion: APP_VERSION,
      errorMessage: 'No Windows GitHub repository is configured yet. Set owner/repository in Settings after syncing this project.',
    };
  }
  if (!REPO_PATTERN.test(repo)) {
    return {
      status: 'error',
      currentVersion: APP_VERSION,
      repository: repo,
      errorMessage: 'Repository must use the format owner/repository (for example: username/jitplayer-windows).',
    };
  }

  try {
    const api = getElectronApi();
    if (api) {
      const res = await api.updater.check(repo);
      if (res.status === 'no-release') {
        return { status: 'no-release', currentVersion: res.currentVersion, repository: repo };
      }
      if (!res.latestVersion) {
        return { status: 'up-to-date', currentVersion: res.currentVersion, repository: repo };
      }
      const hasUpdate = compareSemver(res.latestVersion, res.currentVersion) > 0;
      return {
        status: hasUpdate ? 'update-available' : 'up-to-date',
        currentVersion: res.currentVersion,
        latestVersion: res.latestVersion,
        releaseName: res.releaseName,
        releaseNotes: res.releaseNotes,
        publishedAt: res.publishedAt,
        htmlUrl: res.htmlUrl,
        downloadUrl: res.downloadUrl,
        repository: repo,
      };
    }

    // Browser preview fetch directly to GitHub Releases API (public HTTPS endpoint)
    const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (response.status === 404) {
      return { status: 'no-release', currentVersion: APP_VERSION, repository: repo };
    }
    if (!response.ok) {
      return {
        status: 'error',
        currentVersion: APP_VERSION,
        repository: repo,
        errorMessage: `GitHub API returned HTTP ${response.status}.`,
      };
    }
    const data = await response.json();
    const latestVersion = String(data.tag_name || '').replace(/^v/i, '');
    const asset = Array.isArray(data.assets)
      ? data.assets.find((a: { name?: string }) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.exe'))
      : null;

    const hasUpdate = latestVersion && compareSemver(latestVersion, APP_VERSION) > 0;
    return {
      status: hasUpdate ? 'update-available' : 'up-to-date',
      currentVersion: APP_VERSION,
      latestVersion,
      releaseName: data.name || data.tag_name || 'Latest Release',
      releaseNotes: data.body || '',
      publishedAt: data.published_at || null,
      htmlUrl: typeof data.html_url === 'string' && data.html_url.startsWith('https://') ? data.html_url : null,
      downloadUrl:
        asset && typeof asset.browser_download_url === 'string' && asset.browser_download_url.startsWith('https://')
          ? asset.browser_download_url
          : null,
      repository: repo,
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion: APP_VERSION,
      repository: repo,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach GitHub Releases while offline.',
    };
  }
}
