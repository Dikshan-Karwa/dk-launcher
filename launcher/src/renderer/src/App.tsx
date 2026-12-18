import { useCallback, useEffect, useState } from 'react';
import type { AccountReply, AccountStatus, AppInfo, AppState, Result, RunningGame } from '../../common/api';
import type { ScreenName, ScreenProps } from './screen';
import { ErrorScreen } from './screens/ErrorScreen';
import { Home } from './screens/Home';
import { Instances } from './screens/Instances';
import { Mods } from './screens/Mods';
import { Performance } from './screens/Performance';
import { Settings } from './screens/Settings';
import { Account, type RunAccount } from './screens/Account';
import { Skins } from './screens/Skins';
import { Button, Icon, type IconName } from './ui';
import logo from './assets/logo.png';

const NAV: { screen: ScreenName; icon: IconName; label: string }[] = [
  { screen: 'home', icon: 'home', label: 'Home' },
  { screen: 'instances', icon: 'box', label: 'Instances' },
  { screen: 'skins', icon: 'shirt', label: 'Skins' },
  { screen: 'performance', icon: 'gauge', label: 'Performance' },
  { screen: 'settings', icon: 'gear', label: 'Settings' },
];

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [screen, setScreen] = useState<ScreenName>('home');
  const [modsFor, setModsFor] = useState<string | null>(null);
  const [games, setGames] = useState<RunningGame[]>([]);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [notice, setNotice] = useState<{ title: string; message: string; action?: { label: string; run: () => void } } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountStatus>({ configured: false, username: null, email: null, pendingEmail: null, skinUrl: null, cape: 'none' });

  const crashed = useCallback((cause: unknown) => {
    const message = cause instanceof Error ? cause.message : String(cause);
    void window.launcher.logError(message);
    setError({ title: 'Something went wrong', message });
  }, []);

  useEffect(() => {
    Promise.all([window.launcher.getInfo(), window.launcher.getState()])
      .then(([loadedInfo, loadedState]) => {
        setInfo(loadedInfo);
        setState(loadedState);
      })
      .catch(crashed);
  }, [crashed]);

  useEffect(() => {
    window.launcher.getAccount().then(setAccount).catch(crashed);
  }, [crashed]);

  useEffect(() => {
    if (state) document.documentElement.dataset.theme = state.settings.theme;
  }, [state]);

  useEffect(() => {
    const unsubscribe = window.launcher.onGames(setGames);
    window.launcher.getGames().then(setGames).catch(crashed);
    return unsubscribe;
  }, [crashed]);

  const stop = async (instanceId: string, force: boolean) => {
    try {
      const result = await window.launcher.stopGame(instanceId, force);
      if (!result.ok) setNotice({ title: 'Not closed yet', message: result.error });
    } catch (cause) {
      crashed(cause);
    }
  };

  const run = useCallback(
    async (action: () => Promise<Result>) => {
      try {
        const result = await action();
        if (result.ok) {
          setState(result.value);
          setNotice(null);
          return true;
        }
        setNotice({ title: 'That did not work', message: result.error });
      } catch (cause) {
        crashed(cause);
      }
      return false;
    },
    [crashed],
  );

  const play = async () => {
    setNotice(null);
    setProgress('Starting...');
    const stop = window.launcher.onPlayProgress(setProgress);
    try {
      const result = await window.launcher.play();
      if (result.ok) {
        const skin = {
          applied: 'Your skin is set up.',
          'needs-name': 'To see your skin, type your Minecraft name on the Skins screen and press Play again.',
          unavailable: 'This instance cannot show your DK skin.',
          none: '',
        }[result.value.skin];
        const { modCount, skipped, profileName } = result.value;
        const mods = modCount
          ? `${modCount} mods installed.${skipped.length ? ` Skipped, no build for this version: ${skipped.join(', ')}.` : ''}`
          : '';
        const message = state?.settings.offlineMode
          ? `Starting Minecraft directly in offline mode. ${skin}`.trim()
          : `Open the Minecraft Launcher, pick "${profileName}" and press Play. ${mods} ${skin}`;
        setNotice({
          title: 'Ready to play',
          message,
        });
      } else if (result.code === 'no-launcher') {
        setNotice({
          title: 'Minecraft Launcher needed',
          message: `${result.error} Install it, sign in with the account that owns the game, then close it and press Play here.`,
          action: { label: 'Get it from minecraft.net', run: () => void window.launcher.getMinecraftLauncher() },
        });
      } else if (result.code) {
        setNotice({ title: 'Not yet', message: result.error });
      } else {
        setError({ title: 'Play did not work', message: result.error });
      }
    } catch (cause) {
      crashed(cause);
    } finally {
      stop();
      setProgress(null);
    }
  };

  const applyAccount = async (work: () => Promise<Result<AccountReply>>) => {
    try {
      const result = await work();
      if (!result.ok) {
        setNotice({ title: 'That did not work', message: result.error });
        return false;
      }
      setAccount(result.value.status);
      setNotice(result.value.message ? { title: 'Done', message: result.value.message } : null);
      return true;
    } catch (cause) {
      crashed(cause);
      return false;
    }
  };
  const runAccount: RunAccount = (action) => applyAccount(() => window.launcher.account(action));

  const go = (next: ScreenName) => {
    setError(null);
    setNotice(null);
    setScreen(next);
  };

  let body = null;
  if (error) {
    body = <ErrorScreen title={error.title} message={error.message} onClose={() => setError(null)} />;
  } else if (info && state) {
    const props: ScreenProps = { info, state, run, go, account, runAccount, uploadSkin: () => applyAccount(() => window.launcher.uploadSkin()) };
    body = {
      home: <Home {...props} play={() => void play()} games={games} stop={(id, force) => void stop(id, force)} />,
      instances: <Instances {...props} openMods={(id) => { setModsFor(id); go('mods'); }} />,
      mods: (() => {
        const instance = state.instances.find((i) => i.id === modsFor);
        return instance ? <Mods instance={instance} back={() => go('instances')} /> : null;
      })(),
      skins: <Skins {...props} />,
      performance: <Performance {...props} />,
      settings: <Settings {...props} showLog={() => setError({ title: 'Launcher log', message: 'Recent activity and errors.' })} />,
      signin: <Account account={account} run={runAccount} />,
    }[screen];
  }

  const showStrip = !!error || screen !== 'home';

  return (
    <div className="flex h-full">
      <nav className="drag flex w-[68px] flex-none flex-col items-center gap-2 border-r border-line py-3.5">
        <img src={logo} alt="DK Launcher" className="mb-3 size-11 rounded-xl" />
        {NAV.map((item) => {
          const active = !error && screen === item.screen;
          return (
            <button key={item.screen} type="button" title={item.label} aria-label={item.label} aria-current={active ? 'page' : undefined}
              onClick={() => go(item.screen)}
              className={`grid size-11 cursor-pointer place-items-center rounded-xl transition-colors ${item.screen === 'settings' ? 'mt-auto' : ''} ${
                active ? 'bg-white/8 text-accent' : 'text-muted hover:bg-white/5 hover:text-white'
              }`}>
              <Icon name={item.icon} />
            </button>
          );
        })}
      </nav>
      <main className="flex min-w-0 flex-1 flex-col px-4 pb-1.5 pt-2">
        {showStrip && <div className="drag h-8 flex-none" />}
        {body}
        <footer className="pt-1.5 text-center text-[10.5px] text-white/45">
          Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
        </footer>
      </main>
      {progress && (
        <div role="status" className="fixed inset-0 z-20 grid place-items-center bg-black/60">
          <div className="w-80 rounded-2xl border border-line bg-panel p-6 text-center">
            <div className="mx-auto mb-3 size-8 animate-spin rounded-full border-2 border-white/20 border-t-accent" />
            <p className="text-sm font-semibold">{progress}</p>
          </div>
        </div>
      )}
      {notice && (
        <div role="alert" className="fixed bottom-8 right-6 z-10 w-80 rounded-2xl border border-line bg-panel p-4 shadow-2xl">
          <b className="text-sm">{notice.title}</b>
          <p className="mb-3 mt-1 text-sm text-muted">{notice.message}</p>
          <div className="flex gap-2">
            {notice.action && <Button kind="primary" onClick={notice.action.run}>{notice.action.label}</Button>}
            <Button onClick={() => setNotice(null)}>OK</Button>
          </div>
        </div>
      )}
    </div>
  );
}