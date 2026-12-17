/**
 * Balanced and Max FPS. Settings are written only when an instance's preset changes,
 * so changes the player makes inside the game are kept.
 * Fog is left alone: seeing further through fog could be an advantage on servers.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Preset } from '../../common/api';

/** The modes that change game settings. */
type Tuned = Exclude<Preset, 'nomods'>;
import { readJson, writeAtomic } from './files';

/** Keys as the game writes them in options.txt (read from a 1.21.11 file). */
export const VIDEO: Record<Tuned, Record<string, string>> = {
  balanced: {
    graphicsPreset: '"custom"', renderDistance: '12', simulationDistance: '8', particles: '0', renderClouds: '"true"',
    weatherRadius: '10', entityShadows: 'true', ao: 'true', biomeBlendRadius: '2', enableVsync: 'true',
  },
  maxfps: {
    graphicsPreset: '"custom"', renderDistance: '8', simulationDistance: '5', particles: '2', renderClouds: '"false"',
    weatherRadius: '4', entityShadows: 'false', ao: 'false', biomeBlendRadius: '0', enableVsync: 'false', maxFps: '260',
  },
};

function writeOptions(instanceDir: string, preset: Tuned, dataVersion: number): void {
  const file = join(instanceDir, 'options.txt');
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : [`version:${dataVersion}`];
  const wanted = new Map(Object.entries(VIDEO[preset]));
  const out = lines.map((line) => {
    const key = line.slice(0, line.indexOf(':'));
    const value = wanted.get(key);
    if (value === undefined) return line;
    wanted.delete(key);
    return `${key}:${value}`;
  });
  for (const [key, value] of wanted) out.push(`${key}:${value}`);
  writeAtomic(file, `${out.join('\n')}\n`);
}

/** Animations and rain splashes, in Sodium Extra's own settings file. */
function writeSodiumExtra(instanceDir: string, preset: Tuned): void {
  const file = join(instanceDir, 'config', 'sodium-extra-options.json');
  let data: Record<string, Record<string, unknown>> = {};
  try {
    data = (readJson(file) as typeof data) ?? {};
  } catch {
    data = {}; // Sodium Extra rebuilds a damaged file anyway.
  }
  const full = preset === 'balanced';
  data.animation_settings = { ...data.animation_settings, animation: full };
  data.particle_settings = { ...data.particle_settings, rain_splash: full };
  writeAtomic(file, JSON.stringify(data, null, 2));
}

export function applyPreset(instanceDir: string, preset: Tuned, dataVersion: number): boolean {
  const marker = join(instanceDir, 'dk-preset.json');
  let applied: unknown;
  try {
    applied = (readJson(marker) as { preset?: unknown } | undefined)?.preset;
  } catch {
    applied = undefined;
  }
  if (applied === preset) return false;
  writeOptions(instanceDir, preset, dataVersion);
  writeSodiumExtra(instanceDir, preset);
  writeAtomic(marker, JSON.stringify({ preset }));
  return true;
}
