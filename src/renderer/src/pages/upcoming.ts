// What each upcoming feature will do, as planned in docs/02-features.md and docs/04-roadmap.md.
import type { IconName } from '../components/Icon';

export type UpcomingId = 'apps' | 'time' | 'eyes' | 'web';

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
  apps: {
    id: 'apps',
    title: 'App blocking',
    icon: 'apps',
    milestone: 'Milestone 5',
    tagline: 'Keep distracting apps closed during focus time, or allow only the ones you need.',
    will: [
      'Block list: chosen apps are hidden the moment they open.',
      'Allow list: only the apps you pick can be used.',
      'Focus sessions on a schedule, like weekdays 9 to 12.',
      'A short notice explains what was blocked, never a silent kill.',
    ],
    goodToKnow: 'System apps and MySpace itself can never be blocked.',
  },
  time: {
    id: 'time',
    title: 'Time tracking',
    icon: 'chart',
    milestone: 'Milestone 3',
    tagline: 'See where your day actually goes, app by app.',
    will: [
      'Counts time in the app you’re using, every second.',
      'Leaves out idle time when you step away.',
      'Today, this week and your top apps at a glance.',
      'Stays on this computer. Nothing is uploaded.',
    ],
    goodToKnow: 'Only app names and times are recorded, never what’s on screen.',
  },
  eyes: {
    id: 'eyes',
    title: 'Eye breaks',
    icon: 'eye',
    milestone: 'Milestone 4',
    tagline: 'The 20-20-20 rule: every 20 minutes, look 6 metres away for 20 seconds.',
    will: [
      'Counts only active screen time; a real break resets it.',
      'A gentle reminder, or a soft full-screen pause with a countdown.',
      'Snooze or skip when you’re in the middle of something.',
      'Stays quiet during videos, presentations and calls.',
    ],
    goodToKnow: 'The timer is already built and tested; the reminders come next.',
  },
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

export const UPCOMING_ORDER: readonly UpcomingId[] = ['time', 'eyes', 'apps', 'web'];
