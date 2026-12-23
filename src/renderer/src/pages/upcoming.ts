// What each upcoming feature will do, as planned in docs/02-features.md and docs/04-roadmap.md.
import type { IconName } from '../components/Icon';

export type UpcomingId = 'web';

export interface Upcoming {
  id: UpcomingId;
  title: string;
  icon: IconName;
  milestone: string;
  tagline: string;
  will: string[];
  goodToKnow: string;
}

export const UPCOMING: Record<UpcomingId, Upcoming> = {
  web: {
    id: 'web',
    title: 'Website blocking',
    icon: 'globe',
    milestone: 'Milestone 6',
    tagline: 'Make distracting sites unreachable during focus time, in every browser.',
    will: [
      'Block whole sites, subdomains included.',
      'Works across browsers, not just one.',
      'Switches on and off with your focus sessions.',
      'Removes every block cleanly if you uninstall.',
    ],
    goodToKnow: 'Blocking sites needs administrator permission once, when you set it up.',
  },
};

export const UPCOMING_ORDER: readonly UpcomingId[] = ['web'];
