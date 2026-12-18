/** Types shared by the main process, the preload bridge and the screens. */
import type { Cape } from '../../../shared/cosmetics';
import type { SkinModel } from '../../../shared/skin';

export type { Cape, SkinModel };
export type Theme = 'sunset' | 'night';
/** How a Fabric instance is set up. 'nomods' is Fabric with nothing added to it. */
export type Preset = 'balanced' | 'maxfps' | 'nomods';

export type Loader = 'fabric' | 'vanilla';

export interface Instance {
  id: string;
  name: string;
  preset: Preset;
  loader: Loader;
  /** The Minecraft version, for example 1.21.11 or a snapshot/beta ID. */
  version: string;
  /** null means "use the memory chosen in Settings". */
  ramMb: number | null;
}

export interface NewInstanceOptions {
  /** Only used for Fabric. */
  preset?: Preset;
  loader: Loader;
  version: string;
  ramMb: number | null;
}

/** Release versions (newest first) plus optional non-release/snapshot/beta lists. */
export interface VersionList {
  vanilla: string[];
  fabric: string[];
  nonRelease: {
    vanilla: string[];
    fabric: string[];
  };
}

export interface ModHit {
  id: string;
  title: string;
  description: string;
  downloads: number;
  iconUrl: string | null;
}

export interface InstanceMods {
  /** Mods the player installed from the launcher. */
  installed: { id: string; title: string }[];
  /** Mods DK Launcher adds to every Fabric instance, where the version has them. */
  included: string[];
  /** Files put in the mods folder by hand. The launcher leaves these alone. */
  other: string[];
}

export type PackKind = 'resourcepack' | 'shader';

export interface InstancePacks {
  /** Packs installed from the launcher. */
  installed: { id: string; title: string }[];
  /** Files put in the folder by hand. The launcher leaves these alone. */
  other: string[];
}

export interface Settings {
  theme: Theme;
  ramMb: number;
  /** null means "let the official Minecraft Launcher use its own Java". */
  javaPath: string | null;
  gameDir: string;
  /** The in-game name, used to show the chosen skin. */
  playerName: string | null;
  offlineMode: boolean;
  /** Whether Discord friends can see that the launcher or a game is open. */
  discordStatus: boolean;
  /** Whether that status also names the server, when it has a public domain name. */
  showServer: boolean;
  /** Start in the tray when the player signs in to Windows. */
  openAtLogin: boolean;
  /** How many mod files are downloaded at the same time. */
  downloads: number;
  /** Leave the taskbar while a game runs, and come back when it closes. */
  hideWhilePlaying: boolean;
}

export interface Skin {
  dataUrl: string;
  model: SkinModel;
  width: number;
  height: number;
}

export interface AppState {
  settings: Settings;
  instances: Instance[];
  selectedInstanceId: string;
  skin: Skin | null;
}

export interface AppInfo {
  version: string;
  minecraftVersion: string;
  modNames: string[];
  totalRamMb: number;
  /** The most memory an instance may get: all but 2 GB. */
  maxRamMb: number;
  /** Versions our own in-game mod has been built for, newest first. */
  modVersions: string[];
}

export interface PlayReport {
  profileName: string;
  modCount: number;
  skin: 'applied' | 'needs-name' | 'none' | 'unavailable';
  /** Included mods left out because they have no build for this version. */
  skipped: string[];
}

export type PlayResult =
  | { ok: true; value: PlayReport }
  | { ok: false; error: string; code?: 'no-launcher' | 'launcher-open' | 'busy' };

export type Result<T = AppState> = { ok: true; value: T } | { ok: false; error: string };

export interface RunningGame {
  instanceId: string;
  /** When the game started, in milliseconds. */
  since: number;
}

export interface AccountStatus {
  configured: boolean;
  username: string | null;
  email: string | null;
  /** An address waiting for its emailed code. It is not saved until the code is typed. */
  pendingEmail: string | null;
  skinUrl: string | null;
  cape: Cape;
}

export type AccountAction =
  | { type: 'signUp'; username: string; password: string; email?: string }
  | { type: 'signIn'; username: string; password: string }
  | { type: 'signOut'; everywhere: boolean }
  | { type: 'changeUsername'; username: string; password: string }
  | { type: 'addEmail'; email: string; password: string }
  | { type: 'verifyEmail'; code: string }
  | { type: 'removeEmail'; password: string }
  | { type: 'changePassword'; password: string; newPassword: string }
  | { type: 'deleteAccount'; password: string }
  | { type: 'requestReset'; username: string }
  | { type: 'resetWithCode'; username: string; code: string; newPassword: string }
  | { type: 'removeSkin' }
  | { type: 'setCape'; cape: Cape };

export interface AccountReply {
  status: AccountStatus;
  message?: string;
}

/** Where the launcher's own update stands. 'off' means this copy does not update itself. */
export type UpdateStatus =
  | { state: 'off' }
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'none' }
  | { state: 'downloading'; percent: number; version: string }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string };

export interface LauncherApi {
  getUpdate(): Promise<UpdateStatus>;
  checkForUpdates(): Promise<UpdateStatus>;
  installUpdate(): Promise<void>;
  onUpdate(listener: (status: UpdateStatus) => void): () => void;
  setOfflineMode(enabled: boolean): Promise<Result>;
  setDiscordStatus(enabled: boolean): Promise<Result>;
  setShowServer(enabled: boolean): Promise<Result>;
  setOpenAtLogin(enabled: boolean): Promise<Result>;
  setDownloads(count: number): Promise<Result>;
  setHideWhilePlaying(enabled: boolean): Promise<Result>;
  getGames(): Promise<RunningGame[]>;
  onGames(listener: (games: RunningGame[]) => void): () => void;
  stopGame(instanceId: string, force: boolean): Promise<Result<true>>;
  getAccount(): Promise<AccountStatus>;
  account(action: AccountAction): Promise<Result<AccountReply>>;
  uploadSkin(): Promise<Result<AccountReply>>;
  getInfo(): Promise<AppInfo>;
  getState(): Promise<AppState>;
  setTheme(theme: Theme): Promise<Result>;
  setRam(ramMb: number): Promise<Result>;
  chooseGameDir(): Promise<Result>;
  chooseJava(): Promise<Result>;
  clearJava(): Promise<Result>;
  createInstance(name: string, options?: NewInstanceOptions): Promise<Result>;
  setInstanceRam(id: string, ramMb: number | null): Promise<Result>;
  getVersions(): Promise<Result<VersionList>>;
  listMods(id: string): Promise<Result<InstanceMods>>;
  searchMods(id: string, query: string): Promise<Result<ModHit[]>>;
  installMod(id: string, modId: string, title: string): Promise<Result<InstanceMods>>;
  removeMod(id: string, modId: string): Promise<Result<InstanceMods>>;
  listPacks(id: string, kind: PackKind): Promise<Result<InstancePacks>>;
  searchPacks(id: string, kind: PackKind, query: string): Promise<Result<ModHit[]>>;
  installPack(id: string, kind: PackKind, packId: string, title: string): Promise<Result<InstancePacks>>;
  removePack(id: string, kind: PackKind, packId: string): Promise<Result<InstancePacks>>;
  renameInstance(id: string, name: string): Promise<Result>;
  deleteInstance(id: string): Promise<Result>;
  selectInstance(id: string): Promise<Result>;
  chooseSkin(): Promise<Result>;
  setSkinModel(model: SkinModel): Promise<Result>;
  removeSkin(): Promise<Result>;
  setPlayerName(name: string): Promise<Result>;
  play(): Promise<PlayResult>;
  onPlayProgress(listener: (message: string) => void): () => void;
  getMinecraftLauncher(): Promise<void>;
  readLog(): Promise<string>;
  readGameLog(): Promise<string>;
  logError(message: string): Promise<void>;
  openLogFolder(): Promise<void>;
  /** Opens the instance's game folder in the file explorer. */
  openInstanceFolder(id: string): Promise<void>;
  copyText(text: string): Promise<void>;
}