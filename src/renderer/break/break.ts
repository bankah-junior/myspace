// The eye break reminder: a corner card (view=card) or a full-screen pause (view=screen; only the
// screen you're on, main=1, shows the countdown). Updates come once a second from the main process.
import type { BreakApi, EyeBreakState } from '../../shared/ipc';
import './break.css';

declare global {
  interface Window {
    eyeBreak: BreakApi;
  }
}

const query = new URLSearchParams(location.search);
const view = query.get('view') === 'screen' ? 'screen' : 'card';
document.body.classList.add(`view-${view}`);
if (view === 'screen' && query.get('main') !== '1') document.body.classList.add('quiet');
if (query.get('blurred') === '1') document.body.classList.add('blurred');

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const seconds = $('seconds');
const title = $('title');
const detail = $('detail');
const status = $('status');
const snooze = $<HTMLButtonElement>('snooze');
const progress = document.querySelector<SVGCircleElement>('.ring-progress');
const CIRCUMFERENCE = 2 * Math.PI * 52;
if (progress) progress.style.strokeDasharray = `${CIRCUMFERENCE}`;

snooze.addEventListener('click', () => window.eyeBreak.act('snooze'));
$('skip').addEventListener('click', () => window.eyeBreak.act('skip'));
$('meeting').addEventListener('click', () => window.eyeBreak.act('meeting'));

function setProgress(done: number): void {
  if (progress) progress.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, done)))}`;
}
setProgress(0);

/** Breaks taken when this reminder opened: one more means this one is done. */
let takenAtStart: number | null = null;
let finished = false;

function finish(): void {
  finished = true;
  document.body.classList.add('done');
  setProgress(1);
  seconds.textContent = '✓';
  title.textContent = 'Nice. Back to it.';
  detail.textContent = 'Your eyes had a proper rest.';
  status.textContent = '';
}

window.eyeBreak.onState((s: EyeBreakState) => {
  if (finished) return;
  takenAtStart ??= s.today.taken;
  if (s.today.taken > takenAtStart) return finish();
  if (s.phase !== 'resting') return;

  const left = Math.max(0, s.restLeftMs);
  seconds.textContent = String(Math.ceil(left / 1000));
  setProgress(1 - left / s.restMs);
  snooze.hidden = !s.canSnooze;
  document.body.classList.toggle('hands-on', s.handsOn);
  status.textContent = s.handsOn
    ? 'Paused while you use the mouse or keyboard. Let go to count down.'
    : 'Counting down…';
});
