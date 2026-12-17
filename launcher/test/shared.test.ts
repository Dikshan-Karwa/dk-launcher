import { describe, expect, it } from 'vitest';
import { checkSkinPng, MAX_SKIN_BYTES } from '../../shared/skin';
import { usernameError, usernameKey } from '../../shared/username';
import { makePng } from './makePng.mjs';

describe('usernames', () => {
  it('accepts 3 to 16 letters, numbers and _', () => {
    for (const name of ['abc', 'Steve_123', 'A'.repeat(16)]) expect(usernameError(name)).toBeNull();
  });
  it('rejects bad lengths and characters', () => {
    for (const name of ['', 'ab', 'A'.repeat(17), 'has space', 'dash-name', 'émoji', 'a.b', 'abc\n']) {
      expect(usernameError(name), JSON.stringify(name)).not.toBeNull();
    }
  });
  it('compares ignoring case', () => {
    expect(usernameKey('DKPlayer')).toBe(usernameKey('dkplayer'));
  });
});

describe('skin files', () => {
  it('accepts 64x64 and 64x32', () => {
    expect(checkSkinPng(makePng(64, 64))).toEqual({ ok: true, width: 64, height: 64 });
    expect(checkSkinPng(makePng(64, 32))).toEqual({ ok: true, width: 64, height: 32 });
  });
  it('rejects other sizes', () => {
    for (const [w, h] of [[32, 32], [128, 128], [64, 63]]) expect(checkSkinPng(makePng(w, h)).ok).toBe(false);
  });
  it('rejects things that are not PNGs', () => {
    expect(checkSkinPng(new Uint8Array(100)).ok).toBe(false);
    expect(checkSkinPng(new TextEncoder().encode('GIF89a'.padEnd(80, 'x'))).ok).toBe(false);
  });
  it('rejects cut-off, padded and oversized files', () => {
    const good = makePng(64, 64);
    expect(checkSkinPng(good.subarray(0, good.length - 5)).ok).toBe(false);
    expect(checkSkinPng(new Uint8Array([...good, 1, 2, 3])).ok).toBe(false);
    expect(checkSkinPng(new Uint8Array(MAX_SKIN_BYTES + 1)).ok).toBe(false);
  });
});
