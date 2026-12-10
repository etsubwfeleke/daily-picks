// Crafts: this week's craft, with today's lesson up front and a day picker.
// Later days stay locked until they arrive.

import { loadCurrent } from '../lib/data.js';
import { daysBetween, formatDate, h, header, localToday, paragraphs } from '../lib/dom.js';

export const title = 'Crafts';

/** Which lesson is today's, and how many are unlocked, for this week's file. */
export function weekProgress(craft) {
  const offset = daysBetween(craft.weekStart, localToday());
  const stale = offset > 6; // The new week's craft has not been written yet.
  const todayIndex = Math.min(Math.max(offset, 0), 6);
  return { todayIndex, unlocked: stale ? 7 : todayIndex + 1, stale };
}

export async function render() {
  const craft = await loadCurrent('crafts');
  if (!craft) throw new Error('not-found');
  const { todayIndex, unlocked, stale } = weekProgress(craft);

  const lessonBox = h('section', { class: 'card lesson', 'aria-live': 'polite' });
  const buttons = craft.lessons.map((lesson, i) => {
    const date = formatDate(addDaysLocal(craft.weekStart, i), { day: 'numeric' });
    return h(
      'button',
      {
        class: 'day',
        type: 'button',
        disabled: i >= unlocked,
        'aria-label': i >= unlocked ? `${lesson.day}, unlocks that day` : `${lesson.day}: ${lesson.topic}`,
        onClick: () => show(i),
      },
      lesson.day.slice(0, 3),
      h('small', {}, date),
    );
  });

  function show(i) {
    const lesson = craft.lessons[i];
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(i === j)));
    lessonBox.replaceChildren(
      h('p', { class: 'eyebrow' }, `${i === todayIndex && !stale ? 'Today' : lesson.day} · ${lesson.topic}`),
      h('h2', { style: 'margin-top:0' }, lesson.title),
      ...paragraphs(lesson.body),
    );
  }
  show(todayIndex);

  return h(
    'div',
    {},
    header(`Craft of the week · from ${formatDate(craft.weekStart)}`, craft.name, craft.intro),
    stale ? h('p', { class: 'notice' }, 'Next week’s craft has not arrived yet, so here is last week’s in full.') : null,
    h('div', { class: 'days', role: 'group', 'aria-label': 'Lessons by day' }, buttons),
    lessonBox,
    h('h2', {}, `About ${craft.name}`),
    h('p', { class: 'muted' }, craft.overview),
    craft.supplies.length > 0 ? [h('h2', {}, 'What you need'), h('ul', { class: 'supplies' }, craft.supplies.map((item) => h('li', {}, item)))] : null,
  );
}

function addDaysLocal(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const shifted = new Date(y, m - 1, d + n);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-${String(shifted.getDate()).padStart(2, '0')}`;
}
