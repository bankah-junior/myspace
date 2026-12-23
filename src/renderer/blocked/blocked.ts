// The "app blocked" notice. Everything it shows comes in the URL; it has no API and takes no clicks.
import './blocked.css';

const q = new URLSearchParams(location.search);
const name = q.get('name') || 'This app';
const until = q.get('until');
const minimised = q.get('minimised') === '1';

const title = document.getElementById('title');
const detail = document.getElementById('detail');
// textContent, never innerHTML: the name comes from the app's own file.
if (title) title.textContent = minimised ? `${name} is blocked` : `${name} can't be minimised`;
if (detail) {
  const when = until ? `until ${until}` : 'until you end the session';
  detail.textContent = minimised
    ? q.get('mode') === 'allow'
      ? `Not on your allow list. Focus session ${when}.`
      : `On your block list. Focus session ${when}.`
    : 'It runs as administrator, so Windows won’t let MySpace minimise it.';
}
