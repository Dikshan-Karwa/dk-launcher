import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Fetch, writeAtomic } from '../install/files';
import { log } from '../log';
import { buildLaunchCommand, type Account } from './launchArgs';
import { libraryFiles, mergeVersions, parseVersion, type Platform, type Version } from './versionJson';

export interface RunGameOptions {
  fetcher: Fetch;
  javaPath: string;
  rootDir: string;
  gameDir: string;
  nativesDir: string;
  versionId: string;
  ramMb: number;
  account: Account;
  platform: Platform;
  launcherName: string;
  launcherVersion: string;
  concurrency?: number;
  onProgress?: (message: string) => void;
  onExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
}

interface AssetIndexEntry {
  hash?: string;
  size?: number;
}

interface AssetIndexFile {
  objects?: Record<string, AssetIndexEntry>;
}

export function loadMergedVersion(rootDir: string, versionId: string): Version {
  const childPath = join(rootDir, 'versions', versionId, `${versionId}.json`);
  if (!existsSync(childPath)) {
    throw new Error(`Missing local version file for ${versionId}. Connect to the internet once to install it.`);
  }
  const child = parseVersion(readFileSync(childPath, 'utf8'));
  if (!child.inheritsFrom) return child;

  const parentPath = join(rootDir, 'versions', child.inheritsFrom, `${child.inheritsFrom}.json`);
  if (!existsSync(parentPath)) {
    throw new Error(`Missing base version file for ${child.inheritsFrom}. Connect to the internet once to install it.`);
  }
  const parent = parseVersion(readFileSync(parentPath, 'utf8'));
  return mergeVersions(parent, child);
}

async function downloadArtifact(fetcher: Fetch, url: string | undefined, destPath: string): Promise<boolean> {
  if (!url) return false;
  try {
    const res = await fetcher(url);
    if (!res.ok) return false;
    const data = Buffer.from(await res.arrayBuffer());
    writeAtomic(destPath, data);
    return existsSync(destPath);
  } catch {
    return false;
  }
}

async function runPool<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  const count = Math.max(1, Math.min(limit, items.length || 1));
  let cursor = 0;
  const workers = Array.from({ length: count }, async () => {
    while (cursor < items.length) {
      const current = items[cursor++];
      await task(current);
    }
  });
  await Promise.all(workers);
}

async function ensureMissingAssetObjects(
  fetcher: Fetch,
  rootDir: string,
  assetIndexPath: string,
  concurrency: number,
  onProgress?: (message: string) => void,
): Promise<void> {
  if (!existsSync(assetIndexPath)) return;

  let parsed: AssetIndexFile;
  try {
    parsed = JSON.parse(readFileSync(assetIndexPath, 'utf8')) as AssetIndexFile;
  } catch {
    return;
  }

  const objects = parsed.objects ?? {};
  const hashes = Array.from(
    new Set(
      Object.values(objects)
        .map((entry) => entry?.hash?.toLowerCase())
        .filter((hash): hash is string => typeof hash === 'string' && /^[0-9a-f]{40}$/.test(hash)),
    ),
  );

  const objectsDir = join(rootDir, 'assets', 'objects');
  const missing = hashes.filter((hash) => !existsSync(join(objectsDir, hash.slice(0, 2), hash)));
  if (missing.length === 0) return;

  let completed = 0;
  const total = missing.length;
  onProgress?.(`Downloading ${total} missing asset files...`);

  await runPool(missing, concurrency, async (hash) => {
    const prefix = hash.slice(0, 2);
    const destPath = join(objectsDir, prefix, hash);
    if (existsSync(destPath)) return;

    const url = `https://resources.download.minecraft.net/${prefix}/${hash}`;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const ok = await downloadArtifact(fetcher, url, destPath);
      if (ok) {
        completed++;
        if (completed === total || completed % 25 === 0) {
          onProgress?.(`Downloading assets (${completed}/${total})...`);
        }
        return;
      }
    }
    log('error', `Failed to download asset object ${hash} from ${url}`);
  });
}

async function assertLocalFiles(
  fetcher: Fetch,
  rootDir: string,
  nativesDir: string,
  version: Version,
  platform: Platform,
  concurrency: number,
  onProgress?: (message: string) => void,
): Promise<void> {
  const clientJar = join(rootDir, 'versions', version.jar, `${version.jar}.jar`);
  if (!existsSync(clientJar)) {
    onProgress?.(`Downloading client jar (${version.jar}.jar)...`);
    const downloaded = await downloadArtifact(fetcher, version.clientDownload?.url, clientJar);
    if (!downloaded) {
      throw new Error(`Missing client jar (${version.jar}.jar). Connect to the internet once before playing offline.`);
    }
  }

  for (const lib of libraryFiles(version, platform)) {
    const libPath = join(rootDir, 'libraries', lib.path);
    if (!existsSync(libPath)) {
      onProgress?.(`Downloading library ${lib.name}...`);
      const downloaded = await downloadArtifact(fetcher, lib.url, libPath);
      if (!downloaded) {
        throw new Error(`Missing library ${lib.name}. Connect to the internet once before playing offline.`);
      }
    }
  }

  const indexId = version.assetIndex?.id ?? version.assets ?? version.jar;
  const assetIndex = join(rootDir, 'assets', 'indexes', `${indexId}.json`);
  if (!existsSync(assetIndex)) {
    onProgress?.(`Downloading asset index (${indexId}.json)...`);
    const downloaded = await downloadArtifact(fetcher, version.assetIndex?.url, assetIndex);
    if (!downloaded) {
      throw new Error(`Missing asset index (${indexId}.json). Connect to the internet once before playing offline.`);
    }
  }

  await ensureMissingAssetObjects(fetcher, rootDir, assetIndex, concurrency, onProgress);

  mkdirSync(nativesDir, { recursive: true });
}

export async function spawnMinecraft(options: RunGameOptions) {
  if (!existsSync(options.javaPath)) {
    throw new Error(`Java executable not found at ${options.javaPath}.`);
  }
  mkdirSync(options.gameDir, { recursive: true });

  const version = loadMergedVersion(options.rootDir, options.versionId);
  await assertLocalFiles(
    options.fetcher,
    options.rootDir,
    options.nativesDir,
    version,
    options.platform,
    options.concurrency ?? 8,
    options.onProgress,
  );

  const { args } = buildLaunchCommand({
    version,
    platform: options.platform,
    account: options.account,
    rootDir: options.rootDir,
    gameDir: options.gameDir,
    nativesDir: options.nativesDir,
    ramMb: options.ramMb,
    launcherName: options.launcherName,
    launcherVersion: options.launcherVersion,
  });

  const child = spawn(options.javaPath, args, {
    cwd: options.gameDir,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout?.on('data', (chunk: Buffer) => {
    for (const line of chunk.toString('utf8').split(/\r?\n/)) {
      if (line.trim()) log('info', `[mc] ${line}`);
    }
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    for (const line of chunk.toString('utf8').split(/\r?\n/)) {
      if (line.trim()) log('error', `[mc] ${line}`);
    }
  });
  child.on('error', (err) => {
    log('error', `Failed to start Java process: ${err.message}`);
  });
  child.on('exit', (code, signal) => {
    log('info', `Minecraft exited (code=${code ?? 'null'}, signal=${signal ?? 'null'})`);
    options.onExit?.(code, signal);
  });

  return child;
}