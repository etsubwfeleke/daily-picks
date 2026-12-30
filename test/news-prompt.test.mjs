import assert from 'node:assert/strict';
import test from 'node:test';

import { prompt } from '../src/sections/news.mjs';

test('news prompt limits the requested response size', () => {
  const text = prompt({
    day: { weekdayName: 'Monday', longDate: 'December 21, 2026' },
    headlines: [],
  });

  assert.match(text, /"world": exactly 5/);
  assert.match(text, /"fun": exactly 3/);
  assert.match(text, /"ai": exactly 3/);
  assert.match(text, /one concise sentence/);
  assert.match(text, /Keep each summary concise and to one sentence/);
});
