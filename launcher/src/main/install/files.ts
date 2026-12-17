/** Small file helpers. No Electron imports, so the install code can be tested on its own. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type Fetch = typeof fetch;

export const USER_AGENT = 'DKLauncher/0.1.0';

export function writeAtomic(path: string, data: string | Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.part`;
  writeFileSync(temporary, data);
  renameSync(temporary, path);
}

export function readJson(path: string): unknown {
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function sha512(data: Uint8Array): string {
  return createHash('sha512').update(data).digest('hex');
}

export async function request(fetcher: Fetch, url: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetcher(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(120_000) });
  } catch (error) {
    throw new Error(`Could not reach ${new URL(url).host}. Check your internet connection.`, { cause: error });
  }
  if (!response.ok) throw new Error(`${new URL(url).host} answered with error ${response.status}. Try again later.`);
  return response;
}

/** Does the work for every item, at most `limit` at a time. Stops starting new ones after a failure. */
export async function inParallel<T>(items: T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const failures: unknown[] = [];
  const worker = async () => {
    while (next < items.length && !failures.length) {
      try {
        await work(items[next++]);
      } catch (error) {
        failures.push(error);
      }
    }
  };
  // Every worker is waited for, so nothing is still writing when this returns.
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  if (failures.length) throw failures[0];
}
