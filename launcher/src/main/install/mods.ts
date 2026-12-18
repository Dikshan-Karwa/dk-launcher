/** Installs mods from Modrinth into one instance folder, checking every file's hash. */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { ModHit } from '../../common/api';
import { inParallel, readJson, request, sha512, writeAtomic, type Fetch } from './files';

export const API = 'https://api.modrinth.com/v2';
export const DOWNLOADS = 'https://cdn.modrinth.com/';
const MANIFEST = 'dk-mods.json';

interface Version {
  id: string;
  project_id: string;
  version_type: 'release' | 'beta' | 'alpha';
  game_versions?: string[];
  files: { url: string; filename: string; primary: boolean; hashes: { sha512: string } }[];
  dependencies: { project_id: string | null; version_id?: string | null; dependency_type: string }[];
}

export interface ModFile {
  /** The Modrinth project, and the name the mod was asked for by. */
  project: string;
  mod: string;
  url: string;
  filename: string;
  sha512: string;
}

export interface Resolved {
  files: ModFile[];
  /** Asked-for mods left out because they, or something they need, have no build for this version. */
  skipped: string[];
  /** Pairs of files whose makers say they do not work together. */
  clashes: [string, string][];
}

function toFile(version: Version, mod: string): ModFile {
  const file = version.files.find((f) => f.primary) ?? version.files[0];
  if (!file) throw new Error(`${mod} has no download.`);
  if (!file.url.startsWith(DOWNLOADS)) throw new Error(`${mod} points to an unexpected download site.`);
  if (basename(file.filename) !== file.filename || !/^[^\\/:*?"<>|]+\.jar$/.test(file.filename)) {
    throw new Error(`${mod} has an unsafe file name.`);
  }
  return { project: version.project_id, mod, url: file.url, filename: file.filename, sha512: file.hashes.sha512 };
}

const forFabric = (minecraft: string) =>
  `loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([minecraft]))}`;

/** Every build of one mod for this version: releases first, newest first. */
export async function modBuilds(fetcher: Fetch, project: string, mod: string, minecraft: string): Promise<ModFile[]> {
  const response = await request(fetcher, `${API}/project/${encodeURIComponent(project)}/version?${forFabric(minecraft)}`);
  const versions = (await response.json()) as Version[];
  const ordered = [...versions.filter((v) => v.version_type === 'release'), ...versions.filter((v) => v.version_type !== 'release')];
  return ordered.map((version) => toFile(version, mod));
}

/** The newest matching release of each mod, plus everything it requires. */
export async function resolveMods(fetcher: Fetch, mods: string[], minecraft: string, parallel = 6): Promise<Resolved> {
  const query = forFabric(minecraft);
  const looked = new Map<string, Version | null>();
  const newest = async (mod: string) => {
    let version = looked.get(mod);
    if (version === undefined) {
      const response = await request(fetcher, `${API}/project/${encodeURIComponent(mod)}/version?${query}`);
      const versions = (await response.json()) as Version[];
      version = versions.find((v) => v.version_type === 'release') ?? versions[0] ?? null;
      looked.set(mod, version);
    }
    return version;
  };

  // Ask about the listed mods together; what they require is asked about below.
  await inParallel([...new Set(mods)], parallel, async (mod) => void (await newest(mod)));

  const picked = new Map<string, { version: Version; name: string }>();
  const pins = new Map<string, string>();
  const skipped: string[] = [];

  for (const root of mods) {
    // A mod is only taken together with everything it needs.
    const tree = new Map<string, { version: Version; name: string }>();
    const needed: [string, string][] = [];
    const queue = [root];
    let complete = true;
    while (queue.length) {
      const mod = queue.shift()!;
      if (picked.has(mod) || tree.has(mod)) continue;
      const version = await newest(mod);
      if (!version) {
        complete = false;
        break;
      }
      if (picked.has(version.project_id) || tree.has(version.project_id)) continue;
      tree.set(version.project_id, { version, name: mod });
      for (const dependency of version.dependencies) {
        if (dependency.dependency_type !== 'required' || !dependency.project_id) continue;
        queue.push(dependency.project_id);
        if (dependency.version_id) needed.push([dependency.project_id, dependency.version_id]);
      }
    }
    if (!complete) {
      skipped.push(root);
      continue;
    }
    for (const [id, entry] of tree) picked.set(id, entry);
    for (const [id, pin] of needed) pins.set(id, pin);
  }

  // Some mods need one exact build of another, which may not be its newest.
  for (const [id, pin] of pins) {
    const entry = picked.get(id);
    if (!entry || entry.version.id === pin) continue;
    const version = (await (await request(fetcher, `${API}/version/${encodeURIComponent(pin)}`)).json()) as Version;
    if (version.project_id === id && version.game_versions?.includes(minecraft)) entry.version = version;
  }

  const files = new Map([...picked].map(([id, { version, name }]) => [id, toFile(version, name)]));
  const clashes: [string, string][] = [];
  for (const [id, { version }] of picked) {
    for (const dependency of version.dependencies) {
      const other = dependency.project_id ? files.get(dependency.project_id) : undefined;
      if (dependency.dependency_type === 'incompatible' && other) clashes.push([files.get(id)!.filename, other.filename]);
    }
  }
  return { files: [...files.values()], skipped, clashes };
}

/** Fabric mods for this version that a player's computer can use. */
export function searchMods(fetcher: Fetch, query: string, minecraft: string): Promise<ModHit[]> {
  const facets = [['project_type:mod'], ['categories:fabric'], [`versions:${minecraft}`], ['client_side:required', 'client_side:optional']];
  return searchProjects(fetcher, facets, query);
}

/** Modrinth's search, the most downloaded first when nothing was typed. */
export async function searchProjects(fetcher: Fetch, facets: string[][], query: string): Promise<ModHit[]> {
  const params = new URLSearchParams({
    query, facets: JSON.stringify(facets), limit: '20', index: query ? 'relevance' : 'downloads',
  });
  const reply = (await (await request(fetcher, `${API}/search?${params}`)).json()) as {
    hits: { project_id: string; title: string; description: string; downloads: number; icon_url: string | null }[];
  };
  return reply.hits.map((hit) => ({
    id: hit.project_id,
    title: hit.title,
    description: hit.description,
    downloads: hit.downloads,
    iconUrl: hit.icon_url?.startsWith(DOWNLOADS) ? hit.icon_url : null,
  }));
}

export async function installMods(
  fetcher: Fetch,
  instanceDir: string,
  files: ModFile[],
  /** Called for files that really are being downloaded. */
  progress: (done: number, total: number) => void,
  parallel = 6,
  /** Files already fetched, by checksum. */
  have = new Map<string, Uint8Array>(),
): Promise<void> {
  const modsDir = join(instanceDir, 'mods');
  const manifest = join(instanceDir, MANIFEST);
  const before = readJson(manifest);
  const previous = Array.isArray(before) ? before.filter((name): name is string => typeof name === 'string') : [];

  // Files already here with the right contents are kept, not downloaded again.
  const missing = files.filter((file) => {
    const target = join(modsDir, file.filename);
    return !existsSync(target) || sha512(readFileSync(target)) !== file.sha512;
  });
  let done = 0;
  if (missing.length) progress(done, missing.length);
  await inParallel(missing, parallel, async (file) => {
    const bytes = have.get(file.sha512) ?? new Uint8Array(await (await request(fetcher, file.url)).arrayBuffer());
    if (sha512(bytes) !== file.sha512) throw new Error(`${file.filename} did not match its checksum, so it was not installed.`);
    writeAtomic(join(modsDir, file.filename), bytes);
    progress(++done, missing.length);
  });

  // Remove only old files that DK Launcher itself installed. The player's own mods stay.
  const wanted = new Set(files.map((f) => f.filename));
  for (const name of previous) {
    if (!wanted.has(name) && basename(name) === name && name.endsWith('.jar')) rmSync(join(modsDir, name), { force: true });
  }
  writeAtomic(manifest, JSON.stringify([...wanted], null, 2));
}
