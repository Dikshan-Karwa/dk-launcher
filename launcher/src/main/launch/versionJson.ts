/**
 * Reads Minecraft version files: Mojang's <version>.json and loader profiles (Fabric) that
 * build on one through "inheritsFrom". Covers the format used since 1.13, and the older
 * single "minecraftArguments" string.
 */

export interface Rule {
  action: 'allow' | 'disallow';
  os?: { name?: string; arch?: string; version?: string };
  features?: Record<string, boolean>;
}

export type Argument = string | { rules: Rule[]; value: string | string[] };

export interface Download {
  url: string;
  sha1?: string;
  size?: number;
  path?: string;
}

export interface Library {
  name: string;
  rules?: Rule[];
  /** Maven repository, used when there is no "downloads" block (Fabric). */
  url?: string;
  downloads?: { artifact?: Download };
}

export interface Version {
  id: string;
  inheritsFrom?: string;
  /** Which version's game jar to run; set by merging. */
  jar: string;
  type: string;
  mainClass: string;
  assets?: string;
  assetIndex?: Download & { id: string; totalSize?: number };
  javaMajorVersion?: number;
  /** Mojang's name for the Java this version wants, for example java-runtime-delta. */
  javaComponent?: string;
  clientDownload?: Download;
  logging?: { argument: string; file: Download & { id: string } };
  libraries: Library[];
  gameArguments: Argument[];
  jvmArguments: Argument[];
}

export interface Platform {
  os: 'windows' | 'osx' | 'linux';
  /** Node's process.arch. */
  arch: string;
  osVersion: string;
}

export interface LibraryFile {
  name: string;
  /** Relative to the libraries folder, with forward slashes. */
  path: string;
  url: string;
  sha1?: string;
  size?: number;
}

type Json = Record<string, unknown>;

const object = (value: unknown): Json => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {});
const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined);

/** A version id becomes a folder name, so it must not be able to leave that folder. */
function safeId(value: unknown): string {
  const id = text(value);
  if (!id || !/^[A-Za-z0-9._+ -]+$/.test(id) || id.startsWith('.')) throw new Error('That version file has no usable id.');
  return id;
}

export function parseVersion(source: string | Json): Version {
  const json = typeof source === 'string' ? object(JSON.parse(source)) : source;
  const id = safeId(json['id']);
  const args = object(json['arguments']);
  const legacy = text(json['minecraftArguments']);
  const client = object(json['downloads'])['client'] as Download | undefined;
  const logging = object(object(json['logging'])['client']);
  const inheritsFrom = json['inheritsFrom'] === undefined ? undefined : safeId(json['inheritsFrom']);
  const libraries = list<Library>(json['libraries']);
  for (const library of libraries) {
    if (typeof library?.name !== 'string') throw new Error(`A library in ${id} has no name.`);
  }
  return {
    id,
    inheritsFrom,
    jar: inheritsFrom ?? id,
    type: text(json['type']) ?? 'release',
    mainClass: text(json['mainClass']) ?? '',
    assets: text(json['assets']),
    assetIndex: json['assetIndex'] as Version['assetIndex'],
    javaMajorVersion: Number(object(json['javaVersion'])['majorVersion']) || undefined,
    javaComponent: text(object(json['javaVersion'])['component']),
    clientDownload: client,
    logging: logging['argument'] && logging['file']
      ? { argument: String(logging['argument']), file: logging['file'] as Download & { id: string } }
      : undefined,
    libraries,
    gameArguments: legacy ? legacy.split(' ').filter(Boolean) : list<Argument>(args['game']),
    jvmArguments: legacy
      ? ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}']
      : list<Argument>(args['jvm']),
  };
}

/** Lays a loader profile over the version it inherits from. The profile wins. */
export function mergeVersions(parent: Version, child: Version): Version {
  if (child.inheritsFrom !== parent.id) throw new Error(`${child.id} does not build on ${parent.id}.`);
  return {
    ...parent,
    id: child.id,
    jar: parent.jar,
    type: child.type,
    mainClass: child.mainClass || parent.mainClass,
    assets: child.assets ?? parent.assets,
    assetIndex: child.assetIndex ?? parent.assetIndex,
    clientDownload: child.clientDownload ?? parent.clientDownload,
    libraries: [...child.libraries, ...parent.libraries],
    gameArguments: [...parent.gameArguments, ...child.gameArguments],
    jvmArguments: [...parent.jvmArguments, ...child.jvmArguments],
  };
}

function matches(rule: Rule, platform: Platform, features: Record<string, boolean>): boolean {
  const os = rule.os;
  if (os?.name && os.name !== platform.os) return false;
  if (os?.arch === 'x86' && platform.arch !== 'ia32') return false;
  if (os?.arch === 'arm64' && platform.arch !== 'arm64') return false;
  if (os?.version && !new RegExp(os.version).test(platform.osVersion)) return false;
  return Object.entries(rule.features ?? {}).every(([name, wanted]) => (features[name] ?? false) === wanted);
}

/** No rules means allowed. With rules, the last one that matches decides. */
export function allowed(rules: Rule[] | undefined, platform: Platform, features: Record<string, boolean> = {}): boolean {
  if (!rules?.length) return true;
  let result = false;
  for (const rule of rules) {
    if (matches(rule, platform, features)) result = rule.action === 'allow';
  }
  return result;
}

/** Turns "group:artifact:version[:classifier][@ext]" into its path in a Maven repository. */
export function mavenPath(name: string): string {
  const [coordinates = '', extension = 'jar'] = name.split('@');
  const [group, artifact, version, classifier] = coordinates.split(':');
  const parts = [group, artifact, version, classifier].filter((part) => part !== undefined);
  if (!group || !artifact || !version || parts.some((part) => !/^[A-Za-z0-9._+-]+$/.test(part) || part.startsWith('.'))) {
    throw new Error(`Not a library name: ${name}`);
  }
  const file = `${artifact}-${version}${classifier ? `-${classifier}` : ''}.${extension}`;
  return `${group.replaceAll('.', '/')}/${artifact}/${version}/${file}`;
}

/** The libraries this computer needs, in classpath order, without doubles. */
export function libraryFiles(version: Version, platform: Platform): LibraryFile[] {
  const seen = new Set<string>();
  const files: LibraryFile[] = [];
  for (const library of version.libraries) {
    if (!allowed(library.rules, platform)) continue;
    const [group, artifact, , classifier] = library.name.split(':');
    // The first one listed wins, so a loader's copy replaces the game's.
    const key = `${group}:${artifact}:${classifier ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const given = library.downloads?.artifact;
    if (library.downloads && !given) continue;
    const path = given?.path ?? mavenPath(library.name);
    if (path.split(/[\\/]/).includes('..') || /^([\\/]|[A-Za-z]:)/.test(path)) {
      throw new Error(`Unsafe library path: ${path}`);
    }
    const url = given?.url ?? `${(library.url ?? 'https://libraries.minecraft.net/').replace(/\/?$/, '/')}${path}`;
    files.push({ name: library.name, path, url, sha1: given?.sha1, size: given?.size });
  }
  return files;
}