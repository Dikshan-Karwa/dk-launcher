import { describe, expect, it } from 'vitest';
import {
  clampRam,
  defaultState,
  instanceNameError,
  maxRamMb,
  newInstance,
  sanitizeState,
} from '../src/main/state';

const machine = { totalRamMb: 16384, defaultGameDir: '/tmp/.dklauncher', minecraftVersion: '1.21.11' };

describe('ram bounds', () => {
  it('computes maxRamMb based on total system memory', () => {
    expect(maxRamMb(32000)).toBe(29696);
    expect(maxRamMb(8192)).toBe(6144);
    expect(maxRamMb(2048)).toBe(1024);
  });

  it('clamps requested RAM to valid bounds and defaults invalid values to 4096', () => {
    expect(clampRam(4300, 32000)).toBe(4096);
    expect(clampRam(0, 32000)).toBe(1024);
    expect(clampRam(999999, 8192)).toBe(6144);
    expect(clampRam(Number.NaN, 32000)).toBe(4096);
  });
});

describe('instance names', () => {
  const list = [newInstance('Survival', { loader: 'fabric', version: '1.21.11', ramMb: null })];

  it('validates blank, long, duplicate, and fresh instance names', () => {
    expect(instanceNameError('  ', list)).not.toBeNull();
    expect(instanceNameError('x'.repeat(25), list)).not.toBeNull();
    expect(instanceNameError('survival', list)).not.toBeNull();
    expect(instanceNameError('Creative', list)).toBeNull();
  });
});

describe('instances', () => {
  it('makes none for a new player, and keeps an empty list empty', () => {
    expect(defaultState(machine).instances).toEqual([]);
    expect(defaultState(machine).selectedInstanceId).toBe('');
    const emptied = sanitizeState({ instances: [], selectedInstanceId: 'gone' }, machine);
    expect(emptied.instances).toEqual([]);
    expect(emptied.selectedInstanceId).toBe('');
  });
});

describe('sanitizeState offlineMode', () => {
  it('defaults offlineMode to false and coerces truthy/falsy values', () => {
    expect(defaultState(machine).settings.offlineMode).toBe(false);
    expect(sanitizeState({ settings: { offlineMode: true } }, machine).settings.offlineMode).toBe(true);
    expect(sanitizeState({ settings: { offlineMode: 'yes' } }, machine).settings.offlineMode).toBe(true);
    expect(sanitizeState({ settings: { offlineMode: 0 } }, machine).settings.offlineMode).toBe(false);
  });
});

describe('sanitizeState instances', () => {
  const load = (instance: object) => sanitizeState({ instances: [{ id: 'a', name: 'One', ...instance }] }, machine).instances[0];

  it('gives older instances Fabric, the default version and the Settings memory', () => {
    expect(load({})).toMatchObject({ loader: 'fabric', version: '1.21.11', ramMb: null });
  });

  it('keeps a chosen type and version, keeps 2 GB free and refuses unsafe version text', () => {
    expect(load({ loader: 'vanilla', version: '26.4', ramMb: 999999 })).toMatchObject({ loader: 'vanilla', version: '26.4', ramMb: 14336 });
    expect(load({ loader: 'forge', version: '..\\..\\x' })).toMatchObject({ loader: 'fabric', version: '1.21.11' });
  });
});

describe('simultaneous downloads', () => {
  const load = (downloads: unknown) => sanitizeState({ settings: { downloads } }, machine).settings.downloads;

  it('defaults to 6 and stays between 1 and 64', () => {
    expect([load(undefined), load('20'), load(0), load(12), load(1000)]).toEqual([6, 6, 1, 12, 64]);
  });
});
