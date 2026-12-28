# Proof Console

A playable engineering portfolio. Instead of a resume, you get two game modes
and a drawer of receipts — proof cards that trace every claim to real work.

- **Incident Triage Arcade** — classify incident events into the correct
  contract response (`drop`, `fail-closed`, `expired`, `manual-review`,
  `reconcile`) before a 10-second wall-clock timer expires. Faster answers
  score higher; streaks track consecutive correct calls.
- **Gatekeeper Config Puzzle** — tune slider knobs until every invariant goes
  green (`BOOT CHECK: PASS`). No submit button — the gate opens the moment the
  last invariant holds.
- **Receipts** — each scenario or solved puzzle unlocks a receipt. The drawer
  shows all five: earned ones link to their evidence, locked ones tell you
  exactly which activity unlocks them.

Everything is content: all scenarios, puzzles, and receipts live in
[`public/data/site-data.json`](public/data/site-data.json), validated at load
time. The app fails closed — if the data is invalid, you see the error instead
of a broken game.

## Stack

Vite 8 · React 19 · TypeScript · oxlint. No backend, no router, no state
library — one static bundle plus one JSON file. Full details in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Local development

```bash
npm install        # install dependencies (Node 26)
npm run dev        # dev server with HMR
npm run build      # type-check + production build to dist/
npm run preview    # serve the production build locally
npm run lint       # oxlint
npm run check      # public-safety scan (fail-closed)
```

## Deployment

Pushing to `main` triggers the GitHub Actions workflow: lint → public-safety
scan → build → deploy to GitHub Pages. The repo's Pages source must be set to
**GitHub Actions** (Settings → Pages) for deploys to land.