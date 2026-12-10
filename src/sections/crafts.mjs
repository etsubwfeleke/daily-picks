// Crafts: one craft per week, with a lesson for each day. All seven lessons
// are written on the first run of the week; the page reveals them day by day.

import { WEEKDAYS } from '../lib/dates.mjs';
import { STYLE } from '../lib/model.mjs';

export const TOPICS = [
  'History and origins',
  'Tools and materials',
  'Basic techniques',
  'Artists and traditions',
  'A beginner project',
  'Tips, mistakes, and fun facts',
  'Inspiration and modern trends',
];

function prompt({ day, earlier }) {
  return `Choose this week's craft (the week of ${day.weekStart}) for a beginner who likes making things by hand, and write a week of short daily lessons about it.

Already featured, do not repeat: ${earlier.join(', ') || 'none yet'}

Return only JSON:
{
  "name": "the craft, like Sashiko or Linocut printing",
  "intro": "one or two sentences on what it is and why it is satisfying",
  "overview": "3 or 4 sentences for a beginner: what you actually do, how long a first piece takes, roughly what it costs to start",
  "supplies": ["5 to 8 things a beginner needs, each a short phrase"],
  "lessons": [{"title": "short title", "body": "4 to 6 sentences"}]
}

"lessons" has exactly 7 entries, in this order:
${TOPICS.map((topic, i) => `${i + 1}. ${WEEKDAYS[i]}: ${topic}${i === 2 ? ' (walk through one technique step by step)' : i === 4 ? ' (what to make and rough steps)' : ''}`).join('\n')}

Rules:
- Pick a craft someone can start at home for under about $40. Vary across weeks: textiles, paper, clay, wood, lettering, jewelry, printmaking, and so on.
- Only state dates, names, and history you are sure of. Describe traditions in general terms rather than invent specifics.

${STYLE}`;
}

function fake() {
  return {
    name: 'Mock craft',
    intro: 'A mock intro.',
    overview: 'A mock overview in a few sentences.',
    supplies: ['Paper', 'Scissors', 'Glue'],
    lessons: TOPICS.map((topic) => ({ title: `About ${topic.toLowerCase()}`, body: `A mock lesson on ${topic.toLowerCase()}. It has a second sentence.` })),
  };
}

export async function updateCrafts({ day, store, ask, manifest, force }) {
  const entry = manifest.crafts ?? { archive: [] };
  if (!force && entry.current === day.weekId && (await store.exists(`crafts/${day.weekId}.json`))) return false;

  const earlierWeeks = entry.archive.filter((week) => week !== day.weekId).slice(0, 20);
  const earlier = (await Promise.all(earlierWeeks.map((week) => store.read(`crafts/${week}.json`))))
    .filter(Boolean)
    .map((craft) => craft.name);

  const { model, data } = await ask(prompt({ day, earlier }), { label: 'crafts', fake });

  const lessons = Array.isArray(data.lessons) ? data.lessons : [];
  if (!data.name || lessons.length !== 7 || lessons.some((lesson) => !lesson?.title || !lesson?.body)) {
    throw new Error('The craft came back without seven complete lessons.');
  }

  await store.write(`crafts/${day.weekId}.json`, {
    weekId: day.weekId,
    weekStart: day.weekStart,
    generatedAt: day.generatedAt,
    model,
    name: data.name,
    intro: data.intro ?? '',
    overview: data.overview ?? '',
    supplies: (data.supplies ?? []).filter((item) => typeof item === 'string').slice(0, 10),
    // Titles sometimes arrive as "Monday: History"; the page already says the day.
    lessons: lessons.map((lesson, i) => ({
      day: WEEKDAYS[i],
      topic: TOPICS[i],
      title: String(lesson.title).replace(new RegExp(`^\\s*(${WEEKDAYS[i]}|day ${i + 1})\\s*[:\\-–]\\s*`, 'i'), ''),
      body: lesson.body,
    })),
  });
  manifest.crafts = {
    current: day.weekId,
    archive: [...new Set([day.weekId, ...entry.archive])].sort().reverse(),
    updatedAt: day.generatedAt,
  };
  return true;
}
