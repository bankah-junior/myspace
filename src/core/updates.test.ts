import { describe, expect, it } from 'vitest';
import { compareVersions, isNewer, parseVersion, readLatestRelease, updateMethod, type InstallKind } from './updates';

describe('compareVersions', () => {
  it('orders by major, minor and patch as numbers', () => {
    expect(compareVersions('0.2.0', '0.1.9')).toBeGreaterThan(0);
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('v1.2.3', '1.2.3')).toBe(0);
  });

  it('puts a pre-release before its release', () => {
    expect(compareVersions('1.0.0-beta.1', '1.0.0')).toBeLessThan(0);
    expect(compareVersions('1.0.0-beta.2', '1.0.0-beta.10')).toBeLessThan(0);
    expect(compareVersions('1.0.0-alpha', '1.0.0-beta')).toBeLessThan(0);
    expect(compareVersions('1.0.0-1', '1.0.0-alpha')).toBeLessThan(0);
    expect(compareVersions('1.0.0-beta', '1.0.0-beta.1')).toBeLessThan(0);
  });

  it('ignores build metadata', () => {
    expect(compareVersions('1.0.0+abc', '1.0.0')).toBe(0);
  });
});

describe('isNewer', () => {
  it('is true only for a readable, later version', () => {
    expect(isNewer('0.2.0', '0.1.0')).toBe(true);
    expect(isNewer('0.1.0', '0.1.0')).toBe(false);
    expect(isNewer('0.0.9', '0.1.0')).toBe(false);
    expect(isNewer('latest', '0.1.0')).toBe(false);
  });
});

describe('parseVersion', () => {
  it('rejects text that is not a version', () => {
    expect(parseVersion('1.2')).toBeNull();
    expect(parseVersion('1.2.3.4')).toBeNull();
    expect(parseVersion('')).toBeNull();
  });
});

describe('updateMethod', () => {
  const base: InstallKind = { os: 'win32', packaged: true, portable: false, appImage: false, hasUpdateConfig: true };

  it('installs on the Windows installer and the Linux AppImage', () => {
    expect(updateMethod(base)).toBe('install');
    expect(updateMethod({ ...base, os: 'linux', appImage: true })).toBe('install');
  });

  it('only notifies elsewhere', () => {
    expect(updateMethod({ ...base, portable: true })).toBe('notify');
    expect(updateMethod({ ...base, os: 'linux' })).toBe('notify');
    expect(updateMethod({ ...base, os: 'darwin' })).toBe('notify');
    expect(updateMethod({ ...base, packaged: false })).toBe('notify');
    expect(updateMethod({ ...base, hasUpdateConfig: false })).toBe('notify');
  });
});

describe('readLatestRelease', () => {
  const good = { tag_name: 'v0.2.0', html_url: 'https://github.com/bankah-junior/myspace/releases/tag/v0.2.0' };

  it('reads the version and release page', () => {
    expect(readLatestRelease(good)).toEqual({ version: '0.2.0', url: good.html_url });
  });

  it('accepts only release pages on github.com', () => {
    expect(readLatestRelease({ ...good, html_url: 'https://example.com/x' })).toBeNull();
    expect(readLatestRelease({ ...good, html_url: 'http://github.com/x' })).toBeNull();
    expect(readLatestRelease({ ...good, html_url: 'javascript:alert(1)' })).toBeNull();
  });

  it('skips drafts, pre-releases and unreadable answers', () => {
    expect(readLatestRelease({ ...good, draft: true })).toBeNull();
    expect(readLatestRelease({ ...good, prerelease: true })).toBeNull();
    expect(readLatestRelease({ ...good, tag_name: 'nightly' })).toBeNull();
    expect(readLatestRelease(null)).toBeNull();
    expect(readLatestRelease('x')).toBeNull();
  });
});
