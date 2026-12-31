# Architecture

## Overview

This site is a minimal landing page — a static, zero-backend web app hosted as
the GitHub Pages root site for `narasimharao-singamaneni.github.io`. It
answers three questions in one screen: who the owner is, what they built
([sentinel-ops](https://github.com/narasimharao-singamaneni/sentinel-ops)),
and where to verify it (the public repository).

The problem it solves: a skimming visitor (hiring manager or engineer, ~10
seconds, often mobile) should get the full story without scrolling and without
learning an unexplained concept first. The page therefore has no interactive
demo surface — static copy, one primary call to action, and quiet footer
links.

The stack is deliberately minimal: **Vite 8 + React 19 + TypeScript**, built
from the official `react-ts` template, linted with oxlint, deployed via GitHub
Actions to Pages. All page content lives as string constants in
`src/content.ts` — there is no data file, no fetch, and no runtime validation,
so there is no failure path: the page either builds or it does not ship. There
is no router, no state library, and no npm dependencies beyond the template.

## Technologies Used

| Technology | Purpose | Notes |
| ---------- | ------- | ----- |
| React 19 (`^19.3.1`) | UI rendering | `createRoot` + `StrictMode`; static render — the only state is the theme preference |
| Vite 8 (`^8.4.5`) | Build + dev server | `@vitejs/plugin-react ^6.3.1`; `base: '/'` for the root Pages site |
| TypeScript (`~7.1.2`) | Type checking | `tsc -b` runs before `vite build`; `verbatimModuleSyntax`, `erasableSyntaxOnly` enabled |
| oxlint (`^1.98.0`) | Linting | `react` + `typescript` + `oxc` plugins; `rules-of-hooks` is an error |
| GitHub Actions | CI/CD | SHA-pinned actions; npm ci → lint → safety scan → build → Pages deploy |
| OpenSpec | Behavioral specs | capability specs in `openspec/specs/`; archived changes in `openspec/changes/archive/` |
| Node 26 | Runtime/CI | `.node-version` file, consumed by `setup-node` via `node-version-file` |

## System Architecture

```mermaid
graph TB
  subgraph Browser
    HTML[index.html<br/>pre-paint theme script] --> MAIN[main.tsx]
    MAIN --> APP[App.tsx<br/>static shell: topbar, hero, footer]
    APP --> CONTENT[content.ts<br/>all page copy + link constants]
    APP --> THEME[hooks/useTheme.ts]
    APP --> TOGGLE[components/ThemeToggle.tsx]
  end
  subgraph Static assets
    CSS[src/index.css<br/>theme tokens + layout]
  end
  APP --> LS[(localStorage<br/>theme)]
  THEME --> LS
```

Key architectural decisions:

- **Static content, no pipeline.** Every rendered string is an exported
  constant in `src/content.ts`; `App.tsx` composes them. A fetch-and-validate
  pipeline for ~150 words of copy would preserve a failure mode (a blank or
  error screen) that the page contract forbids.
- **One primary call to action.** The hero renders exactly one prominent link
  to the sentinel-ops repository; the topbar corner link and footer profile
  links stay visually subordinate.
- **No simulation, no persistence.** No timers, no scoring, no interactive
  affordances beyond the theme toggle; the only localStorage key is the theme
  preference.
- **Platform primitives over libraries.** CSS custom properties instead of a
  styling framework; no schema or validation dependency.

## Project Structure

```text
narasimharao-singamaneni.github.io/
  index.html                  # shell: pre-paint theme script, title, meta description
  vite.config.ts              # base: '/' + react() plugin — nothing else
  package.json                # scripts: dev, build, lint, preview, check (no test)
  .node-version               # 26 (consumed by CI node-version-file)
  tsconfig.json               # solution file → app + node configs
  tsconfig.app.json           # src/: ES2023, bundler resolution, noEmit
  tsconfig.node.json          # vite.config.ts only
  .oxlintrc.json              # lint rules (rules-of-hooks: error)
  README.md                   # public-facing summary (scanner target)
  ARCHITECTURE.md             # this document (scanner target)
  public/
    favicon.svg, icons.svg
  scripts/
    check-public-safe.mjs     # fail-closed pre-publication scanner
  src/
    main.tsx                  # React entry (StrictMode + createRoot)
    App.tsx                   # static shell: topbar, hero, footer
    content.ts                # all page copy + external link constants
    hooks/
      useTheme.ts             # theme resolution + toggle (write-on-toggle); exports ThemeId
    components/
      ThemeToggle.tsx
    index.css                 # theme tokens (CSS custom properties) + layout + hero
  .github/
    workflows/deploy.yml      # CI: npm ci → lint → safety scan → build → deploy
    dependabot.yml            # monthly github-actions version bumps
  openspec/
    config.yaml               # schema: spec-driven
    specs/                    # capability specs (behavioral contract)
    changes/archive/          # completed changes
```

## Modules

### Entry points (`index.html`, `src/main.tsx`)

- **Location:** repo root + `src/main.tsx`
- **Purpose:** bootstrap the app; apply stored theme before first paint.
- **Key files:**
  - `index.html` — `<html data-theme="dark-terminal">` markup fallback plus an
    inline pre-paint script that reads `localStorage['proof-console.theme']`
    and syncs `data-theme` before React mounts, so the first frame never
    flashes the wrong palette. The `<title>` and meta description describe the
    landing page.
  - `main.tsx` — `createRoot` + `StrictMode` mount of `App`.

### App shell (`src/App.tsx`)

- **Location:** `src/App.tsx`
- **Purpose:** render the three static regions — topbar (owner name, theme
  toggle, quiet GitHub-profile corner link), hero (name-level headline, intro
  paragraphs, the single repo call to action), and footer (expectation line +
  GitHub / LinkedIn / Medium text links).
- **State:** none. The only hook is `useTheme`; there is no data lifecycle and
  no error branch because there is no data.

### Content constants (`src/content.ts`)

- **Location:** `src/content.ts`
- **Purpose:** every string the page renders — owner name, hero line, intro
  paragraphs, CTA label/href/sub-line, corner link, footer note, and the
  profile-link list — plus the static default theme. Owner-signed copy; edits
  require sign-off. External hrefs are plain literals (stable, public, and
  covered by the public-safety scanner).

### Theme (`src/hooks/useTheme.ts`, `src/components/ThemeToggle.tsx`)

- **Location:** `src/hooks/useTheme.ts`, `src/components/ThemeToggle.tsx`
- **Purpose:** resolve theme as `localStorage['proof-console.theme']` →
  static default (`DEFAULT_THEME` from content) → `dark-terminal`; write to
  localStorage only on toggle. `ThemeId` is exported from the hook. The toggle
  button renders the current/next theme name.

### Public-safety scanner (`scripts/check-public-safe.mjs`)

- **Location:** `scripts/check-public-safe.mjs`
- **Purpose:** fail-closed pre-publication gate, run in CI before build.
  Scans `src/`, `public/`, `index.html`, `vite.config.ts`, `README.md`, and
  `ARCHITECTURE.md` for local filesystem paths, private IP ranges, private
  keys, credential-shaped tokens, placeholder repo URLs, and references to
  local-only projects via a name blocklist. A missing scan target is itself a
  scanner failure.

## Content Rules

The copy on the page is held to a honesty contract (see the `landing-page`
capability spec):

- No benchmarks, no measured latency or uptime numbers, no user counts, no
  production-traffic claims — every statement must be checkable by reading the
  public repository.
- Copy changes require owner sign-off; the constants file records the
  sign-off status in its header comment.

## localStorage Keys

| Key | Written by | Purpose |
| --- | ---------- | ------- |
| `proof-console.theme` | `useTheme` toggle | theme preference (`dark-terminal` / `light-blueprint`) |

No other keys are written. Legacy keys from previous releases may exist in
returning visitors' browsers; they are ignored and intentionally not cleaned
up (a removal would touch shipped code paths for zero user value).

## External Links

All external links open in a new tab with `rel="noopener noreferrer"`:

| Link | Location | Target |
| ---- | -------- | ------ |
| `Read the source ↗` | hero (primary CTA) | the sentinel-ops repository |
| `GitHub ↗` | topbar corner | the owner's GitHub profile |
| GitHub / LinkedIn / Medium | footer | profile pages |

## CI/CD (`.github/workflows/deploy.yml`)

On push to `main`: npm ci → `npm run lint` (oxlint) → `npm run check`
(public-safety scan) → `npm run build` (`tsc -b` + `vite build`) → deploy to
GitHub Pages. All actions SHA-pinned; Node version from `.node-version`. A
failing lint, safety scan, build, or typecheck blocks the deploy.

## Development Commands

| Command | Effect |
| ------- | ------ |
| `npm run dev` | Vite dev server |
| `npm run build` | `tsc -b` then `vite build` → `dist/` |
| `npm run lint` | oxlint |
| `npm run check` | public-safety scan (exit 1 on any finding) |
| `npm run preview` | serve the built `dist/` locally |