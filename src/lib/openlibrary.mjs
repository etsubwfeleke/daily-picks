// Open Library lookups. A suggested book only reaches the page if Open Library
// has it, which is what keeps invented books out. It also supplies the cover,
// page count, and the publisher text the description is written from.

const UA = { 'user-agent': 'daily-picks (github.com/etsubwfeleke/daily-picks)' };

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// "Sapiens: A Brief History of Humankind" is often stored as just "Sapiens".
const mainTitle = (text) => normalize(text.split(/[:(]/)[0]);

async function getJson(url) {
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Open Library: HTTP ${response.status}`);
  return response.json();
}

function genreFromSubjects(subjects = []) {
  const tagged = subjects.find((subject) => subject.toLowerCase().startsWith('genre:'));
  if (!tagged) return null;
  const genre = tagged.slice(6).trim();
  return genre.charAt(0).toUpperCase() + genre.slice(1);
}

// "The Pragmatic Programmer: 20th Anniversary Edition" by "Andrew Hunt and
// David Thomas" is searched as "The Pragmatic Programmer" by "Andrew Hunt".
const bareTitle = (title) => title.replace(/\s*[,:(-]\s*[^,:(]*\bedition\b.*$/i, '').split(/[:(]/)[0].trim();
const firstAuthor = (author) => author.split(/\s+(?:and|&)\s+|,/i)[0].trim();

/** The real record for a suggested book, or null if no such book exists. */
export async function findBook(pick) {
  const title = bareTitle(pick.title);
  const author = firstAuthor(pick.author);
  const params = new URLSearchParams({
    title,
    author,
    limit: '5',
    fields: 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject',
  });
  try {
    const { docs = [] } = await getJson(`https://openlibrary.org/search.json?${params}`);
    const surname = normalize(author).split(' ').pop();
    const match = docs.find(
      (doc) =>
        mainTitle(doc.title) === mainTitle(title) &&
        (doc.author_name ?? []).some((name) => normalize(name).includes(surname)),
    );
    if (!match) return null;
    const id = match.key.replace('/works/', '');
    return {
      id,
      year: match.first_publish_year ?? null,
      pages: match.number_of_pages_median ?? null,
      genreHint: genreFromSubjects(match.subject),
      url: `https://openlibrary.org${match.key}`,
      cover: match.cover_i ? `https://covers.openlibrary.org/b/id/${match.cover_i}-M.jpg` : null,
    };
  } catch {
    return null;
  }
}

/** The publisher or reader-written blurb, cleaned of markdown and links. */
export async function findDescription(id) {
  try {
    const work = await getJson(`https://openlibrary.org/works/${id}.json`);
    const raw = typeof work.description === 'string' ? work.description : work.description?.value ?? '';
    return raw
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[[^\]]*\]\[\d+\]/g, '')
      .replace(/^\s*\[\d+\]:.*$/gm, '')
      .replace(/[*_#>]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
  } catch {
    return '';
  }
}
