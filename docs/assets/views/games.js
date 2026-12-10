// Games: a list of games, or one game when its id is in the address.

import { h, header } from '../lib/dom.js';
import { GAMES } from '../games/registry.js';

export const title = 'Games';

export async function render([gameId]) {
  const game = GAMES.find((g) => g.id === gameId);
  if (game) return game.render();

  const statuses = await Promise.all(GAMES.map((g) => g.status().catch(() => 'Could not load')));
  return h(
    'div',
    {},
    header('Play', 'Games', 'A new round every day, made from what is on the site.'),
    GAMES.map((g, i) =>
      h(
        'a',
        { class: 'card preview', href: `#/games/${g.id}` },
        h('h3', {}, g.name),
        h('p', {}, g.description),
        h('span', { class: 'meta' }, statuses[i]),
        h('span', { class: 'go' }, 'Play'),
      ),
    ),
  );
}
