// main.js — boot the game: mount the UI on #root and report any startup
// failure into the page title, so a headless check can see it.

import { mountGame } from './ui.js';

window.addEventListener('error', (event) => {
  document.title = `CHAINED! — error: ${event.message}`;
});

try {
  mountGame(document.getElementById('root'));
} catch (err) {
  document.title = `CHAINED! — error: ${err.message}`;
  throw err;
}
