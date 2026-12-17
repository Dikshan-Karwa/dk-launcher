/** Keeps track of which DK instances are running, whoever started them. */
import { gameWatcher, type Game, type WatchedInstance } from './runningGame';

const CHECK_MS = 2_000;
const LOOK_MS = 10_000;
/** After Play, look for the game more often for a while. */
const EAGER_MS = 3_000;
const EAGER_FOR_MS = 10 * 60_000;

export function createGameMonitor(options: { instances: () => WatchedInstance[]; onChange: (games: Game[]) => void }) {
  const watcher = gameWatcher();
  let reported = '';
  let lookedAt = 0;
  let eagerUntil = 0;
  let busy = false;

  const report = (games: Game[]) => {
    const key = games.map((game) => game.pid).join();
    if (key === reported) return;
    reported = key;
    options.onChange(games);
  };
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const now = Date.now();
      if (now - lookedAt < (now < eagerUntil ? EAGER_MS : LOOK_MS)) return report(watcher.current());
      lookedAt = now;
      report(await watcher.scan(options.instances()));
    } catch {
      report(watcher.current()); // Looking failed this time; the next round tries again.
    } finally {
      busy = false;
    }
  };

  setInterval(() => void tick(), CHECK_MS);
  void tick();
  return {
    games: () => watcher.current(),
    /** For a game the launcher started itself, so it shows at once. */
    started: (pid: number, instance: WatchedInstance) => {
      watcher.add(pid, instance, Date.now());
      report(watcher.current());
    },
    expect: () => {
      eagerUntil = Date.now() + EAGER_FOR_MS;
    },
  };
}
