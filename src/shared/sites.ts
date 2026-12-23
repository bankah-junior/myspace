// Website blocking (F5), shared by the page and the main process: reading a typed domain, and presets.

/** Turns what someone types ("https://www.YouTube.com/watch?v=1", "*.reddit.com") into a domain
 * ("youtube.com", "reddit.com"), or null if it isn't one. Subdomains are always included. */
export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // scheme
  s = s.split(/[/?#]/)[0] ?? ''; // path, query, fragment
  s = s.replace(/^[^@]*@/, ''); // user:password@
  s = s.replace(/:\d+$/, ''); // port
  s = s.replace(/^\*\./, '').replace(/\.$/, '');
  s = s.replace(/^www\./, '');
  if (s.length > 253 || !s.includes('.')) return null;
  const labels = s.split('.');
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  if (!labels.every((l) => label.test(l))) return null;
  // A numeric "top-level domain" means an IP address: not supported.
  if (/^\d+$/.test(labels[labels.length - 1] ?? '')) return null;
  return s;
}

export interface SitePreset {
  id: string;
  label: string;
  domains: string[];
}

export const SITE_PRESETS: readonly SitePreset[] = [
  {
    id: 'social',
    label: 'Social',
    domains: [
      'facebook.com',
      'instagram.com',
      'x.com',
      'twitter.com',
      'tiktok.com',
      'snapchat.com',
      'reddit.com',
      'linkedin.com',
      'threads.net',
      'pinterest.com',
    ],
  },
  {
    id: 'video',
    label: 'Video',
    domains: ['youtube.com', 'netflix.com', 'twitch.tv', 'primevideo.com', 'disneyplus.com', 'vimeo.com'],
  },
  {
    id: 'news',
    label: 'News',
    domains: ['bbc.com', 'bbc.co.uk', 'cnn.com', 'nytimes.com', 'theguardian.com', 'news.google.com'],
  },
];
