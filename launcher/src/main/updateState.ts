import type { UpdateStatus } from '../common/api';

/**
 * Turns an updater failure into a status. No release yet (or no connection) is normal, so it
 * is not shown as a problem. Imports nothing from Electron, so tests can load it.
 */
export function statusFromError(error: unknown): UpdateStatus {
  const message = error instanceof Error ? error.message : String(error);
  // The repository has no release (or no latest.yml in it) yet.
  if (/404|unable to find latest|cannot find latest|no published versions/i.test(message)) {
    return { state: 'none' };
  }
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ERR_INTERNET|ERR_NETWORK|ERR_CONNECTION|net::/i.test(message)) {
    return { state: 'error', message: 'Could not reach the update server. Check your internet connection.' };
  }
  return { state: 'error', message: 'Could not check for updates. The launcher log has the details.' };
}

/** A whole percent between 0 and 100, whatever the updater reports. */
export function wholePercent(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}
