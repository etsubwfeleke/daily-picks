// Calendar helpers. Everything is worked out in the site's time zone, so
// "today" means the reader's today, not the server's.

const DAY_MS = 86_400_000;

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function toUtc(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date, n) {
  return new Date(toUtc(date).getTime() + n * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from, to) {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** ISO 8601 week id, e.g. 2026-W50. Weeks start on Monday. */
export function isoWeekId(date) {
  const thursday = toUtc(date);
  thursday.setUTCDate(thursday.getUTCDate() - ((thursday.getUTCDay() + 6) % 7) + 3);
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const firstThursday = new Date(jan4);
  firstThursday.setUTCDate(4 - ((jan4.getUTCDay() + 6) % 7) + 3);
  const week = 1 + Math.round((thursday - firstThursday) / (7 * DAY_MS));
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Everything the sections need to know about one day. */
export function describeDay(date, now = new Date()) {
  const utc = toUtc(date);
  const weekday = ((utc.getUTCDay() + 6) % 7) + 1; // 1 = Monday
  const monthName = utc.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  return {
    date,
    month: date.slice(0, 7),
    monthName,
    year: utc.getUTCFullYear(),
    weekId: isoWeekId(date),
    weekStart: addDays(date, 1 - weekday),
    weekday,
    weekdayName: WEEKDAYS[weekday - 1],
    longDate: `${utc.getUTCDate()} ${monthName}`,
    mm: String(utc.getUTCMonth() + 1).padStart(2, '0'),
    dd: String(utc.getUTCDate()).padStart(2, '0'),
    generatedAt: now.toISOString(),
  };
}

export function siteToday(timeZone, now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
  return describeDay(date, now);
}
