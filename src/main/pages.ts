// Where the app's own pages are loaded from.
//
// In development, from the Vite dev server. When built, from a privileged app:// protocol instead of
// file://, because pages fetch files (the face model, WebAssembly) and Chromium blocks fetch() on
// file:// URLs. The protocol serves only files inside out/renderer.
import { app, net, protocol } from 'electron';
import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const SCHEME = 'app';
const HOST = 'renderer';
const rendererRoot = normalize(join(import.meta.dirname, '../renderer'));

/** Must run before the app is ready. */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

/** Must run after the app is ready. */
export function serveAppScheme(): void {
  protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url);
    const file = normalize(join(rendererRoot, decodeURIComponent(url.pathname)));
    if (url.host !== HOST || !file.startsWith(rendererRoot + sep)) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

export type Page = 'index.html' | 'detector.html' | 'card.html' | 'break.html' | 'blocked.html';

export function pageUrl(page: Page, query: Record<string, string> = {}): string {
  const devServer = process.env['ELECTRON_RENDERER_URL'];
  const base = !app.isPackaged && devServer ? `${devServer}/${page}` : `${SCHEME}://${HOST}/${page}`;
  const search = new URLSearchParams(query).toString();
  return search ? `${base}?${search}` : base;
}

export function preloadPath(name: 'index' | 'detector' | 'card' | 'break'): string {
  return join(import.meta.dirname, `../preload/${name}.cjs`);
}
