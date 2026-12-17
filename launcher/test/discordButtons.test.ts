import { describe, expect, it } from 'vitest';
import { statusButtons } from '../src/main/discordButtons';

describe('statusButtons', () => {
  it('has no buttons while the links are empty or missing', () => {
    expect(statusButtons({ website: '', server: '' })).toEqual([]);
    expect(statusButtons(undefined)).toEqual([]);
  });

  it('makes a Website and a Discord Server button from two https links', () => {
    expect(statusButtons({ website: 'https://example.com', server: ' https://discord.gg/abc123 ' })).toEqual([
      { label: 'Website', url: 'https://example.com' },
      { label: 'Discord Server', url: 'https://discord.gg/abc123' },
    ]);
  });

  it('keeps one button when only one link is set', () => {
    expect(statusButtons({ website: '', server: 'https://discord.gg/abc123' })).toEqual([
      { label: 'Discord Server', url: 'https://discord.gg/abc123' },
    ]);
  });

  it('leaves out links that are not plain https addresses or are too long', () => {
    expect(statusButtons({ website: 'http://example.com', server: 'not a link' })).toEqual([]);
    expect(statusButtons({ website: 'javascript:alert(1)', server: `https://example.com/${'a'.repeat(520)}` })).toEqual([]);
  });
});
