/** Everything the Play button does, in order. */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Instance, PlayReport, Settings, SkinModel } from '../../common/api';
import { writeAtomic, type Fetch } from './files';
import { readExtraMods } from './extraMods';
import { planMods } from './fit';
import { installMods } from './mods';
import { applyPreset } from './presets';
import { fabricVersionId, hasLauncherProfiles, installFabricVersion, writeProfiles } from './profile';
import { setUpSkin } from './skinSetup';

const SKIN_MOD = 'customskinloader';

export interface PlayInput {
  fetcher: Fetch;
  mcDir: string;
  settings: Settings;
  instance: Instance;
  allIds: string[];
  /** minecraftVersion is the one our own mod and the presets were made for. */
  game: { minecraftVersion: string; fabricLoaderVersion: string; optionsDataVersion: number; mods: string[] };
  skinFile: string;
  skinModel: SkinModel;
  /** Our skin server, once it is online. */
  serviceUrl: string | null;
  accountName: string | null;
  /** Our own mod built for this instance's version; the file is absent if there is none. */
  ownModJar: string;
  offline?: boolean;
  progress: (message: string) => void;
}

export async function prepareInstance(input: PlayInput): Promise<PlayReport> {
  const { fetcher, mcDir, settings, instance, game, offline = false, progress } = input;
  if (!offline && !hasLauncherProfiles(mcDir)) {
    throw new Error('Open the official Minecraft Launcher once and sign in, close it, then press Play again.');
  }
  const instanceDir = join(settings.gameDir, 'instances', instance.id);
  mkdirSync(instanceDir, { recursive: true });
  const modsDir = join(instanceDir, 'mods');
  const version = instance.version;
  const fabric = instance.loader === 'fabric';
  const builtFor = version === game.minecraftVersion;
  // "No mods" skips preset overrides while still installing mods and dklauncher.jar on Fabric.
  const applyPresets = fabric && builtFor;

  let modCount = 0;
  const skipped: string[] = [];
  let versionId = version;

  if (fabric) {
    const extras = readExtraMods(instanceDir);
    const wanted = Array.from(new Set([...game.mods, ...extras.map((mod) => mod.id)]));
    const install = async () => {
      progress('Checking for mod updates...');
      const resolved = await planMods(fetcher, instanceDir, wanted, version, settings.downloads);
      mkdirSync(modsDir, { recursive: true });
      await installMods(fetcher, instanceDir, resolved.files,
        (done, total) => progress(`Downloading mods: ${done} of ${total}...`), settings.downloads, resolved.bytes);
      modCount = resolved.files.length;
      skipped.push(...resolved.skipped.map((id) => extras.find((mod) => mod.id === id)?.title ?? id));
    };

    if (offline) {
      progress('Checking cached mods...');
      try {
        await install();
      } catch {
        if (!existsSync(modsDir)) {
          throw new Error('Mods are not downloaded yet for this instance. Connect to the internet once before playing offline.');
        }
        progress('Using cached mods...');
      }
    } else {
      mkdirSync(modsDir, { recursive: true });
      await install();
    }

    mkdirSync(modsDir, { recursive: true });
    // Copy our own mod when available for Fabric instances.
    if (existsSync(input.ownModJar)) writeAtomic(join(modsDir, 'dklauncher.jar'), readFileSync(input.ownModJar));

    progress('Adding Fabric...');
    versionId = fabricVersionId(version, game.fabricLoaderVersion);
    const fabricFile = join(mcDir, 'versions', versionId, `${versionId}.json`);
    try {
      await installFabricVersion(fetcher, mcDir, version, game.fabricLoaderVersion);
    } catch (err) {
      if (!offline || !existsSync(fabricFile)) {
        if (offline) {
          throw new Error('Fabric is not installed locally yet. Connect to the internet once before playing offline.');
        }
        throw err;
      }
      progress('Using cached Fabric...');
    }
  }

  // The preset's settings were read from the built-for version, so other versions are left as they are.
  if (applyPresets && instance.preset !== 'nomods') {
    progress('Applying your preset...');
    applyPreset(instanceDir, instance.preset, game.optionsDataVersion);
  }

  const hasSkin = existsSync(input.skinFile);
  const playerName = settings.playerName ?? input.accountName;
  const supported = fabric && !skipped.includes(SKIN_MOD);
  // Skip skin setup completely when no skin file exists.
  const ready = hasSkin && supported && !!playerName;
  // Without a skin of their own, a player still sees the skins and capes of others.
  if (supported && (hasSkin || input.serviceUrl)) {
    progress('Setting up skins and capes...');
    const own = ready ? { file: input.skinFile, model: input.skinModel, playerName: playerName! } : null;
    setUpSkin(instanceDir, own, input.serviceUrl);
  }

  let profileName = `DK - ${instance.name}`;
  if (!offline) {
    progress('Adding the profile to the Minecraft Launcher...');
    profileName = writeProfiles({
      mcDir,
      versionId,
      selected: { id: instance.id, name: instance.name, gameDir: instanceDir },
      allIds: input.allIds,
      ramMb: instance.ramMb ?? settings.ramMb,
      // A hand-picked Java suits the built-for version; other versions may need a different one.
      javaPath: builtFor ? settings.javaPath : null,
    });
  }

  const skin = !hasSkin ? 'none' : ready ? 'applied' : supported ? 'needs-name' : 'unavailable';
  return { profileName, modCount, skin, skipped };
}