/**
 * Every Fabric mod says in its own file which versions of other mods it works with, and the game
 * will not start if one is wrong. Modrinth's lists do not always agree with that, so the files are
 * read before installing: another build is picked where one fits, else the mod is left out.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { inParallel, readJson, request, sha512, writeAtomic, type Fetch } from './files';
import { modBuilds, resolveMods, type ModFile, type Resolved } from './mods';

const CACHE = 'dk-mod-needs.json';
/** How many builds of one mod are tried, newest first. */
const TRIES = 12;

type Ranges = Record<string, string | string[]>;

export interface Needs {
  id: string;
  version: string;
  depends: Ranges;
  breaks: Ranges;
}

/** fabric.mod.json out of a jar (a zip), or null if it has none that can be read. */
export function jarNeeds(jar: Buffer): Needs | null {
  try {
    let end = jar.length - 22;
    while (jar.readUInt32LE(end) !== 0x06054b50) end--;
    let at = jar.readUInt32LE(end + 16);
    for (let left = jar.readUInt16LE(end + 10); left > 0; left--) {
      const name = jar.readUInt16LE(at + 28);
      if (jar.toString('utf8', at + 46, at + 46 + name) === 'fabric.mod.json') {
        const local = jar.readUInt32LE(at + 42);
        const start = local + 30 + jar.readUInt16LE(local + 26) + jar.readUInt16LE(local + 28);
        const body = jar.subarray(start, start + jar.readUInt32LE(at + 20));
        const json = (jar.readUInt16LE(at + 10) === 8 ? inflateRawSync(body) : body).toString('utf8');
        // Some files have line breaks inside their texts, which the game accepts.
        const data = JSON.parse(json.replace(/[\u0000-\u001f]+/g, ' '));
        return typeof data.id === 'string'
          ? { id: data.id, version: String(data.version), depends: data.depends ?? {}, breaks: data.breaks ?? {} }
          : null;
      }
      at += 46 + name + jar.readUInt16LE(at + 30) + jar.readUInt16LE(at + 32);
    }
    return null;
  } catch {
    return null;
  }
}

function parse(version: string): { numbers: number[]; early: string | null } {
  const plain = version.split('+')[0];
  const dash = plain.indexOf('-');
  return {
    numbers: (dash < 0 ? plain : plain.slice(0, dash)).split('.').map(Number),
    early: dash < 0 ? null : plain.slice(dash + 1),
  };
}

function compare(a: string, b: string): number {
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < Math.max(x.numbers.length, y.numbers.length); i++) {
    const difference = (x.numbers[i] ?? 0) - (y.numbers[i] ?? 0);
    if (difference) return Math.sign(difference);
  }
  // 1.0.0-beta comes before 1.0.0.
  if (x.early === y.early) return 0;
  if (x.early === null) return 1;
  if (y.early === null) return -1;
  return Math.sign(x.early.localeCompare(y.early, 'en', { numeric: true }));
}

function fitsTerm(version: string, term: string): boolean {
  const [, operator, wanted] = /^(>=|<=|>|<|=|~|\^)?(.*)$/.exec(term)!;
  if (wanted === '*' || wanted === '') return true;
  const have = parse(version).numbers;
  if (/\.[xX*]/.test(wanted)) {
    return wanted.split('+')[0].split('.').filter((part) => !/^[xX*]$/.test(part)).every((part, i) => have[i] === Number(part));
  }
  const order = compare(version, wanted);
  const near = parse(wanted).numbers;
  if (operator === '>=') return order >= 0;
  if (operator === '>') return order > 0;
  if (operator === '<=') return order <= 0;
  if (operator === '<') return order < 0;
  if (operator === '~') return order >= 0 && have[0] === near[0] && have[1] === near[1];
  if (operator === '^') return order >= 0 && have[0] === near[0];
  return order === 0;
}

/** Fabric's version rules: any one of a list, and every space-separated part of one. */
export const fits = (version: string, wanted: string | string[]): boolean =>
  [wanted].flat().some((choice) => choice.trim().split(/\s+/).every((term) => fitsTerm(version, term)));

/** `owner` is the file that states the rule, `target` the one it is about. */
function conflicts(needs: (Needs | null)[]): { key: string; owner: number; target: number }[] {
  const index = new Map(needs.map((n, i) => [n?.id, i]));
  return needs.flatMap((mod, owner) => {
    if (!mod) return [];
    const check = (rules: Ranges, breaking: boolean) =>
      Object.entries(rules).flatMap(([id, range]) => {
        const target = index.get(id);
        if (target === undefined || target === owner || fits(needs[target]!.version, range) !== breaking) return [];
        return [{ key: `${mod.id} ${breaking ? 'breaks' : 'needs'} ${id}`, owner, target }];
      });
    return [...check(mod.depends, false), ...check(mod.breaks, true)];
  });
}

export interface Plan extends Resolved {
  /** Files already downloaded while checking, so they are not fetched twice. */
  bytes: Map<string, Uint8Array>;
}

/** Like resolveMods, and the result is a set the game accepts. */
export async function planMods(
  fetcher: Fetch,
  instanceDir: string,
  mods: string[],
  minecraft: string,
  parallel = 6,
): Promise<Plan> {
  const resolved = await resolveMods(fetcher, mods, minecraft, parallel);
  const bytes = new Map<string, Uint8Array>();
  let saved: Record<string, Needs | null> = {};
  try {
    saved = (readJson(join(instanceDir, CACHE)) as typeof saved) ?? {};
  } catch {
    saved = {};
  }
  const used: typeof saved = {};

  const needsOf = async (file: ModFile): Promise<Needs | null> => {
    let needs = saved[file.sha512];
    if (needs === undefined) {
      const path = join(instanceDir, 'mods', file.filename);
      let jar = existsSync(path) ? readFileSync(path) : undefined;
      if (!jar || sha512(jar) !== file.sha512) {
        jar = Buffer.from(await (await request(fetcher, file.url)).arrayBuffer());
        if (sha512(jar) !== file.sha512) throw new Error(`${file.filename} did not match its checksum, so it was not installed.`);
        bytes.set(file.sha512, jar);
      }
      needs = saved[file.sha512] = jarNeeds(jar);
    }
    return (used[file.sha512] = needs);
  };

  let files = [...resolved.files];
  const needs: (Needs | null)[] = new Array(files.length);
  await inParallel(files.map((_, i) => i), parallel, async (i) => void (needs[i] = await needsOf(files[i])));

  const builds = new Map<string, ModFile[]>();
  const skipped = [...resolved.skipped];

  // Each change below removes a conflict without adding one, so this ends.
  for (let found = conflicts(needs); found.length; found = conflicts(needs)) {
    const before = new Set(found.map((c) => c.key));
    const swap = async (index: number): Promise<boolean> => {
      const { project, mod, sha512: current } = files[index];
      let list = builds.get(project);
      if (!list) builds.set(project, (list = await modBuilds(fetcher, project, mod, minecraft)));
      for (const build of list.slice(0, TRIES)) {
        if (build.sha512 === current) continue;
        const next = [...needs];
        next[index] = await needsOf(build);
        const after = conflicts(next);
        if (after.length < before.size && after.every((c) => before.has(c.key))) {
          files[index] = build;
          needs[index] = next[index];
          return true;
        }
      }
      return false;
    };

    let changed = false;
    for (const conflict of found) {
      changed = (await swap(conflict.target)) || (await swap(conflict.owner));
      if (changed) break;
    }
    if (changed) continue;

    // No build fits: leave out a mod that nothing else needs.
    const needed = (index: number) => needs.some((n) => n && needs[index] && needs[index]!.id in n.depends);
    const out = found.flatMap((c) => [c.owner, c.target]).find((index) => !needed(index));
    if (out === undefined) break;
    skipped.push(files[out].mod);
    files = files.filter((_, i) => i !== out);
    needs.splice(out, 1);
  }

  if (Object.keys(used).length) writeAtomic(join(instanceDir, CACHE), JSON.stringify(used));
  return { files, skipped, clashes: resolved.clashes, bytes };
}
