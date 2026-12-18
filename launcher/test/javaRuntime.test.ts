import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ensureJavaRuntime,
  fallbackComponent,
  javaMajorOf,
  ownJavaFor,
  parseJavaMajor,
  pickPackage,
  RUNTIME_INDEX_URL,
  runtimePlatform,
  safeInside,
} from '../src/main/launch/javaRuntime';

const sha1 = (data: Buffer | string): string => createHash('sha1').update(data).digest('hex');

describe('runtimePlatform', () => {
  it('names the Windows kinds Mojang has Java for', () => {
    expect(runtimePlatform('x64', 'win32')).toBe('windows-x64');
    expect(runtimePlatform('arm64', 'win32')).toBe('windows-arm64');
    expect(runtimePlatform('ia32', 'win32')).toBe('windows-x86');
  });
  it('has nothing for other systems', () => {
    expect(runtimePlatform('x64', 'linux')).toBeNull();
    expect(runtimePlatform('mips', 'win32')).toBeNull();
  });
});

describe('parseJavaMajor', () => {
  it('reads the number from what java -version prints', () => {
    expect(parseJavaMajor('openjdk version "21.0.11" 2026-04-21 LTS')).toBe(21);
    expect(parseJavaMajor('openjdk version "25" 2026-09-16')).toBe(25);
    expect(parseJavaMajor('java version "1.8.0_345"')).toBe(8);
    expect(parseJavaMajor('openjdk version "17-ea" 2021-09-14')).toBe(17);
  });
  it('gives null for anything else', () => {
    expect(parseJavaMajor('')).toBeNull();
    expect(parseJavaMajor('command not found')).toBeNull();
  });
});

describe('javaMajorOf', () => {
  it('returns null when the file is not a Java', async () => {
    expect(await javaMajorOf(join(tmpdir(), 'no-such-java', 'javaw.exe'))).toBeNull();
  });
  const home = process.env['JAVA_HOME'];
  it.skipIf(!home)('asks a real Java which number it is', async () => {
    const major = await javaMajorOf(join(home as string, 'bin', 'javaw.exe'));
    expect(major).toBeGreaterThanOrEqual(8);
  });
});

describe('ownJavaFor', () => {
  const says = (n: number | null) => async () => n;
  it('uses nothing when no Java was chosen', async () => {
    expect(await ownJavaFor(null, 21, says(21))).toEqual({ path: null });
  });
  it('keeps your Java for the version that needs exactly that Java', async () => {
    expect(await ownJavaFor('C:\\j21\\javaw.exe', 21, says(21))).toEqual({ path: 'C:\\j21\\javaw.exe' });
  });
  it('switches to the Mojang Java when your Java does not fit, such as Java 21 for 26.x', async () => {
    const result = await ownJavaFor('C:\\j21\\javaw.exe', 25, says(21));
    expect(result.path).toBeNull();
    expect(result.note).toMatch(/Java 21.*needs Java 25/);
  });
  it('switches too when the chosen Java does not answer', async () => {
    const result = await ownJavaFor('C:\\broken\\javaw.exe', 21, says(null));
    expect(result.path).toBeNull();
    expect(result.note).toMatch(/did not answer/);
  });
  it('trusts the choice when the version file names no Java', async () => {
    expect(await ownJavaFor('C:\\j\\javaw.exe', undefined, says(8))).toEqual({ path: 'C:\\j\\javaw.exe' });
  });
});

describe('fallbackComponent', () => {
  it('maps a Java number to the package that has it', () => {
    expect(fallbackComponent(8)).toBe('jre-legacy');
    expect(fallbackComponent(17)).toBe('java-runtime-gamma');
    expect(fallbackComponent(21)).toBe('java-runtime-delta');
    expect(fallbackComponent(25)).toBe('java-runtime-epsilon');
    expect(fallbackComponent(undefined)).toBe('jre-legacy');
  });
});

describe('pickPackage', () => {
  const good = { sha1: 'a'.repeat(40), size: 5, url: 'https://piston-meta.mojang.com/x' };
  it('finds a package, and refuses odd data', () => {
    const index = { 'windows-x64': { 'java-runtime-delta': [{ manifest: good }] } };
    expect(pickPackage(index, 'windows-x64', 'java-runtime-delta')).toEqual(good);
    expect(pickPackage(index, 'windows-x64', 'nope')).toBeNull();
    expect(pickPackage(null, 'windows-x64', 'java-runtime-delta')).toBeNull();
    expect(pickPackage({ 'windows-x64': { a: [{ manifest: { ...good, url: 'http://insecure' } }] } }, 'windows-x64', 'a')).toBeNull();
    expect(pickPackage({ 'windows-x64': { a: [{ manifest: { ...good, sha1: 'zz' } }] } }, 'windows-x64', 'a')).toBeNull();
  });
});

describe('safeInside', () => {
  const root = join(tmpdir(), 'dk-root');
  it('keeps paths inside the folder', () => {
    expect(safeInside(root, 'bin/javaw.exe')).toBe(join(root, 'bin', 'javaw.exe'));
    for (const bad of ['../x', 'a/../../x', 'C:\\Windows\\x', '/etc/x', '', 'ok\0.dll']) {
      expect(safeInside(root, bad), bad).toBeNull();
    }
  });
});

describe('ensureJavaRuntime', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'dk-java-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** A pretend Mojang: an index, a manifest and the files. Counts every request. */
  function pretendMojang(files: Record<string, string>, options: { badHash?: boolean; offline?: boolean } = {}) {
    const served = new Map<string, Buffer>();
    const entries: Record<string, unknown> = { bin: { type: 'directory' } };
    for (const [path, content] of Object.entries(files)) {
      const data = Buffer.from(content);
      const url = `https://piston-data.mojang.com/v1/objects/${sha1(data)}/${path.split('/').pop()}`;
      served.set(url, options.badHash ? Buffer.from('tampered!!') : data);
      entries[path] = { type: 'file', downloads: { raw: { sha1: sha1(data), size: data.length, url } } };
    }
    const manifest = Buffer.from(JSON.stringify({ files: entries }));
    served.set('https://piston-meta.mojang.com/v1/packages/m.json', manifest);
    const index = {
      'windows-x64': {
        'java-runtime-delta': [{ manifest: { sha1: sha1(manifest), size: manifest.length, url: 'https://piston-meta.mojang.com/v1/packages/m.json' } }],
      },
    };
    served.set(RUNTIME_INDEX_URL, Buffer.from(JSON.stringify(index)));
    const requested: string[] = [];
    const fetcher = (async (url: string) => {
      requested.push(String(url));
      if (options.offline) throw new TypeError('fetch failed');
      const body = served.get(String(url));
      return body ? new Response(new Uint8Array(body)) : new Response('', { status: 404 });
    }) as unknown as typeof fetch;
    return { fetcher, requested, manifestSha1: sha1(manifest) };
  }

  const run = (fetcher: typeof fetch, messages: string[] = []) =>
    ensureJavaRuntime({
      fetcher,
      runtimeDir: dir,
      component: 'java-runtime-delta',
      platform: 'windows-x64',
      concurrency: 2,
      onProgress: (m) => messages.push(m),
    });

  const FILES = { 'bin/javaw.exe': 'JAVAW', 'bin/java.exe': 'JAVA', 'lib/modules': 'MODULES' };

  it('downloads every file, checks it, and returns the path of javaw.exe', async () => {
    const mojang = pretendMojang(FILES);
    const messages: string[] = [];
    const javaw = await run(mojang.fetcher, messages);
    expect(javaw).toBe(join(dir, 'java-runtime-delta', 'bin', 'javaw.exe'));
    expect(readFileSync(javaw, 'utf8')).toBe('JAVAW');
    expect(readFileSync(join(dir, 'java-runtime-delta', 'lib', 'modules'), 'utf8')).toBe('MODULES');
    expect(readFileSync(join(dir, 'java-runtime-delta', '.dk-runtime'), 'utf8')).toBe(mojang.manifestSha1);
    expect(messages.at(-1)).toMatch(/3 of 3/);
  });

  it('downloads nothing again when the same package is already installed', async () => {
    await run(pretendMojang(FILES).fetcher);
    const second = pretendMojang(FILES);
    await run(second.fetcher);
    expect(second.requested).toEqual([RUNTIME_INDEX_URL]);
  });

  it('refuses a file that does not match its checksum', async () => {
    const mojang = pretendMojang(FILES, { badHash: true });
    await expect(run(mojang.fetcher)).rejects.toThrow(/checksum/);
    expect(existsSync(join(dir, 'java-runtime-delta', '.dk-runtime'))).toBe(false);
  });

  it('refuses a list that tries to write outside its folder', async () => {
    const mojang = pretendMojang({ '../evil.dll': 'x', 'bin/javaw.exe': 'J' });
    await expect(run(mojang.fetcher)).rejects.toThrow(/odd path/);
    expect(existsSync(join(dir, 'evil.dll'))).toBe(false);
  });

  it('uses an earlier install when there is no connection, and says so when there is none', async () => {
    const javaw = await run(pretendMojang(FILES).fetcher);
    expect(await run(pretendMojang(FILES, { offline: true }).fetcher)).toBe(javaw);
    rmSync(join(dir, 'java-runtime-delta'), { recursive: true, force: true });
    await expect(run(pretendMojang(FILES, { offline: true }).fetcher)).rejects.toThrow();
  });

  it('says plainly when Mojang has no such Java', async () => {
    const mojang = pretendMojang(FILES);
    await expect(
      ensureJavaRuntime({ fetcher: mojang.fetcher, runtimeDir: dir, component: 'java-runtime-nope', platform: 'windows-x64' }),
    ).rejects.toThrow(/no Java/);
  });
});
