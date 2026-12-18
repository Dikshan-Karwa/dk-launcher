import { useEffect, useState } from 'react';
import type { UpdateStatus } from '../../../common/api';
import { gb, MemorySlider } from '../MemorySlider';
import type { ScreenProps } from '../screen';
import { Button, Choice, Page, Panel, versionRange } from '../ui';

function updateText(update: UpdateStatus): string {
  switch (update.state) {
    case 'off': return 'Updates are checked in the installed app.';
    case 'idle': return 'Updates are checked automatically while the launcher is open.';
    case 'checking': return 'Checking for updates...';
    case 'none': return 'You have the latest version.';
    case 'downloading': return `Downloading version ${update.version}: ${update.percent}%`;
    case 'ready': return `Version ${update.version} is ready. It installs when you restart or quit the launcher.`;
    case 'error': return update.message;
  }
}

export function Settings({ info, state, run, showLog }: ScreenProps & { showLog: () => void }) {
  const { settings } = state;
  const [update, setUpdate] = useState<UpdateStatus>({ state: 'idle' });
  useEffect(() => {
    void window.launcher.getUpdate().then(setUpdate);
    return window.launcher.onUpdate(setUpdate);
  }, []);
  const [ram, setRam] = useState(settings.ramMb);
  useEffect(() => setRam(settings.ramMb), [settings.ramMb]);
  const [downloads, setDownloads] = useState(settings.downloads);
  useEffect(() => setDownloads(settings.downloads), [settings.downloads]);
  const saveDownloads = () => {
    if (downloads !== settings.downloads) void run(() => window.launcher.setDownloads(downloads));
  };
  const saveRam = () => {
    if (ram !== settings.ramMb) void run(() => window.launcher.setRam(ram));
  };

  return (
    <Page title="Settings">
      <div className="grid grid-cols-2 gap-3">
        <Panel title="Look">
          <Choice label="Theme" value={settings.theme} onChange={(theme) => run(() => window.launcher.setTheme(theme))}
            options={[{ value: 'sunset', label: 'Sunset' }, { value: 'night', label: 'Night' }]} />
        </Panel>
        <Panel title="Offline mode">
          <Choice
            label="Offline mode"
            value={settings.offlineMode ? 'on' : 'off'}
            onChange={(mode) => run(() => window.launcher.setOfflineMode(mode === 'on'))}
            options={[
              { value: 'off', label: 'Official launcher' },
              { value: 'on', label: 'Offline (direct Java)' },
            ]}
          />
          <p className="mt-2 text-xs text-muted">
            Launches Java directly using an offline profile and local files without opening the official launcher.
          </p>
        </Panel>
        <Panel title="Discord status">
          <Choice label="Discord status" value={settings.discordStatus ? 'on' : 'off'}
            onChange={(value) => run(() => window.launcher.setDiscordStatus(value === 'on'))}
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
          <p className="mt-2 text-xs text-muted">
            Friends on Discord can see that you are in DK Launcher, or in game with its version. Needs the Discord app open.
          </p>
          {settings.discordStatus && (
            <>
              <h3 className="mb-2 mt-4 text-sm font-bold">Show server address</h3>
              <Choice label="Show server address" value={settings.showServer ? 'on' : 'off'}
                onChange={(value) => run(() => window.launcher.setShowServer(value === 'on'))}
                options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} />
              <p className="mt-2 text-xs text-muted">
                Anyone who sees your status sees the server you are on. Only domain names are shown, never IP addresses
                or ports. Works on Fabric {versionRange(info.modVersions)}.
              </p>
            </>
          )}
        </Panel>
        <Panel title="Window and startup">
          <Choice label="Start with Windows" value={settings.openAtLogin ? 'on' : 'off'}
            onChange={(value) => run(() => window.launcher.setOpenAtLogin(value === 'on'))}
            options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'Start with Windows' }]} />
          <p className="mt-2 text-xs text-muted">
            Starts in the tray when you sign in. Closing the window also leaves it there; choose Quit on the tray icon to stop it.
          </p>
          <h3 className="mb-2 mt-4 text-sm font-bold">While a game is running</h3>
          <Choice label="While a game is running" value={settings.hideWhilePlaying ? 'on' : 'off'}
            onChange={(value) => run(() => window.launcher.setHideWhilePlaying(value === 'on'))}
            options={[{ value: 'off', label: 'Stay open' }, { value: 'on', label: 'Hide to tray' }]} />
          <p className="mt-2 text-xs text-muted">
            Hide to tray takes DK Launcher off the taskbar and Alt+Tab when a game starts, and brings it back when the game closes.
          </p>
        </Panel>
        <Panel title="Downloads">
          <div className="flex items-center gap-3">
            <input type="number" aria-label="Simultaneous downloads" min={1} max={64} value={downloads}
              onChange={(e) => setDownloads(Number(e.target.value))} onBlur={saveDownloads}
              onKeyDown={(e) => { if (e.key === 'Enter') saveDownloads(); }}
              className="w-20 rounded-xl border border-line bg-black/30 px-3 py-2 text-center text-sm font-bold" />
            <input type="range" aria-label="Simultaneous downloads slider" min={1} max={64} value={downloads}
              onChange={(e) => setDownloads(Number(e.target.value))} onPointerUp={saveDownloads} onKeyUp={saveDownloads}
              className="w-full accent-accent" />
          </div>
          <p className="mt-2 text-xs text-muted">
            How many mod files download at once. Use 1 to 6 on a slow or unsteady connection, more on a fast one. Default 6.
          </p>
        </Panel>
        <Panel title="Memory for the game">
          <MemorySlider value={ram} max={info.maxRamMb} onChange={setRam} onDone={saveRam} />
          <p className="mt-1 text-xs text-muted">This PC has {gb(Math.round(info.totalRamMb / 512) * 512)}. 4 GB suits most setups. 2 GB is left for Windows. Used by instances without their own value.</p>
        </Panel>
        <Panel title="Java">
          <p className="mb-3 select-text break-all text-sm text-muted">
            {settings.javaPath ??
              'Automatic: each Minecraft version gets the Java Mojang names for it (1.21.11 uses Java 21, 26.x uses Java 25). It downloads once, about 100 MB, and they sit side by side.'}
            {settings.javaPath ? ' Used only for Minecraft versions that need exactly this Java; every other version gets the right Java automatically.' : ''}
          </p>
          <div className="flex gap-2">
            <Button onClick={() => run(() => window.launcher.chooseJava())}>Choose javaw.exe</Button>
            {settings.javaPath && <Button onClick={() => run(() => window.launcher.clearJava())}>Use automatic</Button>}
          </div>
        </Panel>
        <Panel title="Game folder">
          <p className="mb-3 select-text break-all text-sm text-muted">{settings.gameDir}</p>
          <Button onClick={() => run(() => window.launcher.chooseGameDir())}>Change folder</Button>
        </Panel>
        <Panel title="Help">
          <div className="flex gap-2">
            <Button onClick={showLog}>View log</Button>
            <Button onClick={() => void window.launcher.openLogFolder()}>Open log folder</Button>
          </div>
        </Panel>
        <Panel title="Privacy" className="col-span-2">
          <p className="text-sm text-muted">
            Settings, your skin and logs stay on this computer and are never uploaded. A skin account stores your username, a
            scrambled password, your email if you add one, and the link to your skin. Skin images are not kept by us. Mods come
            from Modrinth and FabricMC; skins are signed by MineSkin; emails are sent through Google; new launcher versions come from our download address on Cloudflare.
          </p>
        </Panel>
        <Panel title="About and updates">
          <p className="text-sm">DK Launcher {info.version}</p>
          <p className="mt-1 text-sm text-muted" aria-live="polite">{updateText(update)}</p>
          <div className="mt-2 flex gap-2">
            {update.state === 'ready' && <Button onClick={() => void window.launcher.installUpdate()}>Restart to update</Button>}
            {['idle', 'none', 'error'].includes(update.state) && (
              <Button onClick={() => void window.launcher.checkForUpdates().then(setUpdate)}>Check for updates</Button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
        </Panel>
      </div>
    </Page>
  );
}