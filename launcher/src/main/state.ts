/** Pure rules for what is stored in launcher.json. No Electron imports, so it is easy to test. */
import { randomUUID } from 'node:crypto';
import { usernameError } from '../../../shared/username';
import type { AppState, Instance, Loader, NewInstanceOptions, Preset, Settings, SkinModel, Theme } from '../common/api';

export interface StoredState {
  settings: Settings;
  instances: Instance[];
  selectedInstanceId: string;
  skinModel: SkinModel;
}

export interface Machine {
  totalRamMb: number;
  defaultGameDir: string;
  /** The version from game.config.json: what new and older instances use. */
  minecraftVersion: string;
}

export const MIN_RAM_MB = 1024;
export const MAX_INSTANCES = 30;
export const DEFAULT_DOWNLOADS = 6;
export const MAX_DOWNLOADS = 64;

export function clampDownloads(count: unknown): number {
  if (typeof count !== 'number' || !Number.isFinite(count)) return DEFAULT_DOWNLOADS;
  return Math.min(MAX_DOWNLOADS, Math.max(1, Math.round(count)));
}

/** Leave at least 2 GB for Windows. */
export function maxRamMb(totalRamMb: number): number {
  const rounded = Math.floor((totalRamMb - 2048) / 512) * 512;
  return Math.max(MIN_RAM_MB, rounded);
}

export function clampRam(ramMb: number, totalRamMb: number): number {
  if (!Number.isFinite(ramMb)) return Math.min(4096, maxRamMb(totalRamMb));
  return Math.min(maxRamMb(totalRamMb), Math.max(MIN_RAM_MB, Math.round(ramMb / 512) * 512));
}

export function instanceNameError(name: string, others: Instance[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Give the instance a name.';
  if (trimmed.length > 24) return 'Use 24 characters or fewer.';
  if (others.some((i) => i.name.toLowerCase() === trimmed.toLowerCase())) return 'That name is already used.';
  return null;
}

/** Allows release versions as well as snapshot/pre/rc IDs while blocking path traversal characters. */
export const isVersion = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= 48 && v !== '.' && v !== '..' && /^[A-Za-z0-9._-]+$/.test(v);

export const isLoader = (v: unknown): v is Loader => v === 'fabric' || v === 'vanilla';

export function newInstance(name: string, options: NewInstanceOptions, preset: Preset = 'balanced'): Instance {
  return { id: randomUUID(), name: name.trim(), ...options, preset: options.preset ?? preset };
}

export function defaultState(machine: Machine): StoredState {
  const first = newInstance('Survival', { loader: 'fabric', version: machine.minecraftVersion, ramMb: null });
  return {
    settings: {
      theme: 'sunset',
      ramMb: clampRam(4096, machine.totalRamMb),
      javaPath: null,
      gameDir: machine.defaultGameDir,
      playerName: null,
      offlineMode: false,
      discordStatus: true,
      showServer: false,
      openAtLogin: false,
      downloads: DEFAULT_DOWNLOADS,
      hideWhilePlaying: false,
    },
    instances: [first],
    selectedInstanceId: first.id,
    skinModel: 'classic',
  };
}

const isTheme = (v: unknown): v is Theme => v === 'sunset' || v === 'night';
export const isPreset = (v: unknown): v is Preset => v === 'balanced' || v === 'maxfps' || v === 'nomods';
export const isSkinModel = (v: unknown): v is SkinModel => v === 'classic' || v === 'slim';
export const isThemeValue = isTheme;

/** A damaged or hand-edited file falls back field by field instead of crashing the app. */
export function sanitizeState(raw: unknown, machine: Machine): StoredState {
  const base = defaultState(machine);
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<Record<keyof StoredState, unknown>>;
  const settings = (data.settings && typeof data.settings === 'object' ? data.settings : {}) as Partial<Settings>;

  const instances: Instance[] = [];
  for (const item of Array.isArray(data.instances) ? data.instances : []) {
    const i = item as Partial<Instance>;
    if (typeof i?.id !== 'string' || typeof i.name !== 'string') continue;
    if (instances.length >= MAX_INSTANCES || instances.some((other) => other.id === i.id)) continue;
    if (instanceNameError(i.name, instances)) continue;
    instances.push({
      id: i.id,
      name: i.name.trim(),
      preset: isPreset(i.preset) ? i.preset : 'balanced',
      loader: isLoader(i.loader) ? i.loader : 'fabric',
      version: isVersion(i.version) ? i.version : machine.minecraftVersion,
      ramMb: typeof i.ramMb === 'number' ? clampRam(i.ramMb, machine.totalRamMb) : null,
    });
  }
  const list = instances.length ? instances : base.instances;
  const selected = list.find((i) => i.id === data.selectedInstanceId) ?? list[0];

  return {
    settings: {
      theme: isTheme(settings.theme) ? settings.theme : base.settings.theme,
      ramMb: clampRam(typeof settings.ramMb === 'number' ? settings.ramMb : base.settings.ramMb, machine.totalRamMb),
      javaPath: typeof settings.javaPath === 'string' ? settings.javaPath : null,
      gameDir: typeof settings.gameDir === 'string' && settings.gameDir ? settings.gameDir : base.settings.gameDir,
      playerName: typeof settings.playerName === 'string' && !usernameError(settings.playerName) ? settings.playerName : null,
      offlineMode: Boolean(settings.offlineMode),
      discordStatus: settings.discordStatus !== false,
      showServer: settings.showServer === true,
      openAtLogin: settings.openAtLogin === true,
      downloads: clampDownloads(settings.downloads),
      hideWhilePlaying: settings.hideWhilePlaying === true,
    },
    instances: list,
    selectedInstanceId: selected.id,
    skinModel: isSkinModel(data.skinModel) ? data.skinModel : 'classic',
  };
}

export function toAppState(stored: StoredState, skin: AppState['skin']): AppState {
  return {
    settings: stored.settings,
    instances: stored.instances,
    selectedInstanceId: stored.selectedInstanceId,
    skin,
  };
}