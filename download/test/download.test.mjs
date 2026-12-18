import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import worker, { installerName, route } from '../src/index.js';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('route', () => {
  it('serves the home path, latest.yml and installer files', () => {
    assert.deepEqual(route('/'), { kind: 'home' });
    assert.deepEqual(route('/latest.yml'), { kind: 'file', name: 'latest.yml', ttl: 300 });
    assert.deepEqual(route('/DK-Launcher-Setup-0.1.0.exe'), { kind: 'file', name: 'DK-Launcher-Setup-0.1.0.exe', ttl: 86400 });
    assert.equal(route('/DK-Launcher-Setup-0.1.0.exe.blockmap').kind, 'file');
  });
  it('refuses everything else, including tricks', () => {
    for (const path of ['/other.exe', '/DK-Launcher-Setup-.exe', '/../x', '/DK-Launcher-Setup-1.0.exe/evil', '/%2e%2e/x', '/%E0%A4%A', '/DK-Launcher-Setup-1.0.exe?x', '/a/b']) {
      assert.equal(route(path), null, path);
    }
  });
});

describe('installerName', () => {
  it('reads the path line', () => {
    assert.equal(installerName('version: 0.1.0\npath: DK-Launcher-Setup-0.1.0.exe\nsha512: abc\n'), 'DK-Launcher-Setup-0.1.0.exe');
  });
  it('ignores anything that is not our installer', () => {
    assert.equal(installerName('path: https://evil.example/x.exe\n'), null);
    assert.equal(installerName('nothing here'), null);
  });
});

describe('worker', () => {
  it('sends the home path to the installer named in latest.yml', async () => {
    globalThis.fetch = async (url) => {
      assert.match(String(url), /^https:\/\/github\.com\/Dikshan-Karwa\/dk-launcher-releases\/releases\/latest\/download\/latest\.yml\?at=\d+$/);
      return new Response('path: DK-Launcher-Setup-0.2.0.exe\n');
    };
    const response = await worker.fetch(new Request('https://dl.example/'));
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), '/DK-Launcher-Setup-0.2.0.exe');
  });
  it('asks for latest.yml under a new address every five minutes', async () => {
    const seen = [];
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      return new Response('version: 1\n');
    };
    const now = Date.now;
    try {
      for (const at of [1_000_000_200_000, 1_000_000_250_000, 1_000_000_500_000]) {
        Date.now = () => at;
        await worker.fetch(new Request('https://dl.example/latest.yml'));
      }
    } finally {
      Date.now = now;
    }
    assert.equal(seen[0], seen[1]);
    assert.notEqual(seen[1], seen[2]);
  });
  it('says so when latest.yml cannot be read', async () => {
    globalThis.fetch = async () => new Response('x', { status: 500 });
    assert.equal((await worker.fetch(new Request('https://dl.example/'))).status, 502);
  });
  it('passes a file and the Range header through, and never keeps errors', async () => {
    let seen;
    globalThis.fetch = async (url, init) => {
      seen = { url: String(url), range: init.headers.get('Range'), status: init.cf.cacheTtlByStatus };
      return new Response('abc', { status: 206, headers: { 'Content-Type': 'application/octet-stream', 'Set-Cookie': 'x=1' } });
    };
    const response = await worker.fetch(new Request('https://dl.example/DK-Launcher-Setup-0.1.0.exe', { headers: { Range: 'bytes=0-2' } }));
    assert.equal(response.status, 206);
    assert.equal(await response.text(), 'abc');
    assert.equal(seen.url, 'https://github.com/Dikshan-Karwa/dk-launcher-releases/releases/download/v0.1.0/DK-Launcher-Setup-0.1.0.exe');
    assert.equal(seen.range, 'bytes=0-2');
    assert.equal(seen.status['302'], -1);
    assert.equal(seen.status['404'], -1);
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=86400');
  });
  it('answers 404 for unknown paths and 405 for other methods without calling GitHub', async () => {
    globalThis.fetch = async () => {
      throw new Error('should not be called');
    };
    assert.equal((await worker.fetch(new Request('https://dl.example/nope'))).status, 404);
    assert.equal((await worker.fetch(new Request('https://dl.example/', { method: 'POST' }))).status, 405);
  });
  it('maps a GitHub 404 to 404 and other failures to 502', async () => {
    globalThis.fetch = async () => new Response('', { status: 404 });
    assert.equal((await worker.fetch(new Request('https://dl.example/DK-Launcher-Setup-9.9.9.exe'))).status, 404);
    globalThis.fetch = async () => new Response('', { status: 503 });
    assert.equal((await worker.fetch(new Request('https://dl.example/DK-Launcher-Setup-9.9.9.exe'))).status, 502);
  });
});
