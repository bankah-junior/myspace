import type { CardApi } from '../../shared/ipc';
import './card.css';

declare global {
  interface Window {
    card: CardApi;
  }
}

const params = new URLSearchParams(location.search);
const restore = params.get('restore');
const preview = params.get('preview') === '1';

const detail = document.getElementById('detail');
if (detail) {
  detail.textContent = preview
    ? 'This is a preview of what happens when someone else appears. It closes in a few seconds.'
    : restore === 'manual'
      ? 'Your screens are hidden until you choose to show them.'
      : "Your screens are hidden. They'll come back when you're alone again.";
}

const button = document.getElementById('show');
button?.addEventListener('click', () => window.card.dismiss());
button?.focus();

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.card.dismiss();
});
