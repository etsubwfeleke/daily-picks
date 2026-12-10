// Home: one preview card per tab. Each card loads on its own, so one missing
// section never blanks the page.

import { loadCurrent } from '../lib/data.js';
import { h, header, localToday, formatDate } from '../lib/dom.js';
import { counts } from '../lib/tbr.js';
import { GAMES } from '../games/registry.js';
import { weekProgress } from './crafts.js';

export const title = 'Home';

function card(href, eyebrow, heading, body, extra) {
  return h(
    'a',
    { class: 'card preview', href },
    h('p', { class: 'eyebrow' }, eyebrow),
    h('h3', {}, heading),
    body ? h('p', {}, body) : null,
    extra ?? null,
    h('span', { class: 'go' }, 'Open'),
  );
}

const unavailable = (href, eyebrow) => card(href, eyebrow, 'Not available right now', 'It will update with the next morning run.');

const PREVIEWS = [
  async () => {
    const news = await loadCurrent('news');
    const top = news.sections.world[0];
    return card('#/news', 'News', top?.headline ?? 'Today’s briefing', news.overview || top?.summary);
  },
  async () => {
    const list = await loadCurrent('books');
    return card(
      '#/books',
      'Books',
      list.label,
      `${list.books.length} picks, starting with ${list.books[0].title} by ${list.books[0].author}.`,
      h('div', { class: 'mini-covers' }, list.books.filter((b) => b.cover).slice(0, 5).map((b) => h('img', { src: b.cover, alt: '', loading: 'lazy', width: 40, height: 60 }))),
    );
  },
  async () => {
    const craft = await loadCurrent('crafts');
    const { todayIndex, stale } = weekProgress(craft);
    const lesson = craft.lessons[todayIndex];
    return card('#/crafts', 'Craft of the week', craft.name, stale ? craft.intro : `Today: ${lesson.title}`);
  },
  async () => {
    const history = await loadCurrent('history');
    const event = history.events[0];
    return card('#/history', `On this day · ${history.longDate}`, `${event.year}: ${event.title}`, event.story);
  },
  async () => {
    const statuses = await Promise.all(GAMES.map((g) => g.status()));
    return card('#/games', 'Games', GAMES[0].name, statuses[0]);
  },
  async () => {
    const { toRead, read } = counts();
    return card(
      '#/tbr',
      'My TBR',
      toRead > 0 ? `${toRead} to read` : read > 0 ? 'All caught up' : 'Nothing saved yet',
      toRead + read === 0 ? 'Save books from the Books tab and they show up here.' : `${read} finished so far.`,
    );
  },
];

const FALLBACKS = [['#/news', 'News'], ['#/books', 'Books'], ['#/crafts', 'Craft of the week'], ['#/history', 'On this day'], ['#/games', 'Games'], ['#/tbr', 'My TBR']];

export async function render() {
  const results = await Promise.allSettled(PREVIEWS.map((build) => build()));
  return h(
    'div',
    {},
    header(formatDate(localToday(), { weekday: 'long' }), formatDate(localToday()), 'Everything for today, at a glance.'),
    h(
      'div',
      { class: 'home-grid' },
      results.map((result, i) => (result.status === 'fulfilled' ? result.value : unavailable(...FALLBACKS[i]))),
    ),
  );
}
