// Today in history: events, births, and a fun fact for today's date, written
// from Wikipedia's "On this day" entries so the facts come from Wikipedia.

import { resolvePick } from '../lib/match.mjs';
import { STYLE } from '../lib/model.mjs';
import { onThisDay } from '../lib/wikipedia.mjs';

function prompt({ day, feed }) {
  const lines = (items) =>
    items.map((item, i) => `${i}. ${item.year ?? ''} - ${item.text}${item.context ? ` (Context: ${item.context})` : ''}`).join('\n');

  return `Write "Today in history" for ${day.longDate} from the Wikipedia entries below. Use only facts in these entries. If an entry is thin, keep the story short rather than add details.

Return only JSON:
{
  "events": [{"index": 0, "year": 1900, "entry": "the first six words of that entry, copied exactly", "title": "short headline, 4 to 8 words", "story": "2 to 4 sentences", "whyItMatters": "one sentence"}],
  "births": [{"index": 0, "year": 1900, "entry": "the person's name, copied exactly", "note": "one short sentence on who they were or are"}],
  "funFact": {"source": "event" | "birth" | "holiday", "index": 0, "entry": "the first six words of the entry it comes from", "text": "one or two sentences"}
}

"index" is the number shown before the entry in its own list below, not the position in your answer.

Rules:
- "events": 5 events, spread across the centuries and mixing politics, science, culture, and invention. Do not stack up disasters.
- "births": 4 or 5 people a general reader would find interesting.
- "funFact": the most surprising or delightful thing in any entry below.

Events:
${lines(feed.events)}

Births:
${lines(feed.births)}

Holidays and observances:
${lines(feed.holidays)}

${STYLE}`;
}

function fake() {
  return {
    events: [0, 1, 2, 3, 4].map((index) => ({ index, title: 'A mock headline', story: 'A mock story. It has two sentences.', whyItMatters: 'A mock reason.' })),
    births: [0, 1, 2, 3].map((index) => ({ index, note: 'A mock note.' })),
    funFact: { source: 'event', index: 0, text: 'A mock fun fact.' },
    mock: true,
  };
}

export async function updateHistory({ day, store, ask, manifest, force }) {
  if (!force && manifest.history?.current === day.date && (await store.exists(`history/${day.date}.json`))) return false;

  const feed = await onThisDay(day.mm, day.dd);
  if (feed.events.length < 4) throw new Error('Wikipedia returned too few events for today.');

  const { model, data } = await ask(prompt({ day, feed }), { label: 'history', fake });

  // Each pick is matched on its year and the words it copied, not just its
  // index: a wrong index once put 2017 above a story about 1979.
  const textOf = (item) => `${item.year ?? ''} ${item.text}`;
  const pickFrom = (items, picks, build) => {
    const used = new Set();
    const found = [];
    for (const pick of picks ?? []) {
      const index = data.mock ? pick.index : resolvePick(items, pick, textOf, `${pick.year ?? ''} ${pick.entry ?? ''}`);
      if (index === -1 || used.has(index)) continue;
      used.add(index);
      found.push(build(items[index], pick));
    }
    return found;
  };

  const events = pickFrom(feed.events, data.events, (item, pick) => ({
    year: item.year,
    title: pick.title || item.text,
    story: pick.story || item.text,
    whyItMatters: pick.whyItMatters ?? '',
    url: item.url,
  })).slice(0, 6);
  if (events.length < 4) throw new Error('Today in history came back with too few events.');

  const births = pickFrom(feed.births, data.births, (item, pick) => ({
    year: item.year,
    name: item.text,
    note: pick.note ?? '',
    url: item.url,
  })).slice(0, 5);

  const factSource = { event: feed.events, birth: feed.births, holiday: feed.holidays }[data.funFact?.source] ?? [];
  const factIndex = data.funFact ? resolvePick(factSource, data.funFact, textOf, `${data.funFact.entry ?? ''} ${data.funFact.text ?? ''}`, 0.2) : -1;
  const funFact = data.funFact?.text ? { text: data.funFact.text, url: factSource[factIndex]?.url ?? null } : null;

  await store.write(`history/${day.date}.json`, {
    date: day.date,
    longDate: day.longDate,
    generatedAt: day.generatedAt,
    model,
    events,
    births,
    funFact,
  });
  manifest.history = { current: day.date, updatedAt: day.generatedAt };
  return true;
}
