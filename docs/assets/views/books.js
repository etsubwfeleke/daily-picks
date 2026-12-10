// Books: this month's picks as a list, plus an archive of past months.

import { loadJson, loadManifest } from '../lib/data.js';
import { formatMonth, h, header, outLink, toast } from '../lib/dom.js';
import { addBook, isSaved, removeBook, restoreBook } from '../lib/tbr.js';

export const title = 'Books';

export function bookCover(book, size = '') {
  return book.cover
    ? h('img', { class: `book__cover ${size}`, src: book.cover, alt: `Cover of ${book.title}`, loading: 'lazy', width: 84, height: 126 })
    : h('div', { class: `book__cover book__cover--empty ${size}` }, 'No cover');
}

function tbrButton(book, month) {
  const button = h('button', { class: 'button', type: 'button' });
  const paint = () => {
    const saved = isSaved(book.id);
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? 'Added' : 'Add to TBR';
    button.setAttribute('aria-label', saved ? `Remove ${book.title} from your TBR` : `Add ${book.title} to your TBR`);
  };
  button.addEventListener('click', () => {
    if (isSaved(book.id)) {
      const removed = removeBook(book.id);
      toast('Removed from your TBR', { label: 'Undo', run: () => { restoreBook(removed); paint(); } });
    } else {
      addBook(book, month);
    }
    paint();
  });
  paint();
  return button;
}

function bookEntry(book, month) {
  const details = [book.genre, book.pages ? `${book.pages} pages` : null, book.year].filter(Boolean).join(' · ');
  return h(
    'article',
    { class: 'card book' },
    bookCover(book),
    h(
      'div',
      {},
      h('h3', {}, outLink(book.url, book.title)),
      h('div', { class: 'muted' }, book.author),
      h('div', { class: 'meta' }, details),
      h('p', { class: 'description' }, book.description),
      tbrButton(book, month),
    ),
  );
}

export async function render([requested]) {
  const manifest = await loadManifest();
  if (!manifest.books) throw new Error('not-found');
  const month = requested && manifest.books.archive.includes(requested) ? requested : manifest.books.current;
  const list = await loadJson(`books/${month}.json`);
  const isCurrent = month === manifest.books.current;

  const past = manifest.books.archive.filter((m) => m !== manifest.books.current);
  return h(
    'div',
    {},
    header(
      isCurrent ? 'Books this month' : 'From the archive',
      isCurrent ? list.label : `${formatMonth(month)} picks`,
      isCurrent ? 'A new list on the first of each month. Save the ones you want to read.' : null,
    ),
    isCurrent ? null : h('p', {}, h('a', { class: 'link', href: '#/books' }, 'Back to this month')),
    list.books.map((book) => bookEntry(book, month)),
    past.length > 0
      ? [
          h('h2', {}, 'Past months'),
          h(
            'nav',
            { class: 'chips', 'aria-label': 'Past months' },
            past.map((m) => h('a', { class: 'chip', href: `#/books/${m}`, 'aria-current': m === month ? 'page' : null }, formatMonth(m))),
          ),
        ]
      : null,
  );
}
