/**
 * Downloads the Java that Mojang provides for each game version, the same files the official
 * launcher uses, from Mojang's own servers. No Electron imports, so it can be tested on its own.
 *
 * Layout: <runtimeDir>/<component>/bin/javaw.exe, with a small ".dk-runtime" file that remembers which
 * Mojang package is installed there.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, normalize, sep } from 'node:path';
import { type Fetch, inParallel, request, writeAtomic } from '../install/files';

export const RUNTIME_INDEX_URL =
  'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';

const MARKER = '.dk-runtime';

interface Package {
  sha1: string;
  size: number;
  url: string;
}

interface ManifestEntry {
  type: string;
  downloads?: { raw?: Package };
}

type RuntimeIndex = Record<string, Record<string, Array<{ manifest: Package }> | undefined> | undefined>;

/** Mojang's name for this PC's kind of Windows, or null when there is no runtime for it. */
export function runtimePlatform(arch: string, os: string = process.platform): string | null {
  if (os !== 'win32') return null;
  if (arch === 'x64') return 'windows-x64';
  if (arch === 'arm64') return 'windows-arm64';
  if (arch === 'ia32') return 'windows-x86';
  return null;
}

/** Which Mojang package to use when the version file does not name one (very old versions). */
export function fallbackComponent(major: number | undefined): string {
  if (!major || major <= 8) return 'jre-legacy';
  if (major <= 16) return 'java-runtime-alpha';
  if (major <= 17) return 'java-runtime-gamma';
  if (major <= 21) return 'java-runtime-delta';
  return 'java-runtime-epsilon';
}

export function pickPackage(index: unknown, platform: string, component: string): Package | null {
  const list = (index as RuntimeIndex | null)?.[platform]?.[component];
  const manifest = Array.isArray(list) ? list[0]?.manifest : undefined;
  return validPackage(manifest) ? manifest : null;
}

function validPackage(value: unknown): value is Package {
  const item = value as Partial<Package> | null | undefined;
  return (
    typeof item?.sha1 === 'string' &&
    /^[0-9a-f]{40}$/.test(item.sha1) &&
    typeof item.size === 'number' &&
    typeof item.url === 'string' &&
    item.url.startsWith('https://')
  );
}

/** A path from the manifest, only if it stays inside the folder it is going into. */
export function safeInside(root: string, relative: string): string | null {
  if (!relative || isAbsolute(relative) || /^[a-zA-Z]:/.test(relative) || relative.includes('\0')) return null;
  const target = normalize(join(root, relative));
  return target === root || target.startsWith(root + sep) ? target : null;
}

/** The Java number in what `java -version` prints: "21.0.11" is 21, and the old "1.8.0_345" is 8. */
export function parseJavaMajor(output: string): number | null {
  const match = /version "(\d+)(?:\.(\d+))?/.exec(output);
  if (!match) return null;
  const first = Number(match[1]);
  return first === 1 && match[2] !== undefined ? Number(match[2]) : first;
}

/** Asks a Java which number it is. Null if it does not start or answers with something odd. */
export function javaMajorOf(javaPath: string): Promise<number | null> {
  const exe = /^javaw\.exe$/i.test(basename(javaPath)) ? join(dirname(javaPath), 'java.exe') : javaPath;
  return new Promise((resolve) => {
    execFile(exe, ['-version'], { timeout: 15_000, windowsHide: true }, (_error, stdout, stderr) => {
      resolve(parseJavaMajor(`${stderr}\n${stdout}`));
    });
  });
}

/**
 * Your own Java is used only for a Minecraft version that needs exactly that Java. Otherwise the answer
 * is null and the caller uses the Java Mojang provides for the version. So someone with a Java 21 chosen
 * can still play 26.x, which needs Java 25, with nothing to change.
 */
export async function ownJavaFor(
  chosen: string | null,
  required: number | undefined,
  detect: (path: string) => Promise<number | null> = javaMajorOf,
): Promise<{ path: string | null; note?: string }> {
  if (!chosen) return { path: null };
  if (!required) return { path: chosen };
  const major = await detect(chosen);
  if (major === required) return { path: chosen };
  const had = major === null ? 'The Java you chose did not answer' : `The Java you chose is Java ${major}`;
  return { path: null, note: `${had}, but this Minecraft version needs Java ${required}. Using the Java from Mojang instead.` };
}

export function javawIn(runtimeDir: string, component: string): string {
  return join(runtimeDir, component, 'bin', 'javaw.exe');
}

const sha1Of = (data: Uint8Array): string => createHash('sha1').update(data).digest('hex');

function alreadyThere(path: string, expected: Package): boolean {
  try {
    return statSync(path).size === expected.size && sha1Of(readFileSync(path)) === expected.sha1;
  } catch {
    return false;
  }
}

export interface EnsureJavaOptions {
  fetcher: Fetch;
  runtimeDir: string;
  component: string;
  platform: string;
  concurrency?: number;
  onProgress?: (message: string) => void;
}

/**
 * Makes sure the Java for this component is installed and returns the path of its javaw.exe.
 * With no connection, an earlier install is used as it is.
 */
export async function ensureJavaRuntime(options: EnsureJavaOptions): Promise<string> {
  const { fetcher, runtimeDir, component, platform, onProgress } = options;
  const dir = join(runtimeDir, component);
  const javaw = javawIn(runtimeDir, component);
  const marker = join(dir, MARKER);

  let manifest: Package;
  let entries: Record<string, ManifestEntry>;
  try {
    const index: unknown = await (await request(fetcher, RUNTIME_INDEX_URL)).json();
    const wanted = pickPackage(index, platform, component);
    if (!wanted) throw new Error(`Mojang has no Java "${component}" for ${platform}.`);
    manifest = wanted;
    if (existsSync(javaw) && existsSync(marker) && readFileSync(marker, 'utf8').trim() === manifest.sha1) {
      return javaw;
    }
    onProgress?.('Getting the Java list from Mojang...');
    const body = Buffer.from(await (await request(fetcher, manifest.url)).arrayBuffer());
    if (body.length !== manifest.size || sha1Of(body) !== manifest.sha1) {
      throw new Error('Mojang\'s Java list did not match its checksum. Try again later.');
    }
    entries = (JSON.parse(body.toString('utf8')) as { files?: Record<string, ManifestEntry> }).files ?? {};
  } catch (error) {
    if (existsSync(javaw)) return javaw; // Offline, or Mojang is down: use what is already installed.
    throw error;
  }

  mkdirSync(dir, { recursive: true });
  const jobs: Array<{ path: string; file: Package }> = [];
  for (const [relative, entry] of Object.entries(entries)) {
    const path = safeInside(dir, relative);
    if (!path) throw new Error(`Mojang's Java list has an odd path (${relative}). Nothing was installed.`);
    if (entry.type === 'directory') {
      mkdirSync(path, { recursive: true });
    } else if (entry.type === 'file') {
      const raw = entry.downloads?.raw;
      if (!validPackage(raw)) throw new Error(`Mojang's Java list is missing a download for ${relative}.`);
      jobs.push({ path, file: raw });
    }
  }

  let done = 0;
  await inParallel(jobs, options.concurrency ?? 6, async ({ path, file }) => {
    if (!alreadyThere(path, file)) {
      const data = Buffer.from(await (await request(fetcher, file.url)).arrayBuffer());
      if (data.length !== file.size || sha1Of(data) !== file.sha1) {
        throw new Error(`A Java file did not match its checksum (${path.slice(dir.length + 1)}). Try again.`);
      }
      writeAtomic(path, data);
    }
    done += 1;
    if (done % 20 === 0 || done === jobs.length) onProgress?.(`Downloading Java (${done} of ${jobs.length} files)...`);
  });

  if (!existsSync(javaw)) throw new Error(`Java was downloaded but ${javaw} is missing.`);
  mkdirSync(dirname(marker), { recursive: true });
  writeFileSync(marker, manifest.sha1);
  return javaw;
}
