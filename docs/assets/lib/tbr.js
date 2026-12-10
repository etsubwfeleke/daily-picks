// The to-be-read list, kept in this browser. Each book keeps a copy of what
// was shown, so it still displays after its month leaves the Books tab.

import { readStore, writeStore } from './storage.js';

const KEY = 'dp.tbr.v1';

export const getTbr = () => readStore(KEY, {});

function save(list) {
  writeStore(KEY, list);
  window.dispatchEvent(new Event('tbr-change'));
}

export const isSaved = (id) => Boolean(getTbr()[id]);

export function addBook(book, month) {
  const list = getTbr();
  list[book.id] = { book, month, status: 'to-read', addedAt: new Date().toISOString() };
  save(list);
}

export function removeBook(id) {
  const list = getTbr();
  const removed = list[id];
  delete list[id];
  save(list);
  return removed;
}

export function restoreBook(entry) {
  const list = getTbr();
  list[entry.book.id] = entry;
  save(list);
}

export function setStatus(id, status) {
  const list = getTbr();
  if (!list[id]) return;
  list[id].status = status;
  list[id].readAt = status === 'read' ? new Date().toISOString() : undefined;
  save(list);
}

export function counts() {
  const entries = Object.values(getTbr());
  return { toRead: entries.filter((e) => e.status === 'to-read').length, read: entries.filter((e) => e.status === 'read').length };
}
