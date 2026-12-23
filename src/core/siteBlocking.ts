// Website blocking rules (F5). Pure: which hosts are blocked, and the proxy auto-config (PAC) script and
// address that send only blocked sites to MySpace's local server.
// Reading typed domains and the presets live in shared/sites.ts, since the page uses them too.

/** Whether `host` is one of `domains` or a subdomain of one. */
export function isSiteBlocked(host: string, domains: readonly string[]): boolean {
  const h = host.trim().toLowerCase().replace(/\.$/, '');
  return domains.some((d) => h === d || h.endsWith(`.${d}`));
}

/** The PAC script: blocked domains go to MySpace's proxy on `port`, everything else direct. */
export function pacScript(domains: readonly string[], port: number): string {
  // Domains are checked by normalizeDomain (shared/sites.ts), so they are safe in a JS string.
  const list = JSON.stringify([...domains]);
  return `// MySpace website blocking: only these sites go to MySpace, which refuses them.
function FindProxyForURL(url, host) {
  host = host.toLowerCase();
  var blocked = ${list};
  for (var i = 0; i < blocked.length; i++) {
    var d = blocked[i];
    if (host === d || dnsDomainIs(host, "." + d)) return "PROXY 127.0.0.1:${port}";
  }
  return "DIRECT";
}
`;
}

/** The PAC address MySpace uses. Anything matching it at start-up is a leftover from a crash. */
export const PAC_PATH_PREFIX = '/myspace-';

export function isOwnPacUrl(url: string | null): boolean {
  return !!url && /^http:\/\/127\.0\.0\.1:\d+\/myspace-[\w-]+\.pac$/.test(url);
}
