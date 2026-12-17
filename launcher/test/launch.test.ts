import { describe, expect, it } from 'vitest';
import { offlineUuid } from '../src/main/launch/offlineUuid';
import { buildLaunchCommand } from '../src/main/launch/launchArgs';
import { parseVersion, type Version } from '../src/main/launch/versionJson';

const sampleVersion: Version = parseVersion(
  JSON.stringify({
    id: '1.21.4',
    type: 'release',
    mainClass: 'net.minecraft.client.main.Main',
    assetIndex: { id: '17' },
    libraries: [],
    arguments: {
      game: ['--username', '${auth_player_name}', '--uuid', '${auth_uuid}', '--accessToken', '${auth_access_token}'],
      jvm: ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}'],
    },
  }),
);

describe('buildLaunchCommand offline mode', () => {
  it('builds launch arguments for an offline account without owner credentials', () => {
    const cmd = buildLaunchCommand({
      version: sampleVersion,
      platform: { os: 'windows', arch: 'x64', osVersion: '10.0' },
      account: { type: 'offline', name: 'DK_Tester' },
      rootDir: '/mc',
      gameDir: '/mc/instances/survival',
      nativesDir: '/mc/versions/1.21.4/natives',
      ramMb: 4096,
      launcherName: 'DK Launcher',
      launcherVersion: '0.1.0',
    });

    expect(cmd.args).toContain('-Xmx4096M');
    const userIdx = cmd.args.indexOf('--username');
    expect(userIdx).toBeGreaterThan(-1);
    expect(cmd.args[userIdx + 1]).toBe('DK_Tester');

    const uuidIdx = cmd.args.indexOf('--uuid');
    expect(uuidIdx).toBeGreaterThan(-1);
    expect(cmd.args[uuidIdx + 1]).toBe(offlineUuid('DK_Tester').replaceAll('-', ''));

    const tokenIdx = cmd.args.indexOf('--accessToken');
    expect(tokenIdx).toBeGreaterThan(-1);
    expect(cmd.args[tokenIdx + 1]).toBe('0');
  });

  it('rejects invalid offline player names', () => {
    expect(() =>
      buildLaunchCommand({
        version: sampleVersion,
        platform: { os: 'windows', arch: 'x64', osVersion: '10.0' },
        account: { type: 'offline', name: 'bad name!' },
        rootDir: '/mc',
        gameDir: '/mc/instances/survival',
        nativesDir: '/mc/versions/1.21.4/natives',
        ramMb: 4096,
        launcherName: 'DK Launcher',
        launcherVersion: '0.1.0',
      }),
    ).toThrow();
  });
});