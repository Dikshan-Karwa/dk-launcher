import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { arch, release, totalmem } from 'node:os';
import { basename, join } from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import gameConfig from '../../../game.config.json';
import { checkSkinPng, MAX_SKIN_BYTES } from '../../../shared/skin';
import { usernameError } from '../../../shared/username';
import type { AccountAction, AccountReply, AppInfo, AppState, Instance, InstanceMods, InstancePacks, ModHit, PackKind, PlayResult, Result, Skin, VersionList } from '../common/api';
import * as skinAccount from './account';
import { startDiscordStatus } from './discord';
import { createGameMonitor } from './games';
import { addMod, listMods, readExtraMods, removeMod } from './install/extraMods';
import { readGameLog } from './install/gameLog';
import { searchMods } from './install/mods';
import { addPack, IRIS, listPacks, removePack, searchPacks } from './install/packs';
import { listVersions } from './install/versions';
import { findOfficialLauncher, isLauncherRunning, LAUNCHER_DOWNLOAD_PAGE } from './install/officialLauncher';
import { prepareInstance } from './install/play';
import { fabricVersionId } from './install/profile';
import { ensureJavaRuntime, fallbackComponent, ownJavaFor, runtimePlatform } from './launch/javaRuntime';
import { loadMergedVersion, spawnMinecraft } from './launch/runner';
import { checkForUpdates, installUpdate, updateStatus } from './updater';
import { stopProcess, type Game, type WatchedInstance } from './runningGame';
import type { Platform } from './launch/versionJson';
import { log, logDir, readLogTail } from './log';
import {
  clampDownloads,
  clampRam,
  instanceNameError,
  isLoader,
  isVersion,
  maxRamMb,
  isPreset,
  isSkinModel,
  isThemeValue,
  MAX_INSTANCES,
  newInstance,
  sanitizeState,
  toAppState,
  type Machine,
  type StoredState,
} from './state';

const machine = (): Machine => ({
  totalRamMb: Math.floor(totalmem() / (1024 * 1024)),
  // Our own folder, so the player's existing .minecraft is left alone.
  defaultGameDir: join(app.getPath('appData'), '.dklauncher'),
  minecraftVersion: gameConfig.minecraftVersion,
});

// Tests use a throwaway .minecraft and never open the real launcher.
const testEnv = (name: string): string | undefined => (app.isPackaged ? undefined : process.env[name]);
const minecraftDir = (): string => testEnv('DK_MC_DIR') || join(app.getPath('appData'), '.minecraft');
let playing = false;

/** Our in-game mod, one file for each version it is built for (see mod/build-all.ps1). */
const modFolder = (): string => join(app.getAppPath(), 'resources', 'mods');
const modVersions = (): string[] =>
  readdirSync(modFolder())
    .flatMap((name) => /^dklauncher-([\d.]+)\.jar$/.exec(name)?.[1] ?? [])
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));

const stateFile = (): string => join(app.getPath('userData'), 'launcher.json');
const skinFile = (): string => join(app.getPath('userData'), 'skin.png');

let stored: StoredState;

function load(): StoredState {
  try {
    return sanitizeState(JSON.parse(readFileSync(stateFile(), 'utf8')), machine());
  } catch (error) {
    if (existsSync(stateFile())) log('error', `Settings file unreadable, using defaults: ${String(error)}`);
    return sanitizeState(null, machine());
  }
}

function save(): void {
  mkdirSync(app.getPath('userData'), { recursive: true });
  const temporary = `${stateFile()}.tmp`;
  writeFileSync(temporary, JSON.stringify(stored, null, 2), 'utf8');
  renameSync(temporary, stateFile());
}

function readSkin(): Skin | null {
  if (!existsSync(skinFile())) return null;
  const bytes = readFileSync(skinFile());
  const check = checkSkinPng(bytes);
  if (!check.ok) return null;
  return {
    dataUrl: `data:image/png;base64,${bytes.toString('base64')}`,
    model: stored.skinModel,
    width: check.width,
    height: check.height,
  };
}

const state = (): AppState => toAppState(stored, readSkin());
const done = (): Result => ({ ok: true, value: state() });
const fail = (error: string): Result => ({ ok: false, error });
const commit = (): Result => {
  save();
  return done();
};

async function pick(event: IpcMainInvokeEvent, options: Electron.OpenDialogOptions): Promise<string | null> {
  const window = BrowserWindow.fromWebContents(event.sender);
  const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}

async function ensureBaseVersionFiles(
  fetcher: typeof fetch,
  mcDir: string,
  version: string,
  onProgress?: (message: string) => void,
): Promise<void> {
  const versionDir = join(mcDir, 'versions', version);
  const jsonPath = join(versionDir, `${version}.json`);
  const jarPath = join(versionDir, `${version}.jar`);

  const hasJson = existsSync(jsonPath);
  const hasJar = existsSync(jarPath);
  if (hasJson && hasJar) return;

  onProgress?.(`Checking base files for Minecraft ${version}...`);

  let versionJsonText: string | null = hasJson ? readFileSync(jsonPath, 'utf8') : null;
  if (!versionJsonText) {
    const manifestRes = await fetcher('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    if (!manifestRes.ok) {
      throw new Error(`Missing base version file for ${version}. Connect to the internet once to install it.`);
    }
    const manifest = (await manifestRes.json()) as {
      versions?: { id: string; url: string }[];
    };
    const entry = manifest.versions?.find((v) => v.id === version);
    if (!entry?.url) {
      throw new Error(`Missing base version file for ${version}. Connect to the internet once to install it.`);
    }
    const vjRes = await fetcher(entry.url);
    if (!vjRes.ok) {
      throw new Error(`Missing base version file for ${version}. Connect to the internet once to install it.`);
    }
    versionJsonText = await vjRes.text();
    mkdirSync(versionDir, { recursive: true });
    writeFileSync(jsonPath, versionJsonText, 'utf8');
  }

  if (!hasJar) {
    const parsed = JSON.parse(versionJsonText) as {
      downloads?: { client?: { url?: string } };
    };
    const clientUrl = parsed.downloads?.client?.url;
    if (!clientUrl) {
      throw new Error(`Missing base version file for ${version}. Connect to the internet once to install it.`);
    }
    onProgress?.(`Downloading Minecraft ${version} client jar...`);
    const jarRes = await fetcher(clientUrl);
    if (!jarRes.ok) {
      throw new Error(`Missing base version file for ${version}. Connect to the internet once to install it.`);
    }
    const buf = Buffer.from(await jarRes.arrayBuffer());
    mkdirSync(versionDir, { recursive: true });
    writeFileSync(jarPath, buf);
  }
}

export function registerIpc(
  isTrustedOrigin: (origin: string) => boolean,
  onGames: (games: Game[], hideWanted: boolean) => void,
): void {
  stored = load();

  // Every handler checks who is asking and turns crashes into a logged, readable error.
  const handle = (channel: string, fn: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!event.senderFrame || !isTrustedOrigin(event.senderFrame.origin)) {
        throw new Error('Blocked request from an unknown page.');
      }
      try {
        return await fn(event, ...args);
      } catch (error) {
        log('error', `${channel}: ${error instanceof Error ? error.stack : String(error)}`);
        throw new Error('Something went wrong. The launcher log has the details.');
      }
    });
  };

  const text = (value: unknown): string => (typeof value === 'string' ? value : '');
  const find = (id: unknown) => stored.instances.find((i) => i.id === id);

  handle('info', (): AppInfo => ({
    version: app.getVersion(),
    minecraftVersion: gameConfig.minecraftVersion,
    modNames: Object.values(gameConfig.modrinthMods).flat(),
    totalRamMb: machine().totalRamMb,
    maxRamMb: maxRamMb(machine().totalRamMb),
    modVersions: modVersions(),
  }));
  handle('state', () => state());
  handle('update:status', () => updateStatus());
  handle('update:check', () => checkForUpdates());
  handle('update:install', () => installUpdate());

  handle('settings:theme', (_e, theme) => {
    if (!isThemeValue(theme)) return fail('Unknown theme.');
    stored.settings.theme = theme;
    return commit();
  });
  handle('settings:ram', (_e, ram) => {
    stored.settings.ramMb = clampRam(Number(ram), machine().totalRamMb);
    return commit();
  });
  handle('settings:gameDir', async (event) => {
    const dir = await pick(event, { title: 'Choose the game folder', properties: ['openDirectory', 'createDirectory'] });
    if (!dir) return done();
    stored.settings.gameDir = dir;
    return commit();
  });
  handle('settings:java', async (event) => {
    const file = await pick(event, {
      title: 'Choose javaw.exe',
      properties: ['openFile'],
      filters: [{ name: 'Java', extensions: ['exe'] }],
    });
    if (!file) return done();
    if (!/^javaw?\.exe$/i.test(basename(file))) return fail('Choose a file named java.exe or javaw.exe.');
    stored.settings.javaPath = file;
    return commit();
  });
  handle('settings:clearJava', () => {
    stored.settings.javaPath = null;
    return commit();
  });
  handle('settings:offlineMode', (_e, enabled) => {
    stored.settings.offlineMode = Boolean(enabled);
    return commit();
  });

  const listedMods = () => Object.values(gameConfig.modrinthMods).flat();
  const includedMods = (instance: Instance) => (instance.preset === 'nomods' ? [] : listedMods());
  const chosenRam = (value: unknown) => (typeof value === 'number' ? clampRam(value, machine().totalRamMb) : null);

  handle('versions:list', async (): Promise<Result<VersionList>> => {
    try {
      return { ok: true, value: await listVersions(fetch) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  const watched = (instance: Instance): WatchedInstance => ({
    id: instance.id,
    dir: join(stored.settings.gameDir, 'instances', instance.id),
    label: `${instance.loader === 'fabric' ? 'Fabric' : 'Vanilla'} ${instance.version}`,
  });
  const running = (games: Game[]) => games.map(({ instanceId, since }) => ({ instanceId, since }));
  let refreshDiscord = () => {};
  const monitor = createGameMonitor({
    instances: () => stored.instances.map(watched),
    onChange: (games) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send('games:changed', running(games));
      onGames(games, stored.settings.hideWhilePlaying);
      refreshDiscord();
    },
  });
  // Tests stay off the real Discord.
  if (testEnv('DK_NO_LAUNCH') !== '1') {
    refreshDiscord = startDiscordStatus({
      appId: gameConfig.discordAppId,
      links: gameConfig.discordLinks,
      enabled: () => stored.settings.discordStatus,
      showServer: () => stored.settings.showServer,
      games: monitor.games,
    });
  }

  handle('games:list', () => running(monitor.games()));
  handle('games:stop', async (_e, id, force): Promise<Result<true>> => {
    const games = monitor.games().filter((game) => game.instanceId === id);
    try {
      for (const game of games) await stopProcess(game.pid, force === true);
      return { ok: true, value: true };
    } catch (error) {
      log('error', `stop: ${error instanceof Error ? error.message : String(error)}`);
      return { ok: false, error: 'The game did not accept the request to close. Press Force stop if it stays open.' };
    }
  });
  handle('settings:hideWhilePlaying', (_e, enabled) => {
    stored.settings.hideWhilePlaying = Boolean(enabled);
    return commit();
  });

  handle('settings:discordStatus', (_e, enabled) => {
    stored.settings.discordStatus = Boolean(enabled);
    const result = commit();
    refreshDiscord();
    return result;
  });

  handle('settings:showServer', (_e, enabled) => {
    stored.settings.showServer = Boolean(enabled);
    const result = commit();
    refreshDiscord();
    return result;
  });

  // Running from source, Windows has to be told which app Electron should open.
  const loginArgs = app.isPackaged ? ['--hidden'] : [`"${app.getAppPath()}"`, '--hidden'];
  handle('settings:openAtLogin', (_e, enabled) => {
    stored.settings.openAtLogin = Boolean(enabled);
    // Tests never change what starts with Windows.
    if (testEnv('DK_NO_LAUNCH') !== '1') {
      app.setLoginItemSettings({ openAtLogin: stored.settings.openAtLogin, path: process.execPath, args: loginArgs });
    }
    return commit();
  });
  handle('settings:downloads', (_e, count) => {
    stored.settings.downloads = clampDownloads(Number(count));
    return commit();
  });

  handle('instance:create', async (_e, name, options) => {
    if (stored.instances.length >= MAX_INSTANCES) return fail(`You can have up to ${MAX_INSTANCES} instances.`);
    const problem = instanceNameError(text(name), stored.instances);
    if (problem) return fail(problem);
    const chosen = (options ?? {}) as { loader?: unknown; version?: unknown; ramMb?: unknown; preset?: unknown };
    const loader = isLoader(chosen.loader) ? chosen.loader : 'fabric';
    const version = text(chosen.version).trim() || gameConfig.minecraftVersion;
    if (!isVersion(version)) return fail('That version name is not valid.');

    // The default needs no lookup, so creating it works without internet.
    if (version !== gameConfig.minecraftVersion) {
      let allowed = false;
      try {
        const list = await listVersions(fetch);
        allowed = list[loader].includes(version) || list.nonRelease[loader].includes(version);
      } catch {
        allowed = isVersion(version);
      }
      if (!allowed) {
        return fail(`Minecraft ${version} is not available for ${loader === 'fabric' ? 'Fabric' : 'Vanilla'}.`);
      }
    }

    const preset = loader === 'fabric' && isPreset(chosen.preset) ? chosen.preset : 'balanced';
    const instance = newInstance(text(name), { loader, version, ramMb: chosenRam(chosen.ramMb), preset });
    stored.instances.push(instance);
    stored.selectedInstanceId = instance.id;
    return commit();
  });
  handle('instance:rename', (_e, id, name) => {
    const instance = find(id);
    if (!instance) return fail('That instance no longer exists.');
    const problem = instanceNameError(text(name), stored.instances.filter((i) => i !== instance));
    if (problem) return fail(problem);
    instance.name = text(name).trim();
    return commit();
  });
  handle('instance:delete', (_e, id) => {
    if (!find(id)) return fail('That instance no longer exists.');
    stored.instances = stored.instances.filter((i) => i.id !== id);
    if (stored.selectedInstanceId === id) stored.selectedInstanceId = stored.instances[0]?.id ?? '';
    return commit();
  });
  handle('instance:select', (_e, id) => {
    const instance = find(id);
    if (!instance) return fail('That instance no longer exists.');
    stored.selectedInstanceId = instance.id;
    return commit();
  });
  handle('instance:ram', (_e, id, ramMb) => {
    const instance = find(id);
    if (!instance) return fail('That instance no longer exists.');
    instance.ramMb = chosenRam(ramMb);
    return commit();
  });

  // Mods are changed one at a time, and never while Play is writing the same folder.
  const withMods = async <T>(
    id: unknown,
    work: (instance: Instance, dir: string) => Promise<T> | T,
    writes = false,
    needsFabric = true,
  ): Promise<Result<T>> => {
    const instance = find(id);
    if (!instance) return { ok: false, error: 'That instance no longer exists.' };
    if (needsFabric && instance.loader !== 'fabric') return { ok: false, error: 'Mods and shaders need a Fabric instance.' };
    if (writes && playing) return { ok: false, error: 'Wait for the current download to finish.' };
    if (writes) playing = true;
    try {
      return { ok: true, value: await work(instance, join(stored.settings.gameDir, 'instances', instance.id)) };
    } catch (error) {
      log('error', `mods: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    } finally {
      if (writes) playing = false;
    }
  };
  const modId = (value: unknown): string => {
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(text(value))) throw new Error('That mod was not understood.');
    return text(value);
  };
  handle('mods:list', (_e, id) => withMods<InstanceMods>(id, (_i, dir) => listMods(dir, includedMods(_i))));
  handle('mods:search', (_e, id, query) =>
    withMods<ModHit[]>(id, (instance) => searchMods(fetch, text(query).slice(0, 80), instance.version)));
  handle('mods:install', (_e, id, mod, title) =>
    withMods<InstanceMods>(id, (instance, dir) =>
      addMod(fetch, dir, includedMods(instance), instance.version, { id: modId(mod), title: text(title).slice(0, 80) || text(mod) }, stored.settings.downloads), true));
  handle('mods:remove', (_e, id, mod) =>
    withMods<InstanceMods>(id, (instance, dir) => removeMod(fetch, dir, includedMods(instance), instance.version, modId(mod), stored.settings.downloads), true));


  // Resource packs work on any instance; shaders run through a Fabric mod.
  const packKind = (value: unknown): PackKind => (value === 'shader' ? 'shader' : 'resourcepack');
  const withPacks = <T>(id: unknown, kind: unknown, work: (instance: Instance, dir: string) => Promise<T> | T, writes = false) =>
    withMods<T>(id, work, writes, packKind(kind) === 'shader');
  handle('packs:list', (_e, id, kind) => withPacks<InstancePacks>(id, kind, (_i, dir) => listPacks(dir, packKind(kind))));
  handle('packs:search', (_e, id, kind, query) =>
    withPacks<ModHit[]>(id, kind, (instance) => searchPacks(fetch, packKind(kind), text(query).slice(0, 80), instance.version)));
  handle('packs:install', (_e, id, kind, pack, title) =>
    withPacks<InstancePacks>(id, kind, async (instance, dir) => {
      // Iris goes in first: without it a shader would do nothing. A copy added by hand counts too.
      const hasIris = () => readExtraMods(dir).some((mod) => mod.id === IRIS.id)
        || listMods(dir, []).other.some((name) => /^iris/i.test(name));
      if (packKind(kind) === 'shader' && !hasIris()) {
        await addMod(fetch, dir, includedMods(instance), instance.version, IRIS, stored.settings.downloads);
      }
      return addPack(fetch, dir, packKind(kind), instance.version, { id: modId(pack), title: text(title).slice(0, 80) || text(pack) });
    }, true));
  handle('packs:remove', (_e, id, kind, pack) =>
    withPacks<InstancePacks>(id, kind, (_i, dir) => removePack(dir, packKind(kind), modId(pack)), true));

  handle('skin:choose', async (event) => {
    const file = await pick(event, {
      title: 'Choose a skin',
      properties: ['openFile'],
      filters: [{ name: 'PNG image', extensions: ['png'] }],
    });
    if (!file) return done();
    // Check the size before reading, so a huge file is never loaded.
    if (statSync(file).size > MAX_SKIN_BYTES) {
      return fail(`The file is too big. Skins must be under ${MAX_SKIN_BYTES / 1024} KB.`);
    }
    const bytes = readFileSync(file);
    const check = checkSkinPng(bytes);
    if (!check.ok) return fail(check.reason);
    mkdirSync(app.getPath('userData'), { recursive: true });
    writeFileSync(skinFile(), bytes);
    log('info', `Skin chosen (${check.width}x${check.height})`);
    return done();
  });
  handle('skin:model', (_e, model) => {
    if (!isSkinModel(model)) return fail('Unknown skin model.');
    stored.skinModel = model;
    return commit();
  });
  handle('skin:remove', () => {
    rmSync(skinFile(), { force: true });
    return done();
  });

  handle('settings:playerName', (_e, value) => {
    const name = text(value).trim();
    const problem = name ? usernameError(name) : null;
    if (problem) return fail(problem);
    stored.settings.playerName = name || null;
    return commit();
  });

  handle('play', async (event): Promise<PlayResult> => {
    if (playing) return { ok: false, code: 'busy', error: 'Play is already getting things ready.' };
    playing = true;
    try {
      if (stored.instances.length === 0) return { ok: false, error: 'Create an instance first.' };
      const offline = stored.settings.offlineMode;
      const dryRun = testEnv('DK_NO_LAUNCH') === '1';
      const launcher = offline || dryRun ? null : await findOfficialLauncher();
      if (!offline && !dryRun && !launcher) {
        return { ok: false, code: 'no-launcher', error: 'The official Minecraft Launcher is not installed on this PC.' };
      }
      if (!offline && !dryRun && (await isLauncherRunning())) {
        return { ok: false, code: 'launcher-open', error: 'Close the Minecraft Launcher first, then press Play again.' };
      }

      const playerName = stored.settings.playerName ?? skinAccount.session()?.username ?? null;
      if (offline) {
        if (!playerName) {
          return { ok: false, error: 'Set a Minecraft name on the Skins screen before launching in offline mode.' };
        }
        const nameProblem = usernameError(playerName);
        if (nameProblem) return { ok: false, error: nameProblem };
      }

      const mcDir = minecraftDir();
      const instance = stored.instances.find((i) => i.id === stored.selectedInstanceId) ?? stored.instances[0];
      const instanceDir = join(stored.settings.gameDir, 'instances', instance.id);
      const nativesDir = join(instanceDir, 'natives');
      const versionId =
        instance.loader === 'fabric'
          ? fabricVersionId(instance.version, gameConfig.fabricLoaderVersion)
          : instance.version;

      try {
        await ensureBaseVersionFiles(fetch, mcDir, instance.version, (message) => {
          if (!event.sender.isDestroyed()) event.sender.send('play:progress', message);
        });
      } catch (err) {
        if (offline) {
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : `Missing base version file for ${instance.version}. Connect to the internet once to install it.`,
          };
        }
        throw err;
      }

      // Which Java this Minecraft version needs, and whether the Java you chose fits it.
      let base: ReturnType<typeof loadMergedVersion> | undefined;
      try {
        base = loadMergedVersion(mcDir, instance.version);
      } catch {
        base = undefined;
      }
      const own = await ownJavaFor(stored.settings.javaPath, base?.javaMajorVersion);
      if (own.note) {
        log('info', own.note);
        if (!event.sender.isDestroyed()) event.sender.send('play:progress', own.note);
      }

      const report = await prepareInstance({
        fetcher: fetch,
        mcDir,
        settings: { ...stored.settings, javaPath: own.path },
        instance,
        allIds: stored.instances.map((i) => i.id),
        game: {
          minecraftVersion: gameConfig.minecraftVersion,
          fabricLoaderVersion: gameConfig.fabricLoaderVersion,
          optionsDataVersion: gameConfig.optionsDataVersion,
          mods: listedMods(),
        },
        skinFile: skinFile(),
        skinModel: stored.skinModel,
        serviceUrl: skinAccount.serviceUrl(),
        accountName: skinAccount.session()?.username ?? null,
        ownModJar: join(modFolder(), `dklauncher-${instance.version}.jar`),
        offline,
        progress: (message) => {
          if (!event.sender.isDestroyed()) event.sender.send('play:progress', message);
        },
      });

      const directLaunch = offline && !dryRun && Boolean(playerName);

      if (directLaunch && playerName) {
        // Your own Java if it is the one this version needs; otherwise the Java Mojang provides for it.
        let javaPath = own.path;
        if (!javaPath) {
          const platformKey = runtimePlatform(arch());
          if (!platformKey) return { ok: false, error: 'This PC cannot download Java automatically. Choose javaw.exe under Settings > Java.' };
          javaPath = await ensureJavaRuntime({
            fetcher: fetch,
            runtimeDir: join(app.getPath('userData'), 'runtime'),
            component: base?.javaComponent ?? fallbackComponent(base?.javaMajorVersion),
            platform: platformKey,
            concurrency: stored.settings.downloads,
            onProgress: (message) => {
              if (!event.sender.isDestroyed()) event.sender.send('play:progress', message);
            },
          });
        }
        const os = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'osx' : 'linux';
        const platform: Platform = { os, arch: arch(), osVersion: release() };
        const child = await spawnMinecraft({
          fetcher: fetch,
          javaPath,
          rootDir: mcDir,
          gameDir: instanceDir,
          nativesDir,
          versionId,
          ramMb: instance.ramMb ?? stored.settings.ramMb,
          account: { type: 'offline', name: playerName },
          platform,
          launcherName: 'DK Launcher',
          launcherVersion: app.getVersion(),
          concurrency: stored.settings.downloads,
          onProgress: (message) => {
            if (!event.sender.isDestroyed()) event.sender.send('play:progress', message);
          },
        });
        if (child.pid) monitor.started(child.pid, watched(instance));
      }
      monitor.expect();

      log('info', `Play: ${report.profileName} ready with ${report.modCount} mods (skin: ${report.skin})`);
      return { ok: true, value: report };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log('error', `play: ${error instanceof Error ? (error.stack ?? message) : message}`);
      return { ok: false, error: message };
    } finally {
      playing = false;
    }
  });
  handle('launcher:download', () => shell.openExternal(LAUNCHER_DOWNLOAD_PAGE));

  // Account problems are expected (wrong password, taken name), so they come back as messages.
  const account = async (work: () => Promise<AccountReply>): Promise<Result<AccountReply>> => {
    try {
      return { ok: true, value: await work() };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  };
  handle('account:status', () => skinAccount.status());
  handle('account:act', (_e, action) => account(() => skinAccount.act(action as AccountAction)));
  handle('account:upload', () =>
    account(() => {
      const skin = readSkin();
      if (!skin) throw new Error('Choose a skin PNG first.');
      return skinAccount.uploadSkin(readFileSync(skinFile()), skin.model);
    }),
  );

  handle('log:read', () => readLogTail());
  handle('log:game', () => readGameLog(join(stored.settings.gameDir, 'instances', stored.selectedInstanceId)));
  handle('log:error', (_e, message) => log('error', `screen: ${text(message)}`));
  handle('log:open', async () => {
    mkdirSync(logDir(), { recursive: true });
    await shell.openPath(logDir());
  });
  handle('instance:openFolder', async (_e, id) => {
    const instance = find(id);
    if (!instance) return;
    const folder = join(stored.settings.gameDir, 'instances', instance.id);
    // A new instance has no folder until its first Play.
    mkdirSync(folder, { recursive: true });
    await shell.openPath(folder);
  });
  handle('clipboard:write', (_e, value) => clipboard.writeText(text(value).slice(0, 20000)));
}