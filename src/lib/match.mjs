// Models are asked to point at source items by index, but they sometimes
// count their own answers instead. So each pick also repeats a few words of
// what it chose, and that echo decides which item it means.

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'about', 'their', 'have', 'been', 'were', 'says']);

function words(text) {
  return new Set(
    String(text ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP.has(word)),
  );
}

function overlap(echo, target) {
  const a = words(echo);
  if (a.size === 0) return 0;
  const b = words(target);
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / a.size;
}

/**
 * The index of the item a pick refers to, or -1. Uses the stated index when
 * the echo agrees with it, otherwise the best-matching item.
 */
export function resolvePick(items, pick, textOf, echo, minimum = 0.34) {
  const stated = Number.isInteger(pick?.index) ? pick.index : -1;
  if (items[stated] && overlap(echo, textOf(items[stated])) >= minimum) return stated;

  let best = -1;
  let bestScore = minimum;
  items.forEach((item, i) => {
    const score = overlap(echo, textOf(item));
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}
