import type { CardApi } from '../../shared/ipc';
import './card.css';

declare global {
  interface Window {
    card: CardApi;
  }
}

const restore = new URLSearchParams(location.search).get('restore');

const detail = document.getElementById('detail');
if (detail) {
  detail.textContent =
    restore === 'manual'
      ? 'Your screens are hidden until you choose to show them.'
      : "Your screens are hidden. They'll come back when you're alone again.";
}

const button = document.getElementById('show');
button?.addEventListener('click', () => window.card.dismiss());
button?.focus();

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.card.dismiss();
});
