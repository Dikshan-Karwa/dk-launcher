import { describe, expect, it } from 'vitest';
import { statusFromError, wholePercent } from '../src/main/updateState';

describe('statusFromError', () => {
  it('treats a missing release as "no update", not as a problem', () => {
    const notFound = new Error('Unable to find latest version on GitHub (https://x), please ensure a production release exists: HttpError: 404');
    expect(statusFromError(notFound)).toEqual({ state: 'none' });
    expect(statusFromError(new Error('Cannot find latest.yml in the latest release artifacts'))).toEqual({ state: 'none' });
  });

  it('says so plainly when there is no connection', () => {
    const result = statusFromError(new Error('getaddrinfo ENOTFOUND github.com'));
    expect(result.state).toBe('error');
    expect(result.state === 'error' && result.message).toMatch(/internet connection/);
  });

  it('keeps other failures short and sends the player to the log', () => {
    const result = statusFromError(new Error('sha512 checksum mismatch'));
    expect(result).toEqual({ state: 'error', message: 'Could not check for updates. The launcher log has the details.' });
  });

  it('accepts a thrown string', () => {
    expect(statusFromError('boom').state).toBe('error');
  });
});

describe('wholePercent', () => {
  it('rounds and clamps to 0 to 100', () => {
    expect(wholePercent(41.6)).toBe(42);
    expect(wholePercent(-5)).toBe(0);
    expect(wholePercent(250)).toBe(100);
  });

  it('turns anything odd into 0', () => {
    expect(wholePercent(Number.NaN)).toBe(0);
    expect(wholePercent(undefined)).toBe(0);
    expect(wholePercent('50')).toBe(0);
  });
});
