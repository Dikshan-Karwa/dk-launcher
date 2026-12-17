/**
 * Shows DK Launcher in the player's Discord status, through the Discord app on this PC.
 * Sends the launcher or game version, and a server's domain name only if the player asked for
 * that. Never player names, instance names or IP addresses.
 */
import { Client } from '@xhayper/discord-rpc';
import { statusButtons } from './discordButtons';
import { log } from './log';
import { readServer, type Game } from './runningGame';

const EVERY_MS = 15_000;

export function startDiscordStatus(options: {
  appId: string;
  links?: { website?: string; server?: string };
  enabled: () => boolean;
  showServer: () => boolean;
  games: () => Game[];
}): () => void {
  const openedAt = Date.now();
  let client: Client | null = null;
  let shown = '';
  let busy = false;

  const disconnect = async () => {
    const old = client;
    client = null;
    shown = '';
    await old?.destroy().catch(() => {});
  };

  const update = async () => {
    if (busy) return;
    busy = true;
    try {
      // Turning the switch off closes the connection, which also clears the status.
      if (!options.enabled()) return await disconnect();
      if (!client?.isConnected) {
        await disconnect();
        const next = new Client({ clientId: options.appId });
        try {
          await next.login();
        } catch {
          await next.destroy().catch(() => {});
          return; // Discord is not open. The next round tries again.
        }
        client = next;
        log('info', 'Discord status: connected');
      }
      const game = options.games()[0];
      const server = game && options.showServer() ? readServer(game.dir) : null;
      const buttons = statusButtons(options.links);
      const base = game
        ? { details: server ? `Playing server - ${server}` : 'In game', state: game.label, startTimestamp: game.since }
        : { details: 'In the launcher', startTimestamp: openedAt };
      const activity = buttons.length ? { ...base, buttons } : base;
      const key = JSON.stringify(activity);
      if (key === shown) return;
      await client.user?.setActivity(activity);
      shown = key;
      // The server's address stays out of the log, which players copy and share.
      log('info', `Discord status: ${server ? 'Playing server' : activity.details}${game ? ` (${game.label})` : ''}`);
    } catch (error) {
      log('error', `Discord status: ${error instanceof Error ? error.message : String(error)}`);
      await disconnect();
    } finally {
      busy = false;
    }
  };

  setInterval(() => void update(), EVERY_MS);
  void update();
  return () => void update();
}
