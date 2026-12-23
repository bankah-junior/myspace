// Rules for the opt-in update check: comparing versions, choosing how an install updates, and reading
// GitHub's "latest release" answer. Pure logic: the checking itself is in src/main/updater.ts.

/** How an install gets a new version. */
export type UpdateMethod =
  /** Downloads in the background, then installs on restart (Windows installer, Linux AppImage). */
  | 'install'
  /** Says a new version is out and links to the download (portable .exe, .deb, macOS, development). */
  | 'notify';

export interface InstallKind {
  /** process.platform */
  os: string;
  /** Installed from a package, not run from the source folder. */
  packaged: boolean;
  /** The Windows portable .exe (electron-builder sets PORTABLE_EXECUTABLE_DIR). */
  portable: boolean;
  /** A Linux AppImage (the AppImage runtime sets APPIMAGE). */
  appImage: boolean;
  /** electron-builder wrote app-update.yml into the app's resources. */
  hasUpdateConfig: boolean;
}

export function updateMethod(k: InstallKind): UpdateMethod {
  if (!k.packaged || !k.hasUpdateConfig) return 'notify';
  if (k.os === 'win32' && !k.portable) return 'install';
  if (k.os === 'linux' && k.appImage) return 'install';
  // macOS installs updates only for code-signed apps; a .deb updates through the package manager.
  return 'notify';
}

interface Version {
  core: [number, number, number];
  pre: string[];
}

/** Reads "1.2.3", "v1.2.3" or "1.2.3-beta.1". Null for anything else. */
export function parseVersion(text: string): Version | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(text.trim());
  if (!m) return null;
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : [] };
}

/** Semantic-version order: negative if a < b, 0 if equal, positive if a > b. Unreadable versions sort first. */
export function compareVersions(a: string, b: string): number {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  for (let i = 0; i < 3; i++) {
    const d = x.core[i]! - y.core[i]!;
    if (d) return d;
  }
  // A pre-release comes before its release: 1.0.0-beta < 1.0.0.
  if (!x.pre.length || !y.pre.length) return y.pre.length - x.pre.length;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn) {
      const d = Number(p) - Number(q);
      if (d) return d;
    } else if (pn !== qn) {
      return pn ? -1 : 1;
    } else if (p !== q) {
      return p < q ? -1 : 1;
    }
  }
  return 0;
}

export function isNewer(latest: string, current: string): boolean {
  return parseVersion(latest) !== null && compareVersions(latest, current) > 0;
}

export interface LatestRelease {
  version: string;
  /** The release page, where every download is. Always on github.com. */
  url: string;
}

/** Reads GitHub's /releases/latest answer. Only a release page on github.com is accepted as the link. */
export function readLatestRelease(body: unknown): LatestRelease | null {
  if (typeof body !== 'object' || body === null) return null;
  const { tag_name: tag, html_url: url, draft, prerelease } = body as Record<string, unknown>;
  if (draft === true || prerelease === true) return null;
  if (typeof tag !== 'string' || typeof url !== 'string' || !parseVersion(tag)) return null;
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.protocol !== 'https:' || link.hostname !== 'github.com') return null;
  return { version: tag.replace(/^v/, ''), url: link.href };
}

/** First check a minute after starting, so it never slows the start; then every six hours. */
export const FIRST_CHECK_DELAY_MS = 60_000;
export const CHECK_EVERY_MS = 6 * 60 * 60_000;
