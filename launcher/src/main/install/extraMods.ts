/** Mods the player picked for one instance, kept up to date together with the included ones. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { InstanceMods } from '../../common/api';
import { readJson, writeAtomic, type Fetch } from './files';
import { planMods, type Plan } from './fit';
import { installMods, resolveMods } from './mods';

const EXTRAS = 'dk-extra-mods.json';
const OWN_JAR = 'dklauncher.jar';

export interface ExtraMod {
  id: string;
  title: string;
}

const strings = (path: string): string[] => {
  const data = readJson(path);
  return Array.isArray(data) ? data.filter((item): item is string => typeof item === 'string') : [];
};

export function readExtraMods(instanceDir: string): ExtraMod[] {
  const data = readJson(join(instanceDir, EXTRAS));
  return Array.isArray(data)
    ? data.filter((mod): mod is ExtraMod => typeof mod?.id === 'string' && typeof mod.title === 'string')
    : [];
}

export function listMods(instanceDir: string, included: string[]): InstanceMods {
  const modsDir = join(instanceDir, 'mods');
  const ours = new Set([...strings(join(instanceDir, 'dk-mods.json')), OWN_JAR]);
  const other = existsSync(modsDir) ? readdirSync(modsDir).filter((name) => name.endsWith('.jar') && !ours.has(name)) : [];
  return { installed: readExtraMods(instanceDir), included, other };
}

async function apply(fetcher: Fetch, instanceDir: string, plan: Plan, extras: ExtraMod[], parallel?: number): Promise<void> {
  await installMods(fetcher, instanceDir, plan.files, () => {}, parallel, plan.bytes);
  writeAtomic(join(instanceDir, EXTRAS), JSON.stringify(extras, null, 2));
}

export async function addMod(
  fetcher: Fetch,
  instanceDir: string,
  included: string[],
  minecraft: string,
  mod: ExtraMod,
  parallel?: number,
): Promise<InstanceMods> {
  const before = readExtraMods(instanceDir).filter((other) => other.id !== mod.id);
  const extras = [...before, mod];
  const resolved = await planMods(fetcher, instanceDir, [...included, ...extras.map((m) => m.id)], minecraft, parallel);
  if (resolved.skipped.includes(mod.id)) {
    throw new Error(`${mod.title}, or something it needs, has no build that works on Minecraft ${minecraft}.`);
  }
  const already = await resolveMods(fetcher, [...included, ...before.map((m) => m.id)], minecraft);
  const known = new Set(already.clashes.map((pair) => pair.join()));
  const clash = resolved.clashes.find((pair) => !known.has(pair.join()));
  if (clash) throw new Error(`${mod.title} was not installed: ${clash[0]} and ${clash[1]} do not work together.`);
  await apply(fetcher, instanceDir, resolved, extras, parallel);
  return listMods(instanceDir, included);
}

export async function removeMod(
  fetcher: Fetch,
  instanceDir: string,
  included: string[],
  minecraft: string,
  id: string,
  parallel?: number,
): Promise<InstanceMods> {
  const extras = readExtraMods(instanceDir).filter((mod) => mod.id !== id);
  const resolved = await planMods(fetcher, instanceDir, [...included, ...extras.map((m) => m.id)], minecraft, parallel);
  await apply(fetcher, instanceDir, resolved, extras, parallel);
  return listMods(instanceDir, included);
}
