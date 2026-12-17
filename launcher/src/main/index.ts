import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, crashReporter, Menu, nativeImage, net, protocol, session, Tray } from 'electron';
import { registerIpc } from './ipc';
import { log } from './log';
import { startUpdates } from './updater';

const APP_ORIGIN = 'app://launcher';
const devUrl = (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) || undefined;
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // Mod icons in the mod browser come from Modrinth's file server.
  "img-src 'self' data: blob: https://cdn.modrinth.com",
  "connect-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// Tests point this at an empty folder so they never touch real settings.
if (!app.isPackaged && process.env['DK_USER_DATA']) app.setPath('userData', process.env['DK_USER_DATA']);

// Crash dumps are written to the app's data folder and never uploaded.
crashReporter.start({ uploadToServer: false });

// The screens are served from app://launcher instead of file://.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

process.on('uncaughtException', (error) => log('error', `uncaught: ${error.stack}`));
process.on('unhandledRejection', (reason) => log('error', `unhandled: ${String(reason)}`));

const trusted = (origin: string): boolean => origin === APP_ORIGIN || (!!devUrl && origin === new URL(devUrl).origin);

function serveScreens(): void {
  const root = join(__dirname, '../renderer');
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    const file = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (url.host !== 'launcher' || !file.startsWith(root + sep)) return new Response('Not found', { status: 404 });
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', CSP);
    return new Response(response.body, { status: response.status, headers });
  });
}

/** True once the app is really quitting, so closing the window is not turned into hiding it. */
let quitting = false;
let tray: Tray | null = null;

/** Set while the window is away only because a game is running. */
let hiddenForGame = false;
let knownGames = new Set<number>();
const openedAt = Date.now();

/** Hides when a new game starts, if asked to, and comes back once the last one closes. */
function gamesChanged(games: { pid: number; since: number }[], hideWanted: boolean): void {
  // A game already running when the launcher was opened does not hide it.
  const started = games.some((game) => !knownGames.has(game.pid) && game.since >= openedAt);
  knownGames = new Set(games.map((game) => game.pid));
  const [window] = BrowserWindow.getAllWindows();
  if (started && hideWanted && window?.isVisible()) {
    window.hide(); // Gone from the taskbar and Alt+Tab; the tray icon stays.
    hiddenForGame = true;
  } else if (!games.length && hiddenForGame) {
    showWindow();
  }
}

function showWindow(): void {
  hiddenForGame = false;
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) window.restore();
  window?.show();
  window?.focus();
}

/** Once started, the launcher stays beside the clock until Quit is chosen there. */
function createTray(): void {
  tray = new Tray(nativeImage.createFromPath(join(app.getAppPath(), 'resources', 'icon.ico')));
  tray.setToolTip('DK Launcher');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open DK Launcher', click: showWindow },
    { label: 'Quit', click: () => app.quit() },
  ]));
  tray.on('click', showWindow);
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    backgroundColor: '#0d0f14',
    title: 'DK Launcher',
    // The installed .exe carries the icon; run from source, Windows would show Electron's.
    ...(app.isPackaged ? {} : { icon: join(app.getAppPath(), 'build-assets', 'icon.ico') }),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0d0f14', symbolColor: '#c9cede', height: 36 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  // Started with Windows, the launcher waits in the tray until it is opened.
  window.once('ready-to-show', () => {
    if (!process.argv.includes('--hidden')) window.show();
  });
  window.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    window.hide();
  });
  window.webContents.on('render-process-gone', (_e, details) => log('error', `screen crashed: ${details.reason}`));
  void window.loadURL(devUrl ?? `${APP_ORIGIN}/`);
}

// No new windows and no leaving the launcher's own pages.
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, url) => {
    if (!trusted(new URL(url).origin)) event.preventDefault();
  });
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
  app.on('before-quit', () => {
    quitting = true;
  });
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    serveScreens();
    registerIpc(trusted, gamesChanged);
    createWindow();
    createTray();
    startUpdates();
    log('info', `DK Launcher ${app.getVersion()} started`);
    log('info', `Crash dumps: ${app.getPath('crashDumps')}`);
  });
  app.on('window-all-closed', () => app.quit());
}
