/**
 * Puts the chosen skin where CustomSkinLoader reads it, and our server for everyone's skins and capes, at the top of its list.
 * (Its own LocalSkin entry comes after Mojang's, so ours has to be first.)
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { SkinModel } from '../../common/api';
import { readJson, writeAtomic } from './files';

const LOCAL = 'DKLauncher';
const SERVICE = 'DKService';

interface Entry {
  name: string;
  type: 'Legacy';
  checkPNG: false;
  skin: string;
  cape?: string;
  model: string;
}

export function setUpSkin(
  instanceDir: string,
  own: { file: string; model: SkinModel; playerName: string } | null,
  serviceUrl: string | null = null,
): void {
  const base = join(instanceDir, 'CustomSkinLoader');
  const configFile = join(base, 'CustomSkinLoader.json');
  const entries: Entry[] = [];

  // Order matters: the player's own file first, then our server, then the mod's defaults.
  if (own) {
    writeAtomic(join(base, 'LocalSkin', 'skins', `${own.playerName}.png`), readFileSync(own.file));
    entries.push({
      name: LOCAL, type: 'Legacy', checkPNG: false,
      skin: 'LocalSkin/skins/{USERNAME}.png', model: own.model === 'slim' ? 'slim' : 'default',
    });
  }
  if (serviceUrl) {
    entries.push({
      name: SERVICE, type: 'Legacy', checkPNG: false,
      skin: `${serviceUrl}/skins/{USERNAME}.png`, cape: `${serviceUrl}/capes/{USERNAME}.png`, model: 'auto',
    });
  }

  if (existsSync(configFile)) {
    let config: { loadlist?: { name?: string }[] } | undefined;
    try {
      config = readJson(configFile) as typeof config;
    } catch {
      config = undefined; // The mod replaces a damaged file itself.
    }
    if (config && Array.isArray(config.loadlist)) {
      const others = config.loadlist.filter((item) => item?.name !== LOCAL && item?.name !== SERVICE);
      config.loadlist = [...entries, ...others];
      writeAtomic(configFile, JSON.stringify(config, null, 2));
      return;
    }
  }
  // First run: the mod has no config yet and adds "extra list" files to the top of its own.
  [1, 2].forEach((number) => rmSync(join(base, 'ExtraList', `dklauncher-${number}.json`), { force: true }));
  entries.forEach((entry, index) =>
    writeAtomic(join(base, 'ExtraList', `dklauncher-${index + 1}.json`), JSON.stringify(entry, null, 2)));
}
