/**
 * Builds the Java command line for a parsed version.
 */
import { join, delimiter } from 'node:path';
import { usernameError } from '../../../../shared/username';
import { offlineUuid } from './offlineUuid';
import { allowed, libraryFiles, type Argument, type Platform, type Version } from './versionJson';

/** What Microsoft sign-in gives after it has checked that the account owns Java Edition. */
export interface OwnerAccount {
  name: string;
  uuid: string;
  accessToken: string;
  xuid?: string;
  clientId?: string;
}

export type Account =
  | ({ type: 'microsoft' } & OwnerAccount)
  | { type: 'offline'; name: string; owner?: OwnerAccount };

export interface LaunchOptions {
  version: Version;
  platform: Platform;
  account: Account;
  /** Holds versions/, libraries/ and assets/. */
  rootDir: string;
  /** The instance folder: saves, mods, options. */
  gameDir: string;
  nativesDir: string;
  ramMb: number;
  launcherName: string;
  launcherVersion: string;
  resolution?: { width: number; height: number };
}

export interface LaunchCommand {
  /** Everything after the java executable, ready for spawn() without a shell. */
  args: string[];
  classpath: string[];
}

function identity(account: Account) {
  if (account.type === 'offline') {
    const problem = usernameError(account.name);
    if (problem) throw new Error(problem);
    // No Microsoft token is handed to an offline game.
    return {
      name: account.name,
      uuid: offlineUuid(account.name),
      token: '0',
      xuid: '0',
      clientId: '0',
      userType: 'legacy',
    };
  }

  if (!account.accessToken || !account.uuid) {
    throw new Error('Sign in with a Microsoft account that owns Minecraft: Java Edition first.');
  }
  return {
    name: account.name,
    uuid: account.uuid,
    token: account.accessToken,
    xuid: account.xuid ?? '0',
    clientId: account.clientId ?? '0',
    userType: 'msa',
  };
}

export function buildLaunchCommand(options: LaunchOptions): LaunchCommand {
  const { version, platform, account, rootDir, gameDir } = options;
  const who = identity(account);
  if (!version.mainClass) throw new Error(`${version.id} has no main class.`);
  if (!Number.isInteger(options.ramMb) || options.ramMb < 512) throw new Error('Give the game at least 512 MB of memory.');

  const libraryDir = join(rootDir, 'libraries');
  const classpath = [
    ...libraryFiles(version, platform).map((file) => join(libraryDir, file.path)),
    join(rootDir, 'versions', version.jar, `${version.jar}.jar`),
  ];

  const features = { has_custom_resolution: !!options.resolution };
  const values: Record<string, string> = {
    auth_player_name: who.name,
    auth_uuid: who.uuid.replaceAll('-', ''),
    auth_access_token: who.token,
    auth_xuid: who.xuid,
    clientid: who.clientId,
    user_type: who.userType,
    user_properties: '{}',
    auth_session: who.token,
    version_name: version.id,
    version_type: version.type,
    game_directory: gameDir,
    assets_root: join(rootDir, 'assets'),
    game_assets: join(rootDir, 'assets', 'virtual', 'legacy'),
    assets_index_name: version.assetIndex?.id ?? version.assets ?? version.jar,
    natives_directory: options.nativesDir,
    library_directory: libraryDir,
    classpath: classpath.join(delimiter),
    classpath_separator: delimiter,
    launcher_name: options.launcherName,
    launcher_version: options.launcherVersion,
    resolution_width: String(options.resolution?.width ?? ''),
    resolution_height: String(options.resolution?.height ?? ''),
  };

  // Filled in one pass, so a value that itself looks like ${...} is left alone.
  const fill = (part: string): string =>
    part.replace(/\$\{([a-zA-Z_]+)\}/g, (whole, name: string) => values[name] ?? whole);
  const expand = (args: Argument[]): string[] =>
    args.flatMap((argument) => {
      if (typeof argument === 'string') return [fill(argument)];
      if (!allowed(argument.rules, platform, features)) return [];
      return [argument.value].flat().map(fill);
    });

  const logging = version.logging
    ? [version.logging.argument.replace('${path}', join(rootDir, 'assets', 'log_configs', version.logging.file.id))]
    : [];

  return {
    args: [
      `-Xmx${options.ramMb}M`,
      ...expand(version.jvmArguments),
      ...logging,
      version.mainClass,
      ...expand(version.gameArguments),
    ],
    classpath,
  };
}