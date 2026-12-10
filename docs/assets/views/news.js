// News: the daily briefing, in three sections.

import { loadCurrent } from '../lib/data.js';
import { formatTime, h, header, outLink, staleNotice } from '../lib/dom.js';

export const title = 'News';

const SECTIONS = [
  ['world', 'World news'],
  ['fun', 'Interesting and fun'],
  ['ai', 'AI news'],
];

function story(item) {
  return h(
    'article',
    { class: 'card story' },
    h('h3', {}, outLink(item.url, item.headline)),
    h('div', { class: 'meta' }, item.source),
    h('p', { class: 'muted', style: 'margin-top:6px' }, item.summary),
  );
}

export async function render() {
  const news = await loadCurrent('news');
  if (!news) throw new Error('not-found');

  return h(
    'div',
    {},
    header('Daily briefing', 'News', null),
    h('p', { class: 'meta' }, `Last updated ${formatTime(news.generatedAt)}`),
    staleNotice(news.date, 'the news'),
    news.overview ? h('p', { class: 'lede', style: 'margin-top:12px' }, news.overview) : null,
    SECTIONS.map(([key, label]) =>
      news.sections[key]?.length ? [h('h2', {}, label), news.sections[key].map(story)] : null,
    ),
    h('p', { class: 'meta', style: 'margin-top:24px' }, 'Summaries are written by AI from each outlet’s headline and blurb. Open the story for the full report.'),
  );
}
