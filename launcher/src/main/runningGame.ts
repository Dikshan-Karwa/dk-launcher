/** Notices a DK Launcher instance running, from the Java process's own command line. No Electron imports. */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface WatchedInstance {
  id: string;
  dir: string;
  label: string;
}

const tidy = (text: string) => text.toLowerCase().replaceAll('/', '\\').replaceAll('"', '');

/** The instance whose folder this command line starts the game in. */
export function matchInstance(commandLine: string, instances: WatchedInstance[]): WatchedInstance | null {
  const line = tidy(commandLine);
  return instances.find((instance) => line.includes(tidy(instance.dir))) ?? null;
}

/** Endings that only mean something inside a home or office network. */
const LOCAL_ENDINGS = ['localhost', 'local', 'localdomain', 'lan', 'home', 'internal', 'intranet', 'corp', 'test', 'invalid', 'example', 'arpa'];

/**
 * The address as it may be shown to others: a domain name without its port. Anything else,
 * including every bare IP address, gives null and is never shown.
 */
export function publicServer(address: string): string | null {
  const match = /^([^:]+)(?::\d{1,5})?$/.exec(address.trim().toLowerCase());
  const host = match?.[1].replace(/\.$/, '') ?? '';
  const labels = host.split('.');
  if (host.length > 100 || labels.length < 2 || !labels.every((label) => /^[a-z0-9_-]{1,63}$/.test(label))) return null;
  const ending = labels[labels.length - 1];
  // A domain's ending is letters, so this also refuses IP addresses.
  if (!/^([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(ending) || LOCAL_ENDINGS.includes(ending)) return null;
  // Home routers use this name on the local network.
  if (host === 'fritz.box' || host.endsWith('.fritz.box')) return null;
  return host;
}

/** The server our in-game mod says this instance is on, if it may be shown. */
export function readServer(instanceDir: string): string | null {
  try {
    return publicServer(readFileSync(join(instanceDir, 'dk-server.txt'), 'utf8'));
  } catch {
    return null; // Not on a server, or a version without our mod.
  }
}

async function javaPids(): Promise<number[]> {
  const { stdout } = await run('tasklist.exe', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 });
  return [...stdout.matchAll(/^"javaw?\.exe","(\d+)"/gim)].map((match) => Number(match[1]));
}

interface JavaProcess {
  pid: number;
  commandLine: string;
  startedAt: number;
}

async function describe(pids: number[]): Promise<JavaProcess[]> {
  const filter = pids.map((pid) => `ProcessId=${pid}`).join(' OR ');
  const { stdout } = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    `[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter '${filter}' | Select-Object ProcessId,CommandLine,@{n='Started';e={([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds()}} | ConvertTo-Json -Compress`,
  ], { windowsHide: true, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 });
  if (!stdout.trim()) return [];
  type Row = { ProcessId: number; CommandLine: string | null; Started: number | null };
  return [JSON.parse(stdout) as Row | Row[]].flat().map((row) => ({
    pid: row.ProcessId, commandLine: row.CommandLine ?? '', startedAt: row.Started ?? Date.now(),
  }));
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0); // Signal 0 only asks whether the process exists.
    return true;
  } catch {
    return false;
  }
};

export interface Game {
  pid: number;
  instanceId: string;
  dir: string;
  label: string;
  since: number;
}

/**
 * Cheap on purpose, because it runs while someone is playing: a known game is only checked for
 * still existing, and each other Java program is read once.
 */
export function gameWatcher() {
  const games = new Map<number, Game>();
  const others = new Set<number>();
  const add = (pid: number, instance: WatchedInstance, since: number) =>
    games.set(pid, { pid, instanceId: instance.id, dir: instance.dir, label: instance.label, since });
  /** Without looking for new games. */
  const current = (): Game[] => {
    for (const pid of games.keys()) if (!alive(pid)) games.delete(pid);
    return [...games.values()];
  };
  const scan = async (instances: WatchedInstance[]): Promise<Game[]> => {
    current();
    if (process.platform !== 'win32') return current();
    const pids = await javaPids();
    for (const pid of others) if (!pids.includes(pid)) others.delete(pid);
    const unread = pids.filter((pid) => !others.has(pid) && !games.has(pid));
    for (const { pid, commandLine, startedAt } of unread.length ? await describe(unread) : []) {
      const instance = matchInstance(commandLine, instances);
      if (instance) add(pid, instance, startedAt);
      else others.add(pid);
    }
    return current();
  };
  return { add, current, scan };
}

/**
 * Closes a game. Without force it asks the window to close, so the game saves first;
 * force ends it at once and anything unsaved is lost.
 */
export async function stopProcess(pid: number, force: boolean): Promise<void> {
  await run('taskkill.exe', ['/PID', String(pid), ...(force ? ['/F'] : [])], { windowsHide: true, timeout: 20_000 });
}
