# Daily picks

A personal site that fills itself in: **https://etsubwfeleke.github.io/daily-picks/**

| Tab | What it shows | Changes |
| --- | --- | --- |
| Home | One preview card per tab | Live |
| Books | A list of 5 books with cover, genre, page count, and a description; an archive of past months | Monthly |
| Crafts | One craft, with a lesson each day (history, tools, techniques, traditions, a project, tips, trends) | Weekly, a new lesson daily |
| News | A short briefing: world news, interesting and fun stories, AI news | Daily |
| History | 4 to 6 events from this date, who was born today, and a fun fact | Daily |
| Games | Daily trivia from what is on the site that day, with a streak | Daily |
| My TBR | Books you saved, marked to read or read | You |

Your TBR list and game scores are kept in your browser (localStorage), so they stay on that device.

## How it works

1. A GitHub Action (`.github/workflows/daily.yml`) runs `src/build.mjs` three times each morning. GitHub often starts scheduled runs late, so the later runs are backups; each run only fills in what is missing.
2. Each section in `src/sections/` gathers its sources and asks an open model on [Groq](https://console.groq.com) (`openai/gpt-oss-120b`, falling back to `llama-3.3-70b-versatile`) to write it up:
   - **Books:** the model suggests books; each is checked in Open Library, which supplies the cover, page count, and publisher text the description is written from. Books it cannot find are dropped.
   - **News:** headlines come from the RSS feeds in `config.json`. The model only summarizes; headlines and links are the outlets' own.
   - **History:** comes from Wikipedia's "On this day" feed; the model retells those entries.
   - **Crafts:** written by the model on the first run of each week, all seven lessons at once.
   - **Trivia:** written last, from that day's books, craft, news, and history.
3. Results are saved as JSON in `docs/data/` and committed. `docs/data/manifest.json` says which file is current for each section.
4. GitHub Pages serves `docs/`. The page (`docs/index.html` and `docs/assets/`) reads the JSON in the browser. No build step and no packages.

If a section fails, the others still update, the site keeps showing that section's last good content with a note, and GitHub emails you that the run failed.

## Setup

The only key is a free Groq key, stored as a repository secret (never in the code):

```bash
gh secret set GROQ_API_KEY --repo etsubwfeleke/daily-picks
```

No news or history key is needed: RSS feeds and Wikipedia are free and keyless.

## Doing things by hand

From the [Actions tab](https://github.com/etsubwfeleke/daily-picks/actions/workflows/daily.yml), choose **Run workflow** and pick what to redo:

- `daily`: news, history, and trivia
- `books`, `crafts`, `news`, `history`, `trivia`: just that section
- `all`: everything

## Changing things

- **Interests, news feeds, time zone, books per month, models:** `config.json`
- **What each section asks for:** the prompt in that section's file in `src/sections/`
- **How a tab looks:** `docs/assets/views/<tab>.js`, styles in `docs/assets/app.css`
- **Editing content directly:** change the JSON in `docs/data/` and commit. A later run will not overwrite a section that is already current.
- **Adding a game:** write a module in `docs/assets/games/` that exports `id`, `name`, `description`, `status()`, and `render()`, then add it to `docs/assets/games/registry.js`

## Trying it locally

```bash
npm run preview     # real feeds, Wikipedia, and Open Library with stand-in model replies; writes preview/
cd preview && python3 -m http.server 8765    # then open http://127.0.0.1:8765
```

`data/legacy/` holds the old single-page picks from before the redesign.
