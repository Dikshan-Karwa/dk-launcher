/**
 * The skin account, seen from the launcher. The password is turned into a key here with
 * Argon2id and then forgotten; only the session token is kept, encrypted by Windows.
 */
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { app, safeStorage } from 'electron';
import { argon2id } from 'hash-wasm';
import gameConfig from '../../../game.config.json';
import { isCape } from '../../../shared/cosmetics';
import { usernameError } from '../../../shared/username';
import type { AccountAction, AccountReply, AccountStatus, SkinModel } from '../common/api';
import { writeAtomic } from './install/files';

export function serviceUrl(): string | null {
  const raw = (!app.isPackaged && process.env['DK_API_URL']) || gameConfig.skinServiceUrl;
  return /^(https:\/\/|http:\/\/127\.0\.0\.1[:/])/.test(raw) ? raw.replace(/\/+$/, '') : null;
}

const sessionFile = () => join(app.getPath('userData'), 'session.bin');

interface Session {
  token: string;
  username: string;
}

export function session(): Session | null {
  try {
    if (!existsSync(sessionFile()) || !safeStorage.isEncryptionAvailable()) return null;
    return JSON.parse(safeStorage.decryptString(readFileSync(sessionFile()))) as Session;
  } catch {
    return null;
  }
}

function keep(value: Session): void {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure storage is not available, so you cannot stay signed in.');
  writeAtomic(sessionFile(), safeStorage.encryptString(JSON.stringify(value)));
}
const drop = () => rmSync(sessionFile(), { force: true });

/**
 * An ID for this computer, so the server can limit accounts per computer. It is a hash of
 * Windows' machine ID, so it stays the same if the launcher is reinstalled.
 */
let device: string | undefined;
function deviceId(): string {
  if (device) return device;
  let source: string | undefined;
  try {
    const out = execFileSync('reg.exe', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'],
      { encoding: 'utf8', windowsHide: true, timeout: 10_000 });
    source = /MachineGuid\s+REG_SZ\s+([0-9a-f-]+)/i.exec(out)?.[1];
  } catch {
    // Not Windows, or the registry could not be read.
  }
  if (!source) {
    const file = join(app.getPath('userData'), 'device-id');
    if (!existsSync(file)) writeAtomic(file, Buffer.from(randomBytes(32).toString('hex')));
    source = readFileSync(file, 'utf8').trim();
  }
  device = createHash('sha256').update(`dk-launcher-device:${source}`).digest('hex');
  return device;
}

async function call<T>(path: string, init: { method?: string; body?: unknown; raw?: Uint8Array } = {}): Promise<T> {
  const base = serviceUrl();
  if (!base) throw new Error('The skin service is not set up yet.');
  const token = session()?.token;
  let response: Response;
  try {
    response = await fetch(base + path, {
      method: init.method ?? 'POST',
      headers: { 'X-DK-Device': deviceId(), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: init.raw ? (init.raw as BodyInit) : init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new Error('Could not reach the skin service. Check your internet connection.');
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (response.status === 401 && token) drop();
  if (!response.ok) throw new Error(data.error ?? 'The skin service had a problem. Try again later.');
  return data;
}

async function derive(password: string, salt: string): Promise<string> {
  return argon2id({
    password: password.normalize('NFC'),
    salt: Buffer.from(salt, 'hex'),
    iterations: 3,
    memorySize: 64 * 1024,
    parallelism: 1,
    hashLength: 32,
    outputType: 'hex',
  });
}

const saltFor = async (username: string) => (await call<{ salt: string }>('/auth/salt', { body: { username } })).salt;

function newPassword(password: unknown): string {
  if (typeof password !== 'string' || password.length < 8) throw new Error('Use a password of at least 8 characters.');
  if (password.length > 128) throw new Error('Use a password of 128 characters or fewer.');
  return password;
}

async function fresh(password: string): Promise<{ newAuthKey: string; newSalt: string }> {
  const newSalt = randomBytes(16).toString('hex');
  return { newAuthKey: await derive(newPassword(password), newSalt), newSalt };
}

/** Proof of the current password for changes to the signed-in account. */
async function proof(password: string): Promise<string> {
  const me = session();
  if (!me) throw new Error('Please sign in again.');
  return derive(password, await saltFor(me.username));
}

export async function status(): Promise<AccountStatus> {
  const configured = !!serviceUrl();
  const me = session();
  const signedOut: AccountStatus = { configured, username: null, email: null, pendingEmail: null, skinUrl: null, cape: 'none' };
  if (!configured || !me) return signedOut;
  try {
    const data = await call<{ username: string; email: string | null; pendingEmail?: string | null; skin: { url: string } | null; cape?: string }>(
      '/account', { method: 'GET' });
    return { configured, username: data.username, email: data.email, pendingEmail: data.pendingEmail ?? null, skinUrl: data.skin?.url ?? null, cape: isCape(data.cape) ? data.cape : 'none' };
  } catch {
    // Offline: still show who is signed in. A rejected session was already removed.
    return session() ? { ...signedOut, username: me.username } : signedOut;
  }
}

export async function uploadSkin(png: Uint8Array, model: SkinModel): Promise<AccountReply> {
  if (!session()) throw new Error('Sign in to your skin account first.');
  await call(`/skin?model=${model}`, { raw: png });
  return { status: await status(), message: 'Your skin is uploaded. Others who use DK Launcher can now see it.' };
}

export async function act(action: AccountAction): Promise<AccountReply> {
  let message: string | undefined;

  switch (action.type) {
    case 'signUp': {
      const problem = usernameError(action.username);
      if (problem) throw new Error(problem);
      const salt = randomBytes(16).toString('hex');
      const authKey = await derive(newPassword(action.password), salt);
      const made = await call<Session & { emailPending: boolean }>('/auth/signup', {
        body: { username: action.username, authKey, salt, email: action.email || undefined },
      });
      keep({ token: made.token, username: made.username });
      message = made.emailPending ? 'Account made. One more step: type the code we emailed, or the email is not saved.' : 'Account made.';
      break;
    }
    case 'signIn': {
      const authKey = await derive(action.password, await saltFor(action.username));
      const made = await call<Session>('/auth/login', { body: { username: action.username, authKey } });
      keep({ token: made.token, username: made.username });
      break;
    }
    case 'signOut':
      try {
        await call(action.everywhere ? '/auth/logout-all' : '/auth/logout');
      } finally {
        drop();
      }
      break;
    case 'changeUsername': {
      const problem = usernameError(action.username);
      if (problem) throw new Error(problem);
      const made = await call<{ username: string }>('/account/username', {
        body: { username: action.username, authKey: await proof(action.password) },
      });
      keep({ token: session()!.token, username: made.username });
      message = `Your name is now ${made.username}. Other computers were signed out.`;
      break;
    }
    case 'addEmail':
      await call('/account/email', { body: { email: action.email, authKey: await proof(action.password) } });
      message = 'Code sent. Type it in, or the email is not saved.';
      break;
    case 'verifyEmail':
      await call('/account/email/verify', { body: { code: action.code } });
      message = 'Email confirmed and saved.';
      break;
    case 'removeEmail':
      await call('/account/email/remove', { body: { authKey: await proof(action.password) } });
      message = 'Email removed.';
      break;
    case 'changePassword':
      await call('/account/password', { body: { authKey: await proof(action.password), ...(await fresh(action.newPassword)) } });
      message = 'Password changed. Other computers were signed out.';
      break;
    case 'deleteAccount':
      await call('/account/delete', { body: { authKey: await proof(action.password) } });
      drop();
      message = 'Your account was deleted.';
      break;
    case 'requestReset':
      message = (await call<{ message: string }>('/reset/request', { body: { username: action.username } })).message;
      break;
    case 'resetWithCode':
      await call('/reset/confirm', { body: { username: action.username, code: action.code, ...(await fresh(action.newPassword)) } });
      drop();
      message = 'Password changed. You can sign in now.';
      break;
    case 'removeSkin':
      await call('/skin/remove');
      message = 'Your shared skin was removed.';
      break;
    case 'setCape':
      if (!isCape(action.cape)) throw new Error('There is no such cape.');
      await call('/cape', { body: { cape: action.cape } });
      break;
    default:
      throw new Error('Unknown action.');
  }
  return { status: await status(), message };
}
