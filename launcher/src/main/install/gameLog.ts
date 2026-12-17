/** Reads the game's own log and newest crash report from an instance folder. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const tail = (path: string, lines: number): string =>
  readFileSync(path, 'utf8').trimEnd().split(/\r?\n/).slice(-lines).join('\n');

/** Sign-in tokens must never end up in a log someone copies and shares. */
export function hideSecrets(text: string): string {
  return text
    .replace(/(--accessToken[ =])\S+/g, '$1<hidden>')
    .replace(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g, '<hidden>');
}

export function readGameLog(instanceDir: string): string {
  const parts: string[] = [];
  try {
    const reports = join(instanceDir, 'crash-reports');
    if (existsSync(reports)) {
      const newest = readdirSync(reports)
        .filter((name) => name.endsWith('.txt'))
        .map((name) => join(reports, name))
        .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
      if (newest) parts.push(`===== Newest crash report =====\n${tail(newest, 150)}`);
    }
    const latest = join(instanceDir, 'logs', 'latest.log');
    if (existsSync(latest)) parts.push(`===== Latest game log =====\n${tail(latest, 250)}`);
  } catch (error) {
    parts.push(`The game log could not be read: ${String(error)}`);
  }
  return hideSecrets(parts.join('\n\n'));
}
