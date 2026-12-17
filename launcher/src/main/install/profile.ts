/** Adds Fabric and our profiles to the official Minecraft Launcher, the way Fabric's installer does. */
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, request, writeAtomic, type Fetch } from './files';

/** The launcher keeps one of these, depending on where it was installed from. */
const PROFILE_FILES = ['launcher_profiles.json', 'launcher_profiles_microsoft_store.json'];
const PREFIX = 'dklauncher-';

export interface ProfileInstance {
  id: string;
  name: string;
  gameDir: string;
}

export function fabricVersionId(minecraft: string, loader: string): string {
  return `fabric-loader-${loader}-${minecraft}`;
}

export async function installFabricVersion(fetcher: Fetch, mcDir: string, minecraft: string, loader: string): Promise<string> {
  const id = fabricVersionId(minecraft, loader);
  const file = join(mcDir, 'versions', id, `${id}.json`);
  if (existsSync(file)) return id;
  const url = `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(minecraft)}/${encodeURIComponent(loader)}/profile/json`;
  const profile = (await (await request(fetcher, url)).json()) as { id?: string; inheritsFrom?: string };
  if (profile.id !== id || profile.inheritsFrom !== minecraft) throw new Error('Fabric sent an unexpected version file.');
  writeAtomic(file, JSON.stringify(profile, null, 2));
  return id;
}

export function hasLauncherProfiles(mcDir: string): boolean {
  return PROFILE_FILES.some((name) => existsSync(join(mcDir, name)));
}

export function writeProfiles(options: {
  mcDir: string;
  versionId: string;
  selected: ProfileInstance;
  /** Ids of every instance that still exists, so profiles of deleted ones are removed. */
  allIds: string[];
  ramMb: number;
  javaPath: string | null;
  now?: Date;
}): string {
  const { mcDir, versionId, selected, allIds, ramMb, javaPath } = options;
  const now = (options.now ?? new Date()).toISOString();
  const name = `DK - ${selected.name}`;
  const keep = new Set(allIds.map((id) => PREFIX + id));

  for (const fileName of PROFILE_FILES) {
    const path = join(mcDir, fileName);
    if (!existsSync(path)) continue;

    let data: { profiles?: Record<string, Record<string, unknown>> };
    try {
      data = readJson(path) as typeof data;
    } catch (error) {
      throw new Error(`${fileName} is damaged, so it was left unchanged.`, { cause: error });
    }
    if (!data || typeof data !== 'object') throw new Error(`${fileName} is damaged, so it was left unchanged.`);

    // Keep a copy of the file as it was before DK Launcher first touched it.
    const backup = `${path}.dk-backup`;
    if (!existsSync(backup)) copyFileSync(path, backup);

    const profiles = data.profiles ?? {};
    for (const key of Object.keys(profiles)) {
      if (key.startsWith(PREFIX) && !keep.has(key)) delete profiles[key];
    }
    const key = PREFIX + selected.id;
    const profile: Record<string, unknown> = {
      created: now,
      icon: 'TNT',
      ...profiles[key],
      name,
      type: 'custom',
      lastUsed: now,
      lastVersionId: versionId,
      gameDir: selected.gameDir,
      javaArgs: `-Xmx${ramMb}M`,
    };
    if (javaPath) profile.javaDir = javaPath;
    else delete profile.javaDir;
    profiles[key] = profile;
    data.profiles = profiles;
    writeAtomic(path, JSON.stringify(data, null, 2));
  }
  return name;
}
