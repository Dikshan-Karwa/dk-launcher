/** Resource packs and shaders from Modrinth: one zip each, hash-checked, in the instance folder. */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { InstancePacks, ModHit, PackKind } from '../../common/api';
import { readJson, request, sha512, writeAtomic, type Fetch } from './files';
import { API, DOWNLOADS, searchProjects } from './mods';

/** The mod that runs shader packs. */
export const IRIS = { id: 'YL57xq9U', title: 'Iris Shaders' };

const MANIFEST = 'dk-packs.json';

const KINDS: Record<PackKind, { folder: string; loader: string; facets: string[][] }> = {
  resourcepack: { folder: 'resourcepacks', loader: 'minecraft', facets: [] },
  shader: { folder: 'shaderpacks', loader: 'iris', facets: [['categories:iris']] },
};

interface Entry {
  id: string;
  title: string;
  kind: PackKind;
  file: string;
}

interface Version {
  version_type: 'release' | 'beta' | 'alpha';
  files: { url: string; filename: string; primary: boolean; hashes: { sha512: string } }[];
}

const safeZip = (name: string): boolean => basename(name) === name && /^[^\\/:*?"<>|]+\.zip$/i.test(name);

function readEntries(instanceDir: string): Entry[] {
  const data = readJson(join(instanceDir, MANIFEST));
  return Array.isArray(data)
    ? data.filter((e): e is Entry =>
        typeof e?.id === 'string' && typeof e.title === 'string' && Object.hasOwn(KINDS, e.kind)
        && typeof e.file === 'string' && safeZip(e.file))
    : [];
}

const saveEntries = (instanceDir: string, entries: Entry[]): void =>
  writeAtomic(join(instanceDir, MANIFEST), JSON.stringify(entries, null, 2));

export function listPacks(instanceDir: string, kind: PackKind): InstancePacks {
  const folder = join(instanceDir, KINDS[kind].folder);
  const installed = readEntries(instanceDir).filter((e) => e.kind === kind && existsSync(join(folder, e.file)));
  const ours = new Set(installed.map((e) => e.file));
  const other = existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true })
        .filter((item) => !ours.has(item.name) && (item.isDirectory() || /\.zip$/i.test(item.name)))
        .map((item) => item.name)
    : [];
  return { installed: installed.map(({ id, title }) => ({ id, title })), other };
}

export const searchPacks = (fetcher: Fetch, kind: PackKind, query: string, minecraft: string): Promise<ModHit[]> =>
  searchProjects(fetcher, [[`project_type:${kind}`], [`versions:${minecraft}`], ...KINDS[kind].facets], query);

export async function addPack(
  fetcher: Fetch,
  instanceDir: string,
  kind: PackKind,
  minecraft: string,
  pack: { id: string; title: string },
): Promise<InstancePacks> {
  const { folder, loader } = KINDS[kind];
  const query = `loaders=${encodeURIComponent(JSON.stringify([loader]))}&game_versions=${encodeURIComponent(JSON.stringify([minecraft]))}`;
  const versions = (await (await request(fetcher, `${API}/project/${encodeURIComponent(pack.id)}/version?${query}`)).json()) as Version[];
  const version = versions.find((v) => v.version_type === 'release') ?? versions[0];
  const file = version?.files.find((f) => f.primary) ?? version?.files[0];
  if (!file) throw new Error(`${pack.title} has no build for Minecraft ${minecraft}.`);
  if (!file.url.startsWith(DOWNLOADS)) throw new Error(`${pack.title} points to an unexpected download site.`);
  if (!safeZip(file.filename)) throw new Error(`${pack.title} has an unsafe file name.`);

  const target = join(instanceDir, folder, file.filename);
  const entries = readEntries(instanceDir);
  const owner = entries.find((e) => e.kind === kind && e.file === file.filename);
  const same = existsSync(target) && sha512(readFileSync(target)) === file.hashes.sha512;
  // A file the player put there themselves is never overwritten.
  if (existsSync(target) && !same && owner?.id !== pack.id) {
    throw new Error(`A different file called ${file.filename} is already in your ${folder} folder, so nothing was changed.`);
  }
  if (!same) {
    const bytes = new Uint8Array(await (await request(fetcher, file.url)).arrayBuffer());
    if (sha512(bytes) !== file.hashes.sha512) throw new Error(`${file.filename} did not match its checksum, so it was not installed.`);
    writeAtomic(target, bytes);
  }

  for (const old of entries) {
    if (old.kind === kind && old.id === pack.id && old.file !== file.filename) rmSync(join(instanceDir, folder, old.file), { force: true });
  }
  const others = entries.filter((e) => !(e.kind === kind && (e.id === pack.id || e.file === file.filename)));
  saveEntries(instanceDir, [...others, { id: pack.id, title: pack.title, kind, file: file.filename }]);
  return listPacks(instanceDir, kind);
}

export function removePack(instanceDir: string, kind: PackKind, id: string): InstancePacks {
  const entries = readEntries(instanceDir);
  const mine = (e: Entry) => e.kind === kind && e.id === id;
  for (const entry of entries.filter(mine)) rmSync(join(instanceDir, KINDS[kind].folder, entry.file), { force: true });
  saveEntries(instanceDir, entries.filter((e) => !mine(e)));
  return listPacks(instanceDir, kind);
}
