// Books: a new list on the first run of each month, kept for the archive.

import { resolvePick } from '../lib/match.mjs';
import { STYLE } from '../lib/model.mjs';
import { findBook, findDescription } from '../lib/openlibrary.mjs';

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const sentences = (text) => (text.match(/[^.!?]+[.!?]+/g) ?? []).length;

async function earlierTitles(store, months) {
  const lists = await Promise.all(months.map((month) => store.read(`books/${month}.json`, { books: [] })));
  return lists.flatMap((list) => list.books.map((book) => `${book.title} by ${book.author}`));
}

function pickPrompt({ day, config, earlier, count }) {
  return `Choose books for ${day.monthName} ${day.year} for one reader.

Their interests:
${config.interests.map((interest) => `- ${interest}`).join('\n')}

Already recommended in earlier months, do not repeat: ${earlier.join('; ') || 'none yet'}

Return only JSON: {"books":[{"title":"the published title, without subtitle or edition","author":"one author's full name","genre":"one or two words, like Literary fiction or Popular science"}]}

Rules:
- ${count + 3} books in order of preference, so there are backups if some cannot be found. Real books, easy to find in a library.
- A spread: at least two novels, at least two nonfiction, one about AI or technology, one about making things or creativity, and one that suits ${day.monthName}.
- Mix classics with books from the last ten years.`;
}

function describePrompt(books) {
  return `Write a short description of each book below for a reading list.

For each: 3 to 5 sentences on what the book is about: the premise, the main character or main argument, and what kind of read it is. No major spoilers, nothing past the setup. Describe the book itself, never a particular edition. Where publisher text is given, base the description on it. Where none is given, use only what you know for certain and stay general rather than invent details.

${books.map((book, i) => `${i}. ${book.title} by ${book.author} (${book.genre}). Publisher text: ${book.blurb || 'none'}`).join('\n')}

Return only JSON: {"descriptions":[{"index":0,"title":"the book's title","description":"..."}]}

${STYLE}`;
}

function fakePicks() {
  return {
    books: [
      { title: 'The Invisible Garden of Quantum Bees', author: 'Nobody Smithfield', genre: 'Made up' },
      { title: 'Piranesi', author: 'Susanna Clarke', genre: 'Fantasy' },
      { title: 'The Pragmatic Programmer', author: 'Andrew Hunt', genre: 'Programming' },
      { title: 'Braiding Sweetgrass', author: 'Robin Wall Kimmerer', genre: 'Nature writing' },
      { title: 'Klara and the Sun', author: 'Kazuo Ishiguro', genre: 'Literary fiction' },
      { title: 'Steal Like an Artist', author: 'Austin Kleon', genre: 'Creativity' },
      { title: 'A Christmas Carol', author: 'Charles Dickens', genre: 'Classic' },
    ],
  };
}

export async function updateBooks({ day, config, store, ask, manifest, force }) {
  const entry = manifest.books ?? { archive: [] };
  if (!force && entry.current === day.month && (await store.exists(`books/${day.month}.json`))) return false;

  const count = config.booksPerMonth;
  const earlierMonths = entry.archive.filter((month) => month !== day.month);
  const earlier = await earlierTitles(store, earlierMonths);
  const used = new Set(earlier.map((line) => normalize(line.split(' by ')[0])));

  const picks = await ask(pickPrompt({ day, config, earlier, count }), { label: 'books', fake: fakePicks });

  const books = [];
  for (const pick of picks.data.books ?? []) {
    if (books.length === count) break;
    if (!pick?.title || !pick?.author || used.has(normalize(pick.title))) continue;
    const found = await findBook(pick);
    if (!found || books.some((book) => book.id === found.id)) {
      console.log(`books: skipped ${pick.title} by ${pick.author} (not in Open Library)`);
      continue;
    }
    books.push({
      ...found,
      title: pick.title,
      author: pick.author,
      genre: pick.genre || found.genreHint || 'Fiction',
      blurb: await findDescription(found.id),
    });
  }
  if (books.length < 3) throw new Error(`Only ${books.length} suggested books could be found in Open Library.`);

  const written = await ask(describePrompt(books), {
    label: 'book descriptions',
    fake: () => ({ descriptions: books.map((_, index) => ({ index, description: 'A mock description. It says what the book is about. It has three sentences.' })) }),
  });
  // Matched on the title it names, in case the index is off.
  const byIndex = new Map();
  for (const item of written.data.descriptions ?? []) {
    const index = resolvePick(books, item, (book) => book.title, item.title ?? books[item.index]?.title ?? '', 0.5);
    if (index !== -1 && !byIndex.has(index)) byIndex.set(index, item.description);
  }

  const list = {
    month: day.month,
    label: `${day.monthName} Picks`,
    year: day.year,
    generatedAt: day.generatedAt,
    model: written.model,
    books: books.map(({ blurb, genreHint, ...book }, index) => {
      const description = String(byIndex.get(index) ?? '').trim();
      // Fall back to the publisher's own words rather than show a bad summary.
      const fallback = blurb.split(/(?<=[.!?])\s+/).slice(0, 4).join(' ');
      return { ...book, description: sentences(description) >= 2 ? description : fallback };
    }),
  };

  await store.write(`books/${day.month}.json`, list);
  manifest.books = {
    current: day.month,
    archive: [...new Set([day.month, ...entry.archive])].sort().reverse(),
    updatedAt: day.generatedAt,
  };
  return true;
}
