// The router. Each tab is a module with a render(params) function that
// returns a node; this file handles the tabs, loading, and errors around them.

import { clearCache } from './lib/data.js';
import { h } from './lib/dom.js';
import * as books from './views/books.js';
import * as crafts from './views/crafts.js';
import * as games from './views/games.js';
import * as history from './views/history.js';
import * as home from './views/home.js';
import * as news from './views/news.js';
import * as tbr from './views/tbr.js';

const VIEWS = { home, books, crafts, news, history, games, tbr };
const view = document.getElementById('view');
let renderCount = 0;
let lastTab = null;

function parseHash() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { name: VIEWS[name] ? name : 'home', params };
}

function errorBox(error, retry) {
  const missing = error?.message === 'not-found';
  return h(
    'div',
    { class: 'error-box', role: 'alert' },
    h('h2', {}, missing ? 'Nothing here yet' : 'This did not load'),
    h(
      'p',
      { class: 'muted' },
      missing
        ? 'This section has not been filled in yet. It updates automatically each morning.'
        : 'Check your connection and try again. If it keeps happening, the morning update may have failed.',
    ),
    h('button', { class: 'button', type: 'button', onClick: () => { clearCache(); retry(); } }, 'Try again'),
  );
}

async function render() {
  const { name, params } = parseHash();
  const ticket = ++renderCount;

  for (const tab of document.querySelectorAll('.tabs a')) {
    if (tab.dataset.tab === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  view.replaceChildren(h('p', { class: 'loading', role: 'status' }, 'Loading...'));
  if (name !== lastTab) window.scrollTo(0, 0);
  lastTab = name;

  try {
    const node = await VIEWS[name].render(params, { rerender: render });
    if (ticket !== renderCount) return; // A newer tab was opened meanwhile.
    view.replaceChildren(node);
    document.title = `${VIEWS[name].title} · Daily picks`;
  } catch (error) {
    console.error(error);
    if (ticket === renderCount) view.replaceChildren(errorBox(error, render));
  }
}

window.addEventListener('hashchange', render);
render();
