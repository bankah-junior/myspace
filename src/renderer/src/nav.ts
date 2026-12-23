import type { IconName } from './components/Icon';

export type PageId = 'overview' | 'focus' | 'privacy' | 'apps' | 'time' | 'eyes' | 'web' | 'settings';

export interface NavItem {
  id: PageId;
  label: string;
  icon: IconName;
  group: 'main' | 'protect' | 'wellbeing' | 'insights' | 'upcoming' | 'footer';
}

/** In sidebar order. Ctrl+1… opens them in this order. */
export const NAV: readonly NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'home', group: 'main' },
  { id: 'focus', label: 'Focus blur', icon: 'focus', group: 'protect' },
  { id: 'privacy', label: 'Onlooker guard', icon: 'shield', group: 'protect' },
  { id: 'eyes', label: 'Eye breaks', icon: 'eye', group: 'wellbeing' },
  { id: 'time', label: 'Time tracking', icon: 'chart', group: 'insights' },
  { id: 'apps', label: 'App blocking', icon: 'apps', group: 'upcoming' },
  { id: 'web', label: 'Website blocking', icon: 'globe', group: 'upcoming' },
  { id: 'settings', label: 'Settings', icon: 'settings', group: 'footer' },
];
