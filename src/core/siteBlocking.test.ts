import { describe, expect, it } from 'vitest';
import { isOwnPacUrl, isSiteBlocked, pacScript } from './siteBlocking';

describe('isSiteBlocked', () => {
  it('blocks a domain and its subdomains only', () => {
    const list = ['youtube.com'];
    expect(isSiteBlocked('youtube.com', list)).toBe(true);
    expect(isSiteBlocked('M.YouTube.com', list)).toBe(true);
    expect(isSiteBlocked('notyoutube.com', list)).toBe(false);
    expect(isSiteBlocked('youtube.com.evil.net', list)).toBe(false);
  });
});

describe('pacScript', () => {
  it('sends blocked sites to the local proxy and the rest direct', () => {
    const pac = pacScript(['youtube.com', 'x.com'], 51234);
    const find = new Function('dnsDomainIs', `${pac}; return FindProxyForURL;`)((host: string, suffix: string) =>
      host.endsWith(suffix),
    ) as (url: string, host: string) => string;
    expect(find('https://www.youtube.com/', 'www.youtube.com')).toBe('PROXY 127.0.0.1:51234');
    expect(find('https://x.com/', 'X.com')).toBe('PROXY 127.0.0.1:51234');
    expect(find('https://github.com/', 'github.com')).toBe('DIRECT');
    expect(find('https://box.com/', 'box.com')).toBe('DIRECT');
  });
});

describe('isOwnPacUrl', () => {
  it('recognises only MySpace’s own address', () => {
    expect(isOwnPacUrl('http://127.0.0.1:51234/myspace-3.pac')).toBe(true);
    expect(isOwnPacUrl('http://proxy.company.com/proxy.pac')).toBe(false);
    expect(isOwnPacUrl('http://127.0.0.1:8080/other.pac')).toBe(false);
    expect(isOwnPacUrl(null)).toBe(false);
  });
});
