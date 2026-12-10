// Talks to an open model on Groq. Every section asks for JSON and checks what
// comes back itself; this file only handles the request, rate limits, and
// falling back to the next model.

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 70_000;

export const STYLE = `Write like a well-read friend, not an assistant: plain, short sentences.
No hype, no exclamation marks, no emoji. Never use "delve", "dive into", "journey", "unlock", "elevate", "tapestry", or "game-changer".`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('The reply had no JSON in it.');
    return JSON.parse(text.slice(start, end + 1));
  }
}

// Groq says how long to wait either in a header or in the error text.
function waitFor(response, body) {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const match = body.match(/try again in ([\d.]+)(ms|s|m)/i);
  if (!match) return 10_000;
  const value = Number(match[1]);
  return match[2] === 'ms' ? value : match[2] === 'm' ? value * 60_000 : value * 1000;
}

export function createModel({ apiKey, models, mock }) {
  /**
   * Returns { model, data }. `fake` builds a stand-in reply for dry runs, so
   * the whole pipeline can be checked without a key.
   */
  return async function ask(prompt, { fake, label }) {
    if (mock) return { model: 'mock', data: fake() };
    if (!apiKey) throw new Error('GROQ_API_KEY is not set.');

    let lastError;
    for (const model of models) {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        try {
          const response = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
            body: JSON.stringify({
              model,
              messages: [{ role: 'user', content: prompt }],
              response_format: { type: 'json_object' },
              temperature: 0.8,
            }),
            signal: AbortSignal.timeout(120_000),
          });

          if (response.status === 429 || response.status >= 500) {
            const body = await response.text();
            const wait = Math.min(waitFor(response, body), MAX_WAIT_MS);
            console.warn(`${label}: ${model} returned ${response.status}, waiting ${Math.round(wait / 1000)}s.`);
            lastError = new Error(`${model}: HTTP ${response.status}`);
            await sleep(wait);
            continue;
          }
          if (!response.ok) {
            const body = await response.text();
            // Malformed JSON is usually a one-off; ask the same model once more.
            if (body.includes('json_validate_failed') && attempt === 1) {
              console.warn(`${label}: ${model} returned malformed JSON, asking again.`);
              continue;
            }
            throw new Error(`${model}: HTTP ${response.status} ${body.slice(0, 300)}`);
          }

          const body = await response.json();
          return { model, data: parseJson(body.choices[0].message.content) };
        } catch (error) {
          console.warn(`${label}: ${error.message}`);
          lastError = error;
          break; // Anything else will not fix itself: try the next model.
        }
      }
    }
    throw lastError ?? new Error(`${label}: no model answered.`);
  };
}
