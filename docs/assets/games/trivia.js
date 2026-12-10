// Daily trivia: five questions from today's books, craft, news, and history.
// Progress, scores, and the streak live in this browser.

import { loadCurrent } from '../lib/data.js';
import { daysBetween, formatDate, h, localToday } from '../lib/dom.js';
import { readStore, writeStore } from '../lib/storage.js';

const KEY = 'dp.trivia.v1';
const SECTION_LINKS = { books: '#/books', crafts: '#/crafts', news: '#/news', history: '#/history' };

export const id = 'trivia';
export const name = 'Daily trivia';
export const description = 'Five questions about today’s books, craft, news, and history.';

const load = () => readStore(KEY, { days: {}, streak: { count: 0, last: null }, best: 0 });

/** A streak only counts if the last finished quiz was today or yesterday. */
function liveStreak(state) {
  const { count, last } = state.streak;
  return last && daysBetween(last, localToday()) <= 1 ? count : 0;
}

function finish(state, date, score) {
  const { count, last } = state.streak;
  if (last !== date) {
    state.streak = { count: last && daysBetween(last, date) === 1 ? count + 1 : 1, last: date };
  }
  state.best = Math.max(state.best ?? 0, score);
}

export async function status() {
  const quiz = await loadCurrent('trivia');
  if (!quiz) return 'Not ready yet';
  const state = load();
  const day = state.days[quiz.date];
  const streak = liveStreak(state);
  const streakText = streak > 0 ? ` · ${streak}-day streak` : '';
  if (day?.done) return `Scored ${day.score} of ${quiz.questions.length} today${streakText}`;
  if (day?.answers?.length) return `In progress: ${day.answers.length} of ${quiz.questions.length}${streakText}`;
  return `Not played today${streakText}`;
}

export async function render() {
  const quiz = await loadCurrent('trivia');
  if (!quiz) throw new Error('not-found');
  const total = quiz.questions.length;
  const container = h('div');

  const state = load();
  state.days[quiz.date] ??= { answers: [], done: false, score: 0 };
  const day = state.days[quiz.date];

  function save() {
    writeStore(KEY, state);
  }

  function scoreOf(answers) {
    return answers.filter((choice, i) => choice === quiz.questions[i].answer).length;
  }

  function drawResults() {
    const streak = liveStreak(state);
    container.replaceChildren(
      h('div', {}, h(
        'div',
        { class: 'card' },
        h('p', { class: 'eyebrow' }, `Quiz for ${formatDate(quiz.date)}`),
        h('div', { class: 'score' }, `${day.score} / ${total}`),
        h('p', { class: 'muted' }, streak > 1 ? `${streak} days in a row.` : 'Come back tomorrow for a new quiz and start a streak.'),
        h('p', { class: 'meta' }, `Best score: ${state.best} of ${total}`),
      ),
      h('h2', {}, 'Answers'),
      quiz.questions.map((q, i) => {
        const right = day.answers[i] === q.answer;
        return h(
          'div',
          { class: 'card' },
          h('p', {}, h('strong', {}, q.question)),
          h('p', { class: right ? 'result--right' : 'result--wrong' }, right ? `Right: ${q.choices[q.answer]}` : `You said ${q.choices[day.answers[i]]}. Answer: ${q.choices[q.answer]}`),
          q.explanation ? h('p', { class: 'muted' }, q.explanation) : null,
          SECTION_LINKS[q.section] ? h('a', { class: 'meta link', href: SECTION_LINKS[q.section] }, `From ${q.section}`) : null,
        );
      })),
    );
  }

  function drawQuestion(index) {
    const q = quiz.questions[index];
    const feedback = h('div', { 'aria-live': 'polite' });
    const buttons = q.choices.map((choice, i) =>
      h('button', { class: 'choice', type: 'button', onClick: () => answer(i) }, choice),
    );

    function answer(choice) {
      day.answers[index] = choice;
      buttons.forEach((button, i) => {
        button.disabled = true;
        if (i === q.answer) button.classList.add('choice--right');
        else if (i === choice) button.classList.add('choice--wrong');
      });
      const right = choice === q.answer;
      const last = index === total - 1;
      if (last) {
        day.done = true;
        day.score = scoreOf(day.answers);
        finish(state, quiz.date, day.score);
      }
      save();
      feedback.replaceChildren(
        h('div', {},
          h('p', { class: right ? 'result--right' : 'result--wrong' }, right ? 'Right.' : `Not quite. It was ${q.choices[q.answer]}.`),
          q.explanation ? h('p', { class: 'muted' }, q.explanation) : null,
          h('button', { class: 'button button--solid', type: 'button', onClick: () => (last ? drawResults() : drawQuestion(index + 1)) }, last ? 'See your score' : 'Next question'),
        ),
      );
      feedback.querySelector('button').focus();
    }

    container.replaceChildren(
      h('p', { class: 'eyebrow' }, `Question ${index + 1} of ${total} · ${q.section}`),
      h('div', { class: 'progress', 'aria-hidden': 'true' }, h('span', { style: `width:${(index / total) * 100}%` })),
      h('h2', { style: 'margin-top:0' }, q.question),
      h('div', { class: 'choices' }, buttons),
      feedback,
    );
  }

  if (day.done) drawResults();
  else drawQuestion(Math.min(day.answers.length, total - 1));

  return h(
    'div',
    {},
    h('p', {}, h('a', { class: 'link', href: '#/games' }, 'All games')),
    h('h1', {}, name),
    quiz.date < localToday() ? h('p', { class: 'notice' }, `This is the quiz from ${formatDate(quiz.date)}. Today’s has not arrived yet.`) : null,
    container,
  );
}
