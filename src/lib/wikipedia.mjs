// Wikipedia's "On this day" feed: events, births, and holidays for a date.
// Free and keyless; Wikimedia only asks for a descriptive user agent.

const UA = { 'user-agent': 'daily-picks (github.com/etsubwfeleke/daily-picks)' };

function toItem(entry) {
  const page = entry.pages?.[0];
  return {
    year: entry.year ?? null,
    text: entry.text,
    context: (page?.extract ?? '').slice(0, 260),
    url: page?.content_urls?.desktop?.page ?? null,
    weight: page?.extract?.length ?? 0,
  };
}

export async function onThisDay(mm, dd) {
  const response = await fetch(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/all/${mm}/${dd}`, {
    headers: UA,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Wikipedia: HTTP ${response.status}`);
  const feed = await response.json();

  // "selected" is Wikipedia's own shortlist for the date; the rest fill up.
  const seen = new Set();
  const events = [...(feed.selected ?? []), ...(feed.events ?? [])]
    .map(toItem)
    .filter((item) => item.text && !seen.has(item.text) && seen.add(item.text))
    .slice(0, 30);

  // No popularity score exists, so a longer article stands in for "notable".
  const births = (feed.births ?? [])
    .map(toItem)
    .filter((item) => item.url)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 35);

  const holidays = (feed.holidays ?? []).map(toItem).slice(0, 10);
  return { events, births, holidays };
}
