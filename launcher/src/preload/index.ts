import { contextBridge, ipcRenderer } from 'electron';
import type { LauncherApi } from '../common/api';

// Only these named actions reach the main process. The screens get no Node access.
const call = (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args);

const api: LauncherApi = {
  getUpdate: () => call('update:status'),
  checkForUpdates: () => call('update:check'),
  installUpdate: () => call('update:install'),
  onUpdate: (listener) => {
    const forward = (_event: unknown, status: Parameters<typeof listener>[0]) => listener(status);
    ipcRenderer.on('update:changed', forward);
    return () => ipcRenderer.removeListener('update:changed', forward);
  },
  getAccount: () => call('account:status'),
  account: (action) => call('account:act', action),
  uploadSkin: () => call('account:upload'),
  getInfo: () => call('info'),
  getState: () => call('state'),
  setTheme: (theme) => call('settings:theme', theme),
  setRam: (ramMb) => call('settings:ram', ramMb),
  chooseGameDir: () => call('settings:gameDir'),
  chooseJava: () => call('settings:java'),
  clearJava: () => call('settings:clearJava'),
  createInstance: (name, options) => call('instance:create', name, options),
  setInstanceRam: (id, ramMb) => call('instance:ram', id, ramMb),
  getVersions: () => call('versions:list'),
  listMods: (id) => call('mods:list', id),
  searchMods: (id, query) => call('mods:search', id, query),
  installMod: (id, modId, title) => call('mods:install', id, modId, title),
  removeMod: (id, modId) => call('mods:remove', id, modId),
  listPacks: (id, kind) => call('packs:list', id, kind),
  searchPacks: (id, kind, query) => call('packs:search', id, kind, query),
  installPack: (id, kind, packId, title) => call('packs:install', id, kind, packId, title),
  removePack: (id, kind, packId) => call('packs:remove', id, kind, packId),
  renameInstance: (id, name) => call('instance:rename', id, name),
  deleteInstance: (id) => call('instance:delete', id),
  selectInstance: (id) => call('instance:select', id),
  chooseSkin: () => call('skin:choose'),
  setSkinModel: (model) => call('skin:model', model),
  removeSkin: () => call('skin:remove'),
  setPlayerName: (name) => call('settings:playerName', name),
  setOfflineMode: (enabled) => call('settings:offlineMode', enabled),
  setDiscordStatus: (enabled) => call('settings:discordStatus', enabled),
  setShowServer: (enabled) => call('settings:showServer', enabled),
  setOpenAtLogin: (enabled) => call('settings:openAtLogin', enabled),
  setDownloads: (count) => call('settings:downloads', count),
  setHideWhilePlaying: (enabled) => call('settings:hideWhilePlaying', enabled),
  getGames: () => call('games:list'),
  onGames: (listener) => {
    const forward = (_event: unknown, games: Parameters<typeof listener>[0]) => listener(games);
    ipcRenderer.on('games:changed', forward);
    return () => ipcRenderer.removeListener('games:changed', forward);
  },
  stopGame: (instanceId, force) => call('games:stop', instanceId, force),
  play: () => call('play'),
  onPlayProgress: (listener) => {
    // Only the text is passed on, never the Electron event.
    const forward = (_event: unknown, message: string) => listener(message);
    ipcRenderer.on('play:progress', forward);
    return () => ipcRenderer.removeListener('play:progress', forward);
  },
  getMinecraftLauncher: () => call('launcher:download'),
  readLog: () => call('log:read'),
  readGameLog: () => call('log:game'),
  logError: (message) => call('log:error', message),
  openLogFolder: () => call('log:open'),
  openInstanceFolder: (id) => call('instance:openFolder', id),
  copyText: (text) => call('clipboard:write', text),
};

contextBridge.exposeInMainWorld('launcher', api);