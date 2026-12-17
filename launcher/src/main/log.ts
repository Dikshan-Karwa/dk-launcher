import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';

const MAX_LOG_BYTES = 512 * 1024;

export const logDir = (): string => join(app.getPath('userData'), 'logs');
const logFile = (): string => join(logDir(), 'launcher.log');

export function log(level: 'info' | 'error', message: string): void {
  try {
    mkdirSync(logDir(), { recursive: true });
    try {
      if (statSync(logFile()).size > MAX_LOG_BYTES) renameSync(logFile(), join(logDir(), 'launcher.old.log'));
    } catch {
      // No log file yet.
    }
    appendFileSync(logFile(), `${new Date().toISOString()} [${level}] ${message.slice(0, 4000)}\n`, 'utf8');
  } catch {
    // Logging must never crash the launcher.
  }
}

export function readLogTail(lines = 200): string {
  try {
    return readFileSync(logFile(), 'utf8').trimEnd().split('\n').slice(-lines).join('\n');
  } catch {
    return '';
  }
}
