// Daily trivia: five questions drawn from what is on the site today, so
// reading the other tabs is how you win.

import { STYLE } from '../lib/model.mjs';

const SECTIONS = ['books', 'crafts', 'news', 'history'];

// A small seeded shuffle, so the correct answer is not always in the same
// slot and a rerun on the same day gives the same order.
function shuffle(items, seedText) {
  let seed = [...seedText].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function material(store, manifest, day) {
  const [books, craft, news, history] = await Promise.all([
    manifest.books && store.read(`books/${manifest.books.current}.json`),
    manifest.crafts && store.read(`crafts/${manifest.crafts.current}.json`),
    manifest.news && store.read(`news/${manifest.news.current}.json`),
    manifest.history && store.read(`history/${manifest.history.current}.json`),
  ]);
  const parts = [];
  if (books) {
    parts.push(`BOOKS (${books.label}):\n${books.books.map((b) => `- ${b.title} by ${b.author} (${b.genre}): ${b.description}`).join('\n')}`);
  }
  if (craft) {
    // Only lessons already unlocked, so a question never spoils a later day.
    const unlocked = craft.lessons.slice(0, day.weekStart === craft.weekStart ? day.weekday : 7);
    parts.push(`CRAFTS (${craft.name}): ${craft.overview}\n${unlocked.map((l) => `- ${l.day}, ${l.title}: ${l.body}`).join('\n')}`);
  }
  if (news) {
    const items = Object.values(news.sections).flat();
    parts.push(`NEWS:\n${items.map((n) => `- ${n.headline}: ${n.summary}`).join('\n')}`);
  }
  if (history) {
    parts.push(
      `HISTORY (${history.longDate}):\n${history.events.map((e) => `- ${e.year}: ${e.title}. ${e.story}`).join('\n')}\n` +
        `${history.births.map((b) => `- Born ${b.year}: ${b.name}. ${b.note}`).join('\n')}`,
    );
  }
  return parts;
}

function prompt(parts) {
  return `Write today's quiz: 5 multiple-choice questions, each answerable from the material below, so someone who read today's page can get them right.

Return only JSON: {"questions":[{"question":"...","choices":["four short options"],"answer":0,"section":"books" | "crafts" | "news" | "history","explanation":"one sentence"}]}

Rules:
- One question each from books, crafts, news, and history where that material exists, then one more from any of them.
- Exactly 4 choices, one clearly correct according to the material, the others plausible. "answer" is the index of the correct choice.
- No trick questions. Each question makes sense on its own.

${parts.join('\n\n')}

${STYLE}`;
}

function fake() {
  return {
    questions: SECTIONS.map((section) => ({
      question: `A mock question about ${section}?`,
      choices: ['Right answer', 'Wrong one', 'Also wrong', 'Not this'],
      answer: 0,
      section,
      explanation: 'A mock explanation.',
    })),
  };
}

export async function updateTrivia({ day, store, ask, manifest, force }) {
  const done = manifest.games?.trivia?.current === day.date && (await store.exists(`games/trivia/${day.date}.json`));
  if (!force && done) return false;

  const parts = await material(store, manifest, day);
  if (parts.length < 2) throw new Error('Not enough of today’s content is available to write a quiz.');

  const { model, data } = await ask(prompt(parts), { label: 'trivia', fake });

  const questions = (data.questions ?? [])
    .filter(
      (q) =>
        q?.question &&
        Array.isArray(q.choices) &&
        q.choices.length === 4 &&
        new Set(q.choices.map(String)).size === 4 &&
        Number.isInteger(q.answer) &&
        q.answer >= 0 &&
        q.answer < 4,
    )
    .slice(0, 5)
    .map((q, i) => {
      const correct = String(q.choices[q.answer]);
      const choices = shuffle(q.choices.map(String), `${day.date}-${i}`);
      return {
        question: q.question,
        choices,
        answer: choices.indexOf(correct),
        section: SECTIONS.includes(q.section) ? q.section : 'news',
        explanation: q.explanation ?? '',
      };
    });
  if (questions.length < 3) throw new Error('The quiz came back with too few usable questions.');

  await store.write(`games/trivia/${day.date}.json`, { date: day.date, generatedAt: day.generatedAt, model, questions });
  manifest.games = { ...manifest.games, trivia: { current: day.date, updatedAt: day.generatedAt } };
  return true;
}
