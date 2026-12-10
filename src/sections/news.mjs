// News: a daily briefing written from the morning's RSS headlines. The model
// only summarizes; headlines and links always come straight from the feeds.

import { fetchHeadlines } from '../lib/feeds.mjs';
import { resolvePick } from '../lib/match.mjs';
import { STYLE } from '../lib/model.mjs';

export const GROUPS = ['world', 'fun', 'ai'];
const LIMITS = { world: [3, 7], fun: [2, 4], ai: [2, 5] };

function prompt({ day, headlines }) {
  const list = (group) =>
    headlines
      .map((item, index) => ({ ...item, index }))
      .filter((item) => item.group === group)
      .map((item) => `${item.index}. [${item.source}] ${item.title}${item.summary ? ` - ${item.summary.slice(0, 160)}` : ''}`)
      .join('\n');

  return `Write today's news briefing (${day.weekdayName}, ${day.longDate}) from the headlines below. You only know what these headlines and blurbs say: summarize from them, and never add facts, numbers, or names they do not contain.

Return only JSON:
{
  "overview": "two sentences on the shape of today's news",
  "world": [{"index": 0, "headline": "the first six words of that headline, copied exactly", "summary": "1 to 2 sentences"}],
  "fun": [{"index": 0, "headline": "...", "summary": "1 to 2 sentences"}],
  "ai": [{"index": 0, "headline": "...", "summary": "1 to 2 sentences"}]
}

"index" is the number shown before the headline below, not the position in your answer.

Rules:
- "world": 5 to 7 of the most significant stories, from the World list only, never two about the same event.
- "fun": 3 or 4 from the Interesting and fun list: curious, surprising, or uplifting.
- "ai": 3 to 5 from the AI list. Substance over product launches and funding rounds; skip anything not about AI.
- Use only index numbers from the matching list. Each summary says what happened and why it matters.

World:
${list('world')}

Interesting and fun:
${list('fun')}

AI:
${list('ai')}

${STYLE}`;
}

function fake(headlines) {
  const pick = (group, n) =>
    headlines
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.group === group)
      .slice(0, n)
      .map(({ index }) => ({ index, summary: 'A mock summary of this story.' }));
  return () => ({ overview: 'A mock overview of the day.', world: pick('world', 5), fun: pick('fun', 3), ai: pick('ai', 3) });
}

export async function updateNews({ day, config, store, ask, manifest, force }) {
  if (!force && manifest.news?.current === day.date && (await store.exists(`news/${day.date}.json`))) return false;

  const seen = new Set();
  const headlines = [];
  for (const group of GROUPS) {
    for (const item of await fetchHeadlines(config.feeds[group], config.headlinesPerFeed)) {
      if (seen.has(item.url)) continue;
      seen.add(item.url);
      headlines.push({ ...item, group });
    }
  }
  if (!headlines.some((item) => item.group === 'world')) throw new Error('No world headlines could be fetched.');

  const { model, data } = await ask(prompt({ day, headlines }), { label: 'news', fake: fake(headlines) });

  // Matched on the copied headline words as well as the index, so a summary
  // can never sit under the wrong story.
  const sections = {};
  for (const group of GROUPS) {
    const used = new Set();
    sections[group] = [];
    for (const pick of data[group] ?? []) {
      if (!pick?.summary || sections[group].length === LIMITS[group][1]) continue;
      const echo = pick.headline ?? headlines[pick.index]?.title ?? '';
      const index = resolvePick(headlines, pick, (item) => item.title, `${echo} ${pick.summary}`, 0.2);
      const item = headlines[index];
      if (!item || item.group !== group || used.has(index)) continue;
      used.add(index);
      sections[group].push({ headline: item.title, summary: String(pick.summary).trim(), source: item.source, url: item.url });
    }
  }
  if (sections.world.length < LIMITS.world[0]) throw new Error('The briefing came back with too few world stories.');

  await store.write(`news/${day.date}.json`, {
    date: day.date,
    generatedAt: day.generatedAt,
    model,
    overview: String(data.overview ?? '').trim(),
    sections,
  });
  manifest.news = { current: day.date, updatedAt: day.generatedAt };
  return true;
}
