# Narasimharao Singamaneni

A minimal landing page for [sentinel-ops](https://github.com/narasimharao-singamaneni/sentinel-ops)
— a self-hosted AI operations platform. One screen: a short intro, one link to
the source, and quiet profile links. No demos, no tracking, no backend.

- **Hero** — who the owner is and what they build, in plain language.
- **One call to action** — "Read the source ↗" to the public sentinel-ops
  repository (MIT licensed).
- **Footer** — expectation line (static · no backend · no tracking) plus
  GitHub / LinkedIn / Medium links.

All copy is static: content constants in
[`src/content.ts`](src/content.ts), owner-signed. There is no data pipeline
and nothing that can fail closed — the page is one static bundle.

## Stack

Vite 8 · React 19 · TypeScript · oxlint. No backend, no router, no state
library, no data files. Full details in [ARCHITECTURE.md](ARCHITECTURE.md).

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