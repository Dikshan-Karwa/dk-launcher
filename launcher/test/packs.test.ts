import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sha512 } from '../src/main/install/files';
import { addPack, listPacks, removePack } from '../src/main/install/packs';

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'dk-packs-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

/** A pretend Modrinth with one build of one pack. */
function modrinth(filename: string, contents: string, options: { hash?: string; url?: string } = {}) {
  const url = options.url ?? `https://cdn.modrinth.com/data/x/${filename}`;
  return (async (asked: string) =>
    asked.includes('/version?')
      ? Response.json([{ version_type: 'release', files: [{ url, filename, primary: true, hashes: { sha512: options.hash ?? sha512(Buffer.from(contents)) } }] }])
      : new Response(contents)) as unknown as typeof fetch;
}
const pack = { id: 'abc', title: 'Nice Pack' };
const file = (folder: string, name: string) => join(dir, folder, name);

describe('resource packs and shaders', () => {
  it('puts each kind in its own folder and lists it', async () => {
    await addPack(modrinth('nice.zip', 'one'), dir, 'resourcepack', '1.21.11', pack);
    await addPack(modrinth('glow.zip', 'two'), dir, 'shader', '1.21.11', { id: 'def', title: 'Glow' });
    expect(readFileSync(file('resourcepacks', 'nice.zip'), 'utf8')).toBe('one');
    expect(readFileSync(file('shaderpacks', 'glow.zip'), 'utf8')).toBe('two');
    expect(listPacks(dir, 'resourcepack')).toEqual({ installed: [pack], other: [] });
    expect(listPacks(dir, 'shader').installed).toEqual([{ id: 'def', title: 'Glow' }]);
  });

  it('refuses a file whose checksum is wrong', async () => {
    await expect(addPack(modrinth('nice.zip', 'one', { hash: 'bad' }), dir, 'resourcepack', '1.21.11', pack)).rejects.toThrow('checksum');
    expect(existsSync(file('resourcepacks', 'nice.zip'))).toBe(false);
  });

  it('refuses other download sites and unsafe names', async () => {
    await expect(addPack(modrinth('nice.zip', 'one', { url: 'https://example.com/nice.zip' }), dir, 'resourcepack', '1.21.11', pack))
      .rejects.toThrow('unexpected download site');
    await expect(addPack(modrinth('../nice.zip', 'one'), dir, 'resourcepack', '1.21.11', pack)).rejects.toThrow('unsafe file name');
    await expect(addPack(modrinth('nice.exe', 'one'), dir, 'resourcepack', '1.21.11', pack)).rejects.toThrow('unsafe file name');
  });

  it('says so when there is no build for the version', async () => {
    const none = (async () => Response.json([])) as unknown as typeof fetch;
    await expect(addPack(none, dir, 'shader', '1.19', pack)).rejects.toThrow('no build for Minecraft 1.19');
  });

  it('never overwrites or removes a file the player added', async () => {
    mkdirSync(join(dir, 'resourcepacks'));
    writeFileSync(file('resourcepacks', 'nice.zip'), 'mine');
    await expect(addPack(modrinth('nice.zip', 'one'), dir, 'resourcepack', '1.21.11', pack)).rejects.toThrow('already in your');
    removePack(dir, 'resourcepack', pack.id);
    expect(readFileSync(file('resourcepacks', 'nice.zip'), 'utf8')).toBe('mine');
    expect(listPacks(dir, 'resourcepack')).toEqual({ installed: [], other: ['nice.zip'] });
  });

  it('replaces the old file of the same pack, and Remove deletes it', async () => {
    await addPack(modrinth('nice-1.zip', 'one'), dir, 'resourcepack', '1.21.11', pack);
    await addPack(modrinth('nice-2.zip', 'two'), dir, 'resourcepack', '1.21.11', pack);
    expect(existsSync(file('resourcepacks', 'nice-1.zip'))).toBe(false);
    expect(removePack(dir, 'resourcepack', pack.id)).toEqual({ installed: [], other: [] });
    expect(existsSync(file('resourcepacks', 'nice-2.zip'))).toBe(false);
  });
});
