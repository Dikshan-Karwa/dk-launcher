// Serves the launcher installer from Cloudflare instead of straight from GitHub.
// GitHub Releases stays the place we upload to. This Worker fetches the files from there and
// Cloudflare keeps a copy near each player, which is much faster than GitHub's own servers.
// It only ever serves our own release files: no other address can be reached through it.

const REPO = 'Dikshan-Karwa/dk-launcher-releases';
const RELEASES = `https://github.com/${REPO}/releases`;
const UPSTREAM = `${RELEASES}/latest/download/`;
const INSTALLER = /^DK-Launcher-Setup-([0-9][0-9A-Za-z.-]*)\.exe(\.blockmap)?$/;
const FIVE_MINUTES = 300;
const ONE_DAY = 86400;

/** Which file a path asks for, and how long it may be kept. Null when we do not serve it. */
export function route(pathname) {
  if (pathname === '/') {
    return { kind: 'home' };
  }
  let name;
  try {
    name = decodeURIComponent(pathname.slice(1));
  } catch {
    return null;
  }
  if (name === 'latest.yml') {
    // Short, so a new release shows up for installed launchers within minutes.
    return { kind: 'file', name, ttl: FIVE_MINUTES };
  }
  if (INSTALLER.test(name)) {
    // The version is part of the name, so a copy never goes out of date.
    return { kind: 'file', name, ttl: ONE_DAY };
  }
  return null;
}

/** The installer's file name, read from latest.yml ("path: ..."). */
export function installerName(yml) {
  const match = /^path:\s*(\S+)\s*$/m.exec(yml);
  return match && INSTALLER.test(match[1]) ? match[1] : null;
}

function upstream(name, ttl, request) {
  const headers = new Headers();
  const range = request.headers.get('Range');
  if (range) {
    headers.set('Range', range);
  }
  // latest.yml keeps its name from release to release, and Cloudflare was seen serving the first
  // release's copy for a day, well past its time. A new address every few minutes means an old copy
  // cannot be reused. GitHub ignores the query.
  const fresh = name === 'latest.yml' ? `?at=${Math.floor(Date.now() / (ttl * 1000))}` : '';
  // Installers and blockmaps come from their own release (tag v<version>), so an installed copy can still
  // get its own old blockmap and download only what changed.
  const version = INSTALLER.exec(name)?.[1];
  const address = version ? `${RELEASES}/download/v${version}/${name}` : UPSTREAM + name + fresh;
  return fetch(address, {
    headers,
    cf: {
      cacheEverything: true,
      cacheTtl: ttl,
      // GitHub answers with a temporary link that stops working after about an hour, so only
      // real files are kept. Never the redirect, never an error.
      cacheTtlByStatus: { '200-299': ttl, '302': -1, '404': -1, '500-599': -1 },
    },
  });
}

function text(status, body) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return text(405, 'Method not allowed');
    }
    const found = route(new URL(request.url).pathname);
    if (!found) {
      return text(404, 'Not found');
    }

    if (found.kind === 'home') {
      const yml = await upstream('latest.yml', FIVE_MINUTES, new Request('https://x/'));
      const name = yml.ok ? installerName(await yml.text()) : null;
      if (!name) {
        return text(502, 'The installer is not available right now. Please try again in a few minutes.');
      }
      return new Response(null, { status: 302, headers: { Location: `/${name}`, 'Cache-Control': 'no-store' } });
    }

    const response = await upstream(found.name, found.ttl, request);
    if (!response.ok && response.status !== 206) {
      return text(response.status === 404 ? 404 : 502, response.status === 404 ? 'Not found' : 'Could not fetch the file. Please try again.');
    }
    const headers = new Headers();
    for (const key of ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges', 'Content-Disposition', 'ETag', 'Last-Modified']) {
      const value = response.headers.get(key);
      if (value) {
        headers.set(key, value);
      }
    }
    headers.set('Cache-Control', `public, max-age=${found.ttl}`);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
  },
};
