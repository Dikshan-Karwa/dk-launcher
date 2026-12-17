/** Finds the official Minecraft Launcher on Windows. */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const LAUNCHER_DOWNLOAD_PAGE = 'https://www.minecraft.net/en-us/download';

export type OfficialLauncher = { kind: 'store'; appId: string } | { kind: 'exe'; path: string };

export async function findOfficialLauncher(): Promise<OfficialLauncher | null> {
  // Ask Windows for the Store or Xbox app by its Start menu name.
  try {
    const { stdout } = await run('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "(Get-StartApps | Where-Object { $_.Name -eq 'Minecraft Launcher' } | Select-Object -First 1).AppID",
    ], { windowsHide: true, timeout: 20_000 });
    const appId = stdout.trim();
    if (/^[\w.!-]+$/.test(appId)) return { kind: 'store', appId };
  } catch {
    // Fall through to the classic installer's location.
  }
  const classic = join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Minecraft Launcher', 'MinecraftLauncher.exe');
  return existsSync(classic) ? { kind: 'exe', path: classic } : null;
}

export async function isLauncherRunning(): Promise<boolean> {
  try {
    const { stdout } = await run('tasklist.exe', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 });
    return /^"(Minecraft|MinecraftLauncher)\.exe"/im.test(stdout);
  } catch {
    return false;
  }
}
