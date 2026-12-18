import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Instance, Settings } from '../src/common/api';
import { prepareInstance } from '../src/main/install/play';
import { fabricVersionId } from '../src/main/install/profile';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function createFixture() {
  const base = mkdtempSync(join(tmpdir(), 'dk-offline-install-'));
  tempDirs.push(base);

  const mcDir = join(base, '.minecraft');
  const gameDir = join(base, '.dklauncher');
  const instance: Instance = {
    id: 'survival-1',
    name: 'Survival',
    preset: 'balanced',
    loader: 'fabric',
    version: '1.21.4',
    ramMb: null,
  };
  const settings: Settings = {
    theme: 'sunset',
    ramMb: 4096,
    javaPath: null,
    gameDir,
    playerName: 'DK_Tester',
    offlineMode: true,
    discordStatus: false,
    showServer: false,
    openAtLogin: false,
    downloads: 6,
    hideWhilePlaying: false,
  };
  const game = {
    minecraftVersion: '1.21.4',
    fabricLoaderVersion: '0.16.10',
    optionsDataVersion: 4189,
    mods: ['sodium', 'lithium'],
  };

  return {
    base,
    mcDir,
    gameDir,
    instance,
    settings,
    game,
    skinFile: join(base, 'skin.png'),
    ownModJar: join(base, 'dklauncher.jar'),
  };
}

const offlineFetch = (async () => {
  throw new Error('Network calls should not happen in offline mode');
}) as unknown as typeof fetch;

describe('prepareInstance offline mode', () => {
  it('succeeds without network calls when mods folder and Fabric version JSON exist locally', async () => {
    const { mcDir, gameDir, instance, settings, game, skinFile, ownModJar } = createFixture();
    const versionId = fabricVersionId(game.minecraftVersion, game.fabricLoaderVersion);
    const instanceModsDir = join(gameDir, 'instances', instance.id, 'mods');
    const fabricJsonPath = join(mcDir, 'versions', versionId, `${versionId}.json`);

    mkdirSync(instanceModsDir, { recursive: true });
    mkdirSync(join(mcDir, 'versions', versionId), { recursive: true });
    writeFileSync(fabricJsonPath, JSON.stringify({ id: versionId, mainClass: 'net.fabricmc.loader.impl.launch.knot.KnotClient' }), 'utf8');
    writeFileSync(ownModJar, Buffer.from('mock-jar-bytes'));
    writeFileSync(skinFile, Buffer.from('mock-skin-bytes'));

    const progressMessages: string[] = [];
    const report = await prepareInstance({
      fetcher: offlineFetch,
      mcDir,
      settings,
      instance,
      allIds: [instance.id],
      game,
      skinFile,
      skinModel: 'classic',
      serviceUrl: 'https://example.invalid',
      accountName: 'DK_Tester',
      ownModJar,
      offline: true,
      progress: (msg) => progressMessages.push(msg),
    });

    expect(report.modCount).toBe(0);
    expect(report.profileName).toBe('DK - Survival');
    expect(report.skin).toBe('applied');
    expect(existsSync(join(instanceModsDir, 'dklauncher.jar'))).toBe(true);
    expect(readFileSync(join(instanceModsDir, 'dklauncher.jar')).toString('utf8')).toBe('mock-jar-bytes');
    expect(progressMessages).toContain('Checking cached mods...');

    const skinConfigDir = join(gameDir, 'instances', instance.id, 'CustomSkinLoader');
    const localEntry = JSON.parse(readFileSync(join(skinConfigDir, 'ExtraList', 'dklauncher-1.json'), 'utf8'));
    const serviceEntry = JSON.parse(readFileSync(join(skinConfigDir, 'ExtraList', 'dklauncher-2.json'), 'utf8'));
    expect(localEntry).toMatchObject({ name: 'DKLauncher', skin: 'LocalSkin/skins/{USERNAME}.png' });
    expect(serviceEntry).toMatchObject({
      name: 'DKService', skin: 'https://example.invalid/skins/{USERNAME}.png', cape: 'https://example.invalid/capes/{USERNAME}.png',
    });
    expect(readFileSync(join(skinConfigDir, 'LocalSkin', 'skins', 'DK_Tester.png'))).toEqual(readFileSync(skinFile));
  });

  it('asks our server about others even when the player has no skin of their own', async () => {
    const { mcDir, gameDir, instance, settings, game, skinFile, ownModJar } = createFixture();
    const versionId = fabricVersionId(game.minecraftVersion, game.fabricLoaderVersion);
    mkdirSync(join(gameDir, 'instances', instance.id, 'mods'), { recursive: true });
    mkdirSync(join(mcDir, 'versions', versionId), { recursive: true });
    writeFileSync(join(mcDir, 'versions', versionId, `${versionId}.json`), JSON.stringify({ id: versionId }), 'utf8');

    const report = await prepareInstance({
      fetcher: offlineFetch, mcDir, settings, instance, allIds: [instance.id], game, skinFile, skinModel: 'classic',
      serviceUrl: 'https://example.invalid', accountName: null, ownModJar, offline: true, progress: () => {},
    });

    expect(report.skin).toBe('none');
    const extra = join(gameDir, 'instances', instance.id, 'CustomSkinLoader', 'ExtraList');
    expect(JSON.parse(readFileSync(join(extra, 'dklauncher-1.json'), 'utf8'))).toMatchObject({ name: 'DKService' });
    expect(existsSync(join(extra, 'dklauncher-2.json'))).toBe(false);
  });

  it('throws a clear error when the instance mods folder is missing offline', async () => {
    const { mcDir, gameDir, instance, settings, game, skinFile, ownModJar } = createFixture();
    const versionId = fabricVersionId(game.minecraftVersion, game.fabricLoaderVersion);
    mkdirSync(join(mcDir, 'versions', versionId), { recursive: true });
    writeFileSync(join(mcDir, 'versions', versionId, `${versionId}.json`), JSON.stringify({ id: versionId }), 'utf8');

    await expect(
      prepareInstance({
        fetcher: offlineFetch,
        mcDir,
        settings,
        instance,
        allIds: [instance.id],
        game,
        skinFile,
        skinModel: 'classic',
        serviceUrl: null,
        accountName: null,
        ownModJar,
        offline: true,
        progress: () => {},
      }),
    ).rejects.toThrow(/Mods are not downloaded yet/i);
  });

  it('throws a clear error when Fabric version JSON is not cached locally', async () => {
    const { mcDir, gameDir, instance, settings, game, skinFile, ownModJar } = createFixture();
    mkdirSync(join(gameDir, 'instances', instance.id, 'mods'), { recursive: true });

    await expect(
      prepareInstance({
        fetcher: offlineFetch,
        mcDir,
        settings,
        instance,
        allIds: [instance.id],
        game,
        skinFile,
        skinModel: 'classic',
        serviceUrl: null,
        accountName: null,
        ownModJar,
        offline: true,
        progress: () => {},
      }),
    ).rejects.toThrow(/Fabric is not installed locally yet/i);
  });
});

describe('prepareInstance No mods', () => {
  it('installs dklauncher.jar and skin on Fabric without applying preset options', async () => {
    const { mcDir, gameDir, instance, settings, game, skinFile, ownModJar } = createFixture();
    const versionId = fabricVersionId(game.minecraftVersion, game.fabricLoaderVersion);
    const dir = join(gameDir, 'instances', instance.id);
    mkdirSync(join(dir, 'mods'), { recursive: true });
    mkdirSync(join(mcDir, 'versions', versionId), { recursive: true });
    writeFileSync(join(mcDir, 'versions', versionId, `${versionId}.json`), '{}', 'utf8');
    writeFileSync(ownModJar, 'jar');
    writeFileSync(skinFile, 'skin');

    const report = await prepareInstance({
      fetcher: offlineFetch,
      mcDir,
      settings,
      instance: { ...instance, preset: 'nomods' },
      allIds: [instance.id],
      game,
      skinFile,
      skinModel: 'classic',
      serviceUrl: null,
      accountName: null,
      ownModJar,
      offline: true,
      progress: () => {},
    });

    expect([report.modCount, report.skin]).toEqual([0, 'applied']);
    expect(existsSync(join(dir, 'mods', 'dklauncher.jar'))).toBe(true);
    expect(existsSync(join(dir, 'options.txt'))).toBe(false);
  });
});