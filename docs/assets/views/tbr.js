// My TBR: every saved book, split into to-read and read. Lives in this
// browser only.

import { formatDate, h, header, outLink, toast } from '../lib/dom.js';
import { storageWorks } from '../lib/storage.js';
import { getTbr, removeBook, restoreBook, setStatus } from '../lib/tbr.js';
import { bookCover } from './books.js';

export const title = 'My TBR';

function entryCard(entry, rerender) {
  const { book } = entry;
  const read = entry.status === 'read';
  return h(
    'article',
    { class: 'card book' },
    bookCover(book),
    h(
      'div',
      {},
      h('h3', {}, outLink(book.url, book.title)),
      h('div', { class: 'muted' }, book.author),
      h('div', { class: 'meta' }, read && entry.readAt ? `Read ${formatDate(entry.readAt.slice(0, 10))}` : `Saved ${formatDate(entry.addedAt.slice(0, 10))}`),
      h(
        'div',
        { class: 'row', style: 'margin-top:12px' },
        h(
          'button',
          { class: 'button', type: 'button', onClick: () => { setStatus(book.id, read ? 'to-read' : 'read'); rerender(); } },
          read ? 'Not read yet' : 'Mark as read',
        ),
        h(
          'button',
          {
            class: 'button button--quiet',
            type: 'button',
            onClick: () => {
              const removed = removeBook(book.id);
              rerender();
              toast(`Removed ${book.title}`, { label: 'Undo', run: () => { restoreBook(removed); rerender(); } });
            },
          },
          'Remove',
        ),
      ),
    ),
  );
}

export async function render() {
  const container = h('div');
  const draw = () => {
    const entries = Object.values(getTbr()).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    const toRead = entries.filter((e) => e.status !== 'read');
    const read = entries.filter((e) => e.status === 'read');
    // h() flattens nested lists; replaceChildren does not, so one wrapper does it.
    container.replaceChildren(
      h(
        'div',
        {},
        header('Your list', 'My TBR', 'Books you saved from the Books tab. Saved in this browser, so it stays on this device.'),
        storageWorks() ? null : h('p', { class: 'notice' }, 'This browser is not letting the site save anything (private browsing can do this), so your list will not be kept.'),
        entries.length === 0
          ? h('div', { class: 'card' }, h('p', {}, 'Nothing saved yet.'), h('a', { class: 'button', href: '#/books' }, 'Browse this month’s books'))
          : null,
        toRead.length > 0 ? [h('h2', {}, `To read (${toRead.length})`), toRead.map((e) => entryCard(e, draw))] : null,
        read.length > 0 ? [h('h2', {}, `Read (${read.length})`), read.map((e) => entryCard(e, draw))] : null,
      ),
    );
  };
  draw();
  return container;
}
