import { describe, expect, it } from 'vitest';
import { normalizeDomain, SITE_PRESETS } from './sites';

describe('normalizeDomain', () => {
  it('turns typed addresses into domains', () => {
    expect(normalizeDomain('YouTube.com')).toBe('youtube.com');
    expect(normalizeDomain('https://www.youtube.com/watch?v=1')).toBe('youtube.com');
    expect(normalizeDomain('*.reddit.com')).toBe('reddit.com');
    expect(normalizeDomain('  news.google.com:443/ ')).toBe('news.google.com');
    expect(normalizeDomain('http://user:pw@example.org')).toBe('example.org');
    expect(normalizeDomain('bbc.co.uk.')).toBe('bbc.co.uk');
  });

  it('rejects what isn’t a domain', () => {
    expect(normalizeDomain('')).toBeNull();
    expect(normalizeDomain('localhost')).toBeNull();
    expect(normalizeDomain('192.168.1.1')).toBeNull();
    expect(normalizeDomain('bad_domain.com')).toBeNull();
    expect(normalizeDomain('-x.com')).toBeNull();
    expect(normalizeDomain('a..com')).toBeNull();
    expect(normalizeDomain('"};alert(1);//.com')).toBeNull();
  });

  it('keeps every preset valid', () => {
    for (const p of SITE_PRESETS) for (const d of p.domains) expect(normalizeDomain(d)).toBe(d);
  });
});
