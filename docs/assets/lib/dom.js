// Building the page. Everything goes through textContent and setAttribute, so
// text written by the model can never become markup.

const SAFE_URL = /^(https?:|#|data\/)/i;

export function safeUrl(url) {
  return typeof url === 'string' && SAFE_URL.test(url) ? url : '#';
}

/** h('a', { href, class: 'x', onClick }, 'text', childNode) */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'href' || key === 'src') el.setAttribute(key, safeUrl(value));
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

/** A link to another site, opened in a new tab. */
export function outLink(url, text, props = {}) {
  return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', ...props }, text);
}

export function paragraphs(text, props = {}) {
  return String(text ?? '')
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((part) => h('p', props, part));
}

export function header(eyebrow, title, lede) {
  return [h('p', { class: 'eyebrow' }, eyebrow), h('h1', {}, title), lede ? h('p', { class: 'lede' }, lede) : null];
}

/** The reader's own date as YYYY-MM-DD. */
export function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function daysBetween(from, to) {
  const toUtc = (date) => Date.UTC(...date.split('-').map((part, i) => Number(part) - (i === 1 ? 1 : 0)));
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

export function formatDate(date, options = { day: 'numeric', month: 'long' }) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, options);
}

export function formatMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatTime(iso) {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Said when a daily section is showing an earlier day's content. */
export function staleNotice(date, what) {
  if (!date || date >= localToday()) return null;
  return h('p', { class: 'notice' }, `Showing ${what} from ${formatDate(date)}. Today's update has not arrived yet.`);
}

let toastTimer;
export function toast(message, action) {
  const box = document.getElementById('toast');
  box.replaceChildren(h('span', {}, message));
  if (action) {
    box.append(h('button', { type: 'button', onClick: () => { box.hidden = true; action.run(); } }, action.label));
  }
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 5000);
}
