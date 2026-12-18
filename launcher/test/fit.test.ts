import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sha512 } from '../src/main/install/files';
import { fits, jarNeeds, planMods } from '../src/main/install/fit';

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'dk-fit-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** The smallest zip with one compressed fabric.mod.json in it. */
function jar(json: object): Buffer {
  const name = Buffer.from('fabric.mod.json');
  const body = deflateRawSync(Buffer.from(JSON.stringify(json)));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(body.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(local.length + name.length + body.length, 16);
  return Buffer.concat([local, name, body, central, name, end]);
}

/** A pretend Modrinth: each mod has builds (newest first) with what their files ask for. */
function modrinth(mods: Record<string, { version: string; depends?: object; breaks?: object }[]>, pins: Record<string, string> = {}) {
  const jars = new Map<string, Buffer>();
  const version = (mod: string, build: { version: string; depends?: object; breaks?: object }) => {
    const bytes = jar({ id: mod, ...build });
    const url = `https://cdn.modrinth.com/${mod}-${build.version}.jar`;
    jars.set(url, bytes);
    return {
      id: `${mod}-${build.version}`, project_id: mod, version_type: 'release', game_versions: ['1.21.11'],
      files: [{ url, filename: `${mod}-${build.version}.jar`, primary: true, hashes: { sha512: sha512(bytes) } }],
      dependencies: pins[mod] ? [{ project_id: pins[mod].split('-')[0], version_id: pins[mod], dependency_type: 'required' }] : [],
    };
  };
  const all = Object.fromEntries(Object.entries(mods).map(([mod, builds]) => [mod, builds.map((b) => version(mod, b))]));
  return (async (asked: string) => {
    const project = /\/project\/([^/]+)\/version/.exec(asked)?.[1];
    if (project) return Response.json(all[project] ?? []);
    const pinned = /\/version\/(.+)$/.exec(asked)?.[1];
    if (pinned) return Response.json(Object.values(all).flat().find((v) => v.id === pinned));
    return new Response(new Uint8Array(jars.get(asked)!));
  }) as unknown as typeof fetch;
}
const names = (files: { filename: string }[]) => files.map((f) => f.filename).sort();

describe('mods that have to fit together', () => {
  it('reads version rules the way Fabric does', () => {
    expect(fits('0.8.14+mc1.21.11', '0.8.x')).toBe(true);
    expect(fits('0.8.14+mc1.21.11', '0.8.15+mc1.21.11')).toBe(false);
    expect(fits('0.5.12-beta.2', '>=0.5.12')).toBe(false);
    expect(fits('0.5.11', ['0.5.8', '0.5.11'])).toBe(true);
    expect(fits('0.9.3', '>=0.9.3-')).toBe(true);
    expect(fits('0.6.13', '>=0.6 <0.7')).toBe(true);
    expect(jarNeeds(Buffer.from('not a zip'))).toBeNull();
  });

  it('undoes a Modrinth pin that another mod cannot use, when the pinning mod allows the newest', async () => {
    const fetcher = modrinth({
      sodium: [{ version: '0.8.15' }, { version: '0.8.14' }],
      extra: [{ version: '2', depends: { sodium: '0.8.15' } }],
      iris: [{ version: '1', depends: { sodium: '0.8.x' } }],
    }, { iris: 'sodium-0.8.14' });
    const plan = await planMods(fetcher, dir, ['sodium', 'extra', 'iris'], '1.21.11');
    expect(names(plan.files)).toEqual(['extra-2.jar', 'iris-1.jar', 'sodium-0.8.15.jar']);
    expect(plan.skipped).toEqual([]);
  });

  it('takes an older build of the mod that complains, when the newest of the other would break something', async () => {
    const fetcher = modrinth({
      sodium: [{ version: '0.9.4', breaks: { iris: '<2' } }, { version: '0.9.2' }],
      extra: [{ version: '2', depends: { sodium: '0.9.4' } }, { version: '1', depends: { sodium: '0.9.2' } }],
      iris: [{ version: '1', depends: { sodium: '0.9.x' } }],
    }, { iris: 'sodium-0.9.2' });
    const plan = await planMods(fetcher, dir, ['sodium', 'extra', 'iris'], '1.21.11');
    expect(names(plan.files)).toEqual(['extra-1.jar', 'iris-1.jar', 'sodium-0.9.2.jar']);
  });

  it('leaves out a mod that no build of can work', async () => {
    const fetcher = modrinth({
      sodium: [{ version: '0.4.10' }],
      extra: [{ version: '1', depends: { sodium: '>=0.5' } }],
    });
    const plan = await planMods(fetcher, dir, ['sodium', 'extra'], '1.21.11');
    expect(names(plan.files)).toEqual(['sodium-0.4.10.jar']);
    expect(plan.skipped).toEqual(['extra']);
  });
});
