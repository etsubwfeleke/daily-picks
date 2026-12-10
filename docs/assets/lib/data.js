// Loading the JSON files the daily job writes. Each file is fetched once per
// visit; a failed fetch is forgotten so "Try again" really tries again.

const cache = new Map();

export function loadJson(path) {
  if (!cache.has(path)) {
    const request = fetch(`data/${path}`, { cache: 'no-cache' }).then((response) => {
      if (!response.ok) throw new Error(response.status === 404 ? 'not-found' : `HTTP ${response.status}`);
      return response.json();
    });
    request.catch(() => cache.delete(path));
    cache.set(path, request);
  }
  return cache.get(path);
}

export const loadManifest = () => loadJson('manifest.json');

export function clearCache() {
  cache.clear();
}

/** The current file for a section, or null if the section has never run. */
export async function loadCurrent(section) {
  const manifest = await loadManifest();
  const paths = {
    books: manifest.books && `books/${manifest.books.current}.json`,
    crafts: manifest.crafts && `crafts/${manifest.crafts.current}.json`,
    news: manifest.news && `news/${manifest.news.current}.json`,
    history: manifest.history && `history/${manifest.history.current}.json`,
    trivia: manifest.games?.trivia && `games/trivia/${manifest.games.trivia.current}.json`,
  };
  return paths[section] ? loadJson(paths[section]) : null;
}
