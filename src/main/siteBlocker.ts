// Website blocking in the main process (F5). During a focus session with sites listed, MySpace sets
// the user's proxy setup script (no admin needed) to a PAC served here, which sends only blocked sites
// to this same local server. The server never forwards anything: secure (https) requests are refused,
// so the browser shows its own error; plain http gets a short "blocked" page. Outside a session the
// setting is removed. After a crash, browsers can't reach the script and go direct; the next start
// removes the leftover setting.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { isOwnPacUrl, isSiteBlocked, PAC_PATH_PREFIX, pacScript } from '../core/siteBlocking';
import type { Platform } from '../platform';
import type { Session } from '../shared/ipc';
import { log } from './log';

export interface SiteStatus {
  sitesAvailable: boolean;
  sitesUnavailableReason: string | null;
  sitesActive: boolean;
}

const LOOPBACK = new Set(['127.0.0.1', '::ffff:127.0.0.1', '::1']);

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

function blockedPage(host: string, until: number | null): string {
  const when = until
    ? `until ${new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'until you end the session';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blocked by MySpace</title>
<meta name="color-scheme" content="light dark">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif;background:#f4f5f8;color:#1a1d23}
@media (prefers-color-scheme:dark){body{background:#16181d;color:#e9ebef}p{color:#a0a7b4!important}}
main{text-align:center;max-width:460px;padding:24px}.badge{width:64px;height:64px;margin:0 auto 18px;border-radius:18px;display:grid;place-items:center;background:linear-gradient(135deg,#5b5bf6,#14b8a6);color:#fff;font-size:30px}
h1{font-size:24px;margin:0 0 8px}p{margin:0;color:#5d6573;line-height:1.5}</style></head>
<body><main><div class="badge">&#8856;</div><h1>${escapeHtml(host)} is blocked</h1>
<p>MySpace is blocking this site during your focus session, ${escapeHtml(when)}.</p></main></body></html>`;
}

export class SiteBlocker {
  private server: Server | null = null;
  private port = 0;
  private sites: string[] = [];
  private session: Session | null = null;
  private applied: string | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly platform: Platform,
    private readonly onChange: () => void,
  ) {
    // A leftover from a crash: MySpace's own script address, with nothing serving it.
    const current = this.platform.proxySettings()?.pacUrl ?? null;
    if (isOwnPacUrl(current)) {
      this.platform.setPacUrl(null);
      log.info('removed a website blocking setting left over from last time');
    }
  }

  get status(): SiteStatus {
    const reason = this.unavailableReason();
    return { sitesAvailable: reason === null, sitesUnavailableReason: reason, sitesActive: this.applied !== null };
  }

  /** Applies or removes blocking to match the session and list. Calls run one after another. */
  sync(session: Session | null, sites: readonly string[]): void {
    this.queue = this.queue
      .then(() => this.apply(session, [...sites]))
      .catch((e: unknown) => {
        log.warn(`website blocking: ${String(e)}`);
      });
  }

  /** Removes the setting and stops the server. Synchronous, for quitting. */
  dispose(): void {
    if (this.applied) this.platform.setPacUrl(null);
    this.applied = null;
    this.server?.close();
    this.server = null;
  }

  private unavailableReason(): string | null {
    if (this.platform.name !== 'windows') return 'Website blocking needs Windows for now.';
    const settings = this.platform.proxySettings();
    if (!settings) return 'MySpace couldn’t read your proxy settings.';
    if (settings.manualProxy) {
      return 'You use a proxy server (Settings › Network › Proxy), so MySpace won’t change your proxy settings.';
    }
    if (settings.pacUrl && !isOwnPacUrl(settings.pacUrl)) {
      return 'You use a proxy setup script (Settings › Network › Proxy), so MySpace won’t change it.';
    }
    return null;
  }

  private async apply(session: Session | null, sites: string[]): Promise<void> {
    this.session = session;
    const want = session !== null && sites.length > 0;
    const changed = sites.join() !== this.sites.join();
    this.sites = sites;

    if (!want) {
      if (this.applied) {
        this.platform.setPacUrl(null);
        this.applied = null;
        log.info('website blocking off');
        this.onChange();
      }
      return;
    }
    if (this.applied && !changed) return;
    // Someone else's proxy settings come first: never overwrite them.
    if (!this.applied && this.unavailableReason()) {
      this.onChange();
      return;
    }

    await this.ensureServer();
    // A new address for every list, so browsers fetch the script again instead of using a cached one.
    const url = `http://127.0.0.1:${this.port}${PAC_PATH_PREFIX}${Date.now().toString(36)}.pac`;
    if (!this.platform.setPacUrl(url)) throw new Error('could not set the proxy setup script');
    this.applied = url;
    log.info(`website blocking on: ${sites.length} site(s)`);
    this.onChange();
  }

  private ensureServer(): Promise<void> {
    if (this.server) return Promise.resolve();
    const server = createServer((req, res) => this.handle(req, res));
    // HTTPS through a proxy starts with CONNECT: refuse it, so the browser shows "can't connect".
    server.on('connect', (req: IncomingMessage, socket: Socket) => {
      socket.on('error', () => socket.destroy());
      if (!LOOPBACK.has(socket.remoteAddress ?? '')) return socket.destroy();
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    });
    server.on('clientError', (_e, socket) => socket.destroy());
    return new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        this.server = server;
        this.port = (server.address() as AddressInfo).port;
        resolve();
      });
    });
  }

  private handle(req: IncomingMessage, res: ServerResponse): void {
    if (!LOOPBACK.has(req.socket.remoteAddress ?? '')) {
      req.socket.destroy();
      return;
    }
    const url = req.url ?? '/';
    if (url.startsWith(PAC_PATH_PREFIX)) {
      res.writeHead(200, { 'Content-Type': 'application/x-ns-proxy-autoconfig', 'Cache-Control': 'no-store' });
      res.end(pacScript(this.applied ? this.sites : [], this.port));
      return;
    }
    // A plain-http request for a blocked site (the PAC sends nothing else here). Never forwarded.
    let host = req.headers.host ?? '';
    try {
      host = new URL(url).hostname || host;
    } catch {
      // not an absolute address: keep the Host header
    }
    host = host.replace(/:\d+$/, '');
    const blocked = isSiteBlocked(host, this.sites);
    res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(blocked ? blockedPage(host, this.session?.endsAt ?? null) : '');
  }
}
