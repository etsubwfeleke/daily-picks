// Today in history: events, births, and a fun fact, from Wikipedia.

import { loadCurrent } from '../lib/data.js';
import { h, header, outLink, staleNotice } from '../lib/dom.js';

export const title = 'Today in history';

function eventCard(event) {
  return h(
    'article',
    { class: 'card' },
    h('div', { class: 'year' }, String(event.year)),
    h('h3', {}, event.title),
    h('p', { class: 'muted' }, event.story),
    event.whyItMatters ? h('p', { class: 'why' }, h('strong', {}, 'Why it matters: '), event.whyItMatters) : null,
    event.url ? outLink(event.url, 'Read more on Wikipedia', { class: 'meta link' }) : null,
  );
}

export async function render() {
  const history = await loadCurrent('history');
  if (!history) throw new Error('not-found');

  return h(
    'div',
    {},
    header('On this day', history.longDate, 'What happened on this date in other years.'),
    staleNotice(history.date, 'history'),
    history.events.map(eventCard),
    history.births.length > 0
      ? [
          h('h2', {}, 'Born on this day'),
          h(
            'ul',
            { class: 'card born' },
            history.births.map((person) =>
              h('li', {}, h('strong', {}, `${person.year} · `), person.url ? outLink(person.url, person.name) : person.name, person.note ? h('div', { class: 'meta' }, person.note) : null),
            ),
          ),
        ]
      : null,
    history.funFact
      ? [
          h('h2', {}, 'Fun fact of the day'),
          h('div', { class: 'card' }, h('p', {}, history.funFact.text), history.funFact.url ? outLink(history.funFact.url, 'Source', { class: 'meta link' }) : null),
        ]
      : null,
    h('p', { class: 'meta', style: 'margin-top:24px' }, 'From Wikipedia’s “On this day”, retold by AI.'),
  );
}
