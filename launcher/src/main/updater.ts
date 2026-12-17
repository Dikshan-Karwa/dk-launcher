import { app, BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { UpdateStatus } from '../common/api';
import { log } from './log';
import { statusFromError, wholePercent } from './updateState';

// Updates come from our download address (the Worker in download/), listed under "build.publish" in
// package.json. It serves the files of the newest GitHub release.
const FIRST_CHECK_MS = 20_000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

let status: UpdateStatus = { state: 'idle' };
let busy = false;

function set(next: UpdateStatus): void {
  status = next;
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send('update:changed', status);
}

export const updateStatus = (): UpdateStatus => status;

/** Only the installed app updates itself; a copy run from source does not. */
const enabled = (): boolean => app.isPackaged && process.env['DK_NO_UPDATE'] !== '1';

export async function checkForUpdates(): Promise<UpdateStatus> {
  if (!enabled()) return status;
  // Never start over while a check or download runs, or after an update is already ready.
  if (busy || status.state === 'ready') return status;
  busy = true;
  set({ state: 'checking' });
  try {
    const result = await autoUpdater.checkForUpdates();
    // "No newer version" is reported through the update-not-available event.
    if (!result?.isUpdateAvailable && status.state === 'checking') set({ state: 'none' });
  } catch (error) {
    log('info', `update check: ${error instanceof Error ? error.message : String(error)}`);
    set(statusFromError(error));
  } finally {
    busy = false;
  }
  return status;
}

/** Closes the launcher, installs the downloaded update quietly and starts the new version. */
export function installUpdate(): void {
  if (status.state !== 'ready') return;
  log('info', 'Installing the downloaded update');
  autoUpdater.quitAndInstall(true, true);
}

export function startUpdates(): void {
  if (!enabled()) {
    status = { state: 'off' };
    return;
  }
  autoUpdater.autoDownload = true;
  // A downloaded update is also installed when the launcher is quit from the tray.
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('update-available', (info) => set({ state: 'downloading', percent: 0, version: info.version }));
  autoUpdater.on('download-progress', (progress) => {
    const version = status.state === 'downloading' ? status.version : '';
    set({ state: 'downloading', percent: wholePercent(progress.percent), version });
  });
  autoUpdater.on('update-not-available', () => set({ state: 'none' }));
  autoUpdater.on('update-downloaded', (info) => {
    log('info', `Update ${info.version} downloaded`);
    set({ state: 'ready', version: info.version });
  });
  autoUpdater.on('error', (error) => {
    log('info', `updater: ${error.message}`);
    set(statusFromError(error));
  });
  setTimeout(() => void checkForUpdates(), FIRST_CHECK_MS);
  setInterval(() => void checkForUpdates(), CHECK_EVERY_MS);
}
