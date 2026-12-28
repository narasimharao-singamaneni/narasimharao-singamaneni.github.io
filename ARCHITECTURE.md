# Architecture

## Overview

**Proof Console** is an interactive engineering portfolio game — a static,
zero-backend web app hosted as the GitHub Pages root site for
`narasimharao-singamaneni.github.io`. Players prove "contract discipline"
through two game modes and collect **receipts** (proof cards) that trace each
claim to real engineering work:

- **Incident Triage Arcade** — a timed reflex quiz: classify an incident
  event into the correct contract response (`drop`, `fail-closed`, `expired`,
  `manual-review`, `reconcile`) before a wall-clock timer expires.
- **Gatekeeper Config Puzzle** — slider "knobs" that must satisfy
  data-driven invariants (`BOOT CHECK: PASS/FAIL`) to unlock a receipt; there
  is no submit button — the unlock fires the moment every invariant goes green.
- **Receipts drawer** — a native `<dialog>` slide-over listing earned and
  locked proof cards, with repo links for public work and
  `local-engine / unreleased` badges for local-only projects.

The problem it solves: a portfolio that is *playable evidence* instead of a
resume. Every receipt maps to a scenario in `public/data/site-data.json`, and
every scenario maps to a real repository or a documented local engine. The
audience is hiring managers and engineers; there is no auth, no backend, and
no state worth losing — everything lives in the browser.

The stack is deliberately minimal: **Vite 8 + React 19 + TypeScript 7**, built
from the official `react-ts` template, linted with oxlint, deployed via GitHub
Actions to Pages. The governing constraint is "one static bundle + one JSON
file": all game content is data, so adding a project means editing
`site-data.json`, not UI code. There is no router, no state library, no `eval`,
and no new npm dependencies — the runtime validator is hand-rolled and the
modal is the native `<dialog>` element.

## Technologies Used

| Technology | Purpose | Notes |
| ---------- | ------- | ----- |
| React 19 (`^19.3.1`) | UI rendering | `createRoot` + `StrictMode`; no state library — `useState` shell + per-component game state |
| Vite 8 (`^8.4.5`) | Build + dev server | `@vitejs/plugin-react ^6.3.1`; `base: '/'` for the root Pages site |
| TypeScript (`~7.1.2`) | Type checking | `tsc -b` runs before `vite build`; `verbatimModuleSyntax`, `erasableSyntaxOnly` enabled |
| oxlint (`^1.98.0`) | Linting | `react` + `typescript` + `oxc` plugins; `rules-of-hooks` is an error |
| Native `<dialog>` | Modal drawer | `showModal()` gives focus trap, inert background, Escape `cancel` for free — baseline since 2022, no polyfill |
| GitHub Actions | CI/CD | SHA-pinned actions; npm ci → lint → safety scan → build → Pages deploy |
| OpenSpec | Behavioral specs | 5 capability specs in `openspec/specs/`; archived changes in `openspec/changes/archive/` |
| Node 26 | Runtime/CI | `.node-version` file, consumed by `setup-node` via `node-version-file` |

## System Architecture

```mermaid
graph TB
  subgraph Browser
    HTML[index.html<br/>pre-paint theme script] --> MAIN[main.tsx]
    MAIN --> APP[App.tsx<br/>shell: tabs, theme, unlocks, drawer]
    APP --> DATA[data.ts<br/>loadSiteData]
    DATA --> VALIDATE[lib/validate.ts<br/>runtime validator]
    APP --> THEME[hooks/useTheme.ts]
    APP --> TRIAGE[components/TriageArcade.tsx]
    APP --> GATE[components/GatekeeperPuzzle.tsx<br/>GatekeeperBoard]
    GATE --> INV[lib/invariants.ts<br/>pure evaluator]
    APP --> DRAWER[components/ReceiptsDrawer.tsx<br/>native dialog]
    APP --> TOGGLE[components/ThemeToggle.tsx]
  end
  subgraph Static assets
    JSON[(public/data/site-data.json)]
    CSS[src/index.css<br/>theme tokens]
  end
  DATA -->|fetch| JSON
  VALIDATE --> TYPES[types.ts<br/>SiteData contract]
  INV --> TYPES
  APP --> LS[(localStorage<br/>theme, receipts)]
  THEME --> LS
```

Key architectural decisions:

- **Fail-closed data pipeline.** `data.ts` fetches `site-data.json`, parses,
  and validates before *anything* renders. Any failure produces a
  "Console failed closed" error screen instead of a broken game.
- **Pure interpretation, no eval.** Gatekeeper puzzles ship as JSON (knobs +
  invariants) interpreted by `lib/invariants.ts`, a pure module with no React
  and no code execution.
- **Data-driven content.** Five triage scenarios, two puzzles, and five
  receipts all live in the JSON contract; components receive data via props
  and hold only transient game state.
- **Platform primitives over libraries.** Native `<dialog>` instead of a
  focus-trap library; hand-rolled validator instead of a schema dependency;
  CSS custom properties instead of a styling framework.

## Project Structure

```text
narasimharao-singamaneni.github.io/
  index.html                  # shell: pre-paint theme script, data-theme fallback
  vite.config.ts              # base: '/' + react() plugin — nothing else
  package.json                # scripts: dev, build, lint, preview, check (no test)
  .node-version               # 26 (consumed by CI node-version-file)
  tsconfig.json               # solution file → app + node configs
  tsconfig.app.json           # src/: ES2023, bundler resolution, noEmit
  tsconfig.node.json          # vite.config.ts only
  .oxlintrc.json              # lint rules (rules-of-hooks: error)
  ARCHITECTURE.md             # this document (README is template boilerplate)
  public/
    data/site-data.json       # THE data contract — all game content
    favicon.svg, icons.svg
  scripts/
    check-public-safe.mjs     # fail-closed pre-publication scanner
  src/
    main.tsx                  # React entry (StrictMode + createRoot)
    App.tsx                   # shell: tabs, theme, unlock state, drawer
    types.ts                  # TS mirror of the site-data.json contract
    data.ts                   # fetch + validation entry point (loadSiteData)
    lib/
      validate.ts             # runtime validator (all violations, JSON paths)
      invariants.ts           # pure invariant evaluator
    hooks/
      useTheme.ts             # theme resolution + toggle (write-on-toggle)
    components/
      TriageArcade.tsx        # timed reflex queue + scoring/streak
      GatekeeperPuzzle.tsx    # knob sliders + live invariant pass/fail
      ReceiptsDrawer.tsx      # native <dialog> drawer: proof cards
      ThemeToggle.tsx
    index.css                 # theme tokens (CSS custom properties) + layout
  .github/
    workflows/deploy.yml      # CI: npm ci → lint → safety scan → build → deploy
    dependabot.yml            # monthly github-actions version bumps
  openspec/
    config.yaml               # schema: spec-driven
    specs/                    # 5 capability specs (behavioral contract)
    changes/archive/          # completed changes (fix-review-findings)
```

## Modules

### Entry points (`index.html`, `src/main.tsx`)

- **Location:** repo root + `src/main.tsx`
- **Purpose:** bootstrap the app; apply stored theme before first paint.
- **Key files:**
  - `index.html` — `<html data-theme="dark-terminal">` markup fallback plus an
    inline pre-paint script that reads `localStorage['proof-console.theme']`
    and applies it to `document.documentElement.dataset.theme` (try/catch
    wrapped; only accepts the two known theme ids) — no flash for returning users.
  - `src/main.tsx` — `createRoot(...).render(<StrictMode><App /></StrictMode>)`; imports `index.css`.
- **Dependencies:** none (leaf).

### App shell (`src/App.tsx`)

- **Location:** `src/App.tsx`
- **Purpose:** single `useState`-driven shell — tabs, theme, unlock state,
  drawer, and the fail-closed error screen.
- **Public API (default export):**
  - `App(): JSX.Element` — render priority: `loadError` → error card;
    `!data` → "loading console…"; else full shell.
- **Internal:**
  - `UNLOCK_STORAGE_KEY = 'proof-console.receipts'`
  - `readUnlocked(): string[]` — parses localStorage, filters to strings,
    `[]` on any error (fail-safe).
  - `unlockReceipt(receiptId: string): void` — idempotent `Set` add +
    best-effort `localStorage.setItem` (try/catch; unlocks still work in-session if storage fails).
  - `isReceiptUnlocked(receiptId: string): boolean`
  - `tab: TabId = 'triage' | 'gatekeeper'` state; theme via
    `useTheme(data?.meta.themeDefault ?? null)`.
- **Dependencies:** `data.ts`, `useTheme`, all four components, `types.ts`.

### Data loading (`src/data.ts`)

- **Location:** `src/data.ts`
- **Purpose:** the single fetch + validation entry point. Fail-closed.
- **Public API:**
  - `loadSiteData(): Promise<SiteData>` — fetches
    ``${import.meta.env.BASE_URL}data/site-data.json``; throws on non-OK
    status (`Failed to load site data: ${status}`), on parse failure
    (`site-data.json failed to parse: content is not valid JSON`), and on
    validation failure (`site-data.json invalid: ${violations.join('; ')}`).
- **Dependencies:** `lib/validate.ts`, `types.ts`.

### Validator (`src/lib/validate.ts`)

- **Location:** `src/lib/validate.ts` (335 lines)
- **Purpose:** runtime schema enforcement for `site-data.json`. Collects
  **all** violations in one pass (not fail-fast).
- **Public API:**
  - `type ValidationResult = { ok: true; data: SiteData } | { ok: false; violations: string[] }`
  - `validateSiteData(raw: unknown): ValidationResult`
- **Checks:** object shapes and required strings; `themeDefault ∈ THEME_IDS`;
  `triageTimerSeconds` finite and `> 0`; unique ids everywhere (repos,
  receipts, scenarios, puzzles, knobs, invariants, option ids);
  `visibility ∈ public|local`; `repoUrl`/`visualPath`-style nullable strings;
  `correctAction ∈ scenario options`; `receiptId` → receipts resolution;
  puzzle `project` → repos resolution; knob `min < max`, `step > 0`,
  `default ∈ [min, max]`; invariant checks non-empty, `knob` declared in
  *that* puzzle, `op ∈ {<, <=, >, >=, ==}`, `value` finite number or a
  declared knob id.
- **Error format:** `"<dotted JSON path>: expected <X>, got <describe(value)>"`,
  e.g. `receipts[2].project: "foo" does not resolve to a meta.repos id`.
- **Dependencies:** `types.ts` only.

### Invariant evaluator (`src/lib/invariants.ts`)

- **Location:** `src/lib/invariants.ts`
- **Purpose:** pure evaluation of gatekeeper invariants — no React, no eval.
- **Public API:**
  - `interface InvariantResult { invariant: Invariant; passed: boolean }`
  - `evaluateInvariants(invariants: Invariant[], values: KnobValues): InvariantResult[]`
  - `allInvariantsPass(results: InvariantResult[]): boolean` — requires
    `results.length > 0` and every result passed, so an empty invariant list
    can never solve a puzzle (fail-closed).
- **Details:** a check's `value` is either a number (constant) or a string
  (reference to another knob's id); unresolved references make the check fail.
- **Dependencies:** `types.ts` only.

### Theme hook (`src/hooks/useTheme.ts`)

- **Location:** `src/hooks/useTheme.ts`
- **Purpose:** theme resolution + toggle; the only module that writes
  `proof-console.theme`.
- **Public API:**
  - `useTheme(dataDefault: ThemeId | null): { theme: ThemeId; toggleTheme: () => void }`
- **Behavior:** state holds *only the user's explicit choice*; resolution order
  is `stored preference → dataDefault → 'dark-terminal'` fallback, so the
  async data default flows in once and wins only when nothing is stored. An
  effect syncs `document.documentElement.dataset.theme`. `toggleTheme` flips
  and writes localStorage in try/catch — **written only on explicit toggle**,
  never as a load side effect.
- **Dependencies:** `types.ts`.

### Triage Arcade (`src/components/TriageArcade.tsx`)

- **Location:** `src/components/TriageArcade.tsx`
- **Purpose:** the timed reflex quiz — queue order, scoring, streak, timer,
  and three-state receipt feedback.
- **Public API:**
  - `TriageArcade(props: { scenarios: TriageScenario[]; receipts: Receipt[]; timerSeconds: number; isReceiptUnlocked: (receiptId: string) => boolean; onUnlock: (receiptId: string) => void }): JSX.Element | null`
- **Game rules:**
  - `shuffle()` — Fisher–Yates over scenario ids at mount.
  - Phases: `question → feedback → round-complete`.
  - **Timer:** deadline-based (`endsAtRef = Date.now() + timerSeconds * 1000`),
    250 ms interval computing `Math.max(0, Math.ceil((endsAt - now) / 1000))`;
    all transitions happen in the interval body, never inside a state updater
    (StrictMode-safe; tab throttling cannot stretch the window).
  - **Scoring:** correct → `score += 10 + remaining seconds`, `streak++`,
    `bestStreak = max(...)`, `correctCount++`, `onUnlock(receiptId)`.
    Wrong/timeout → streak resets to 0, no points.
  - **Three-state feedback:** `wasUnlocked` is snapshotted *before*
    `onUnlock` flips it, producing exactly one of `new` ("Receipt unlocked:
    {claim}"), `earned` ("Receipt already earned"), or `locked` ("Window
    missed" + unlock hint). Timeout never yields `new`.
  - Timer bar at `timeLeft <= 3` gains `timer-fill-low` / `countdown-low` styling.
  - `restart()` reshuffles and resets score/streak/correctCount (bestStreak
    persists across restarts — see Technical Debt).
- **Dependencies:** `types.ts`.

### Gatekeeper puzzle (`src/components/GatekeeperPuzzle.tsx`)

- **Location:** `src/components/GatekeeperPuzzle.tsx`
- **Purpose:** knob sliders with live invariant evaluation; auto-unlock.
- **Public API:**
  - `GatekeeperBoard(props: { puzzle: GatekeeperPuzzle; isReceiptUnlocked: (receiptId: string) => boolean; onUnlock: (receiptId: string) => void }): JSX.Element`
    (note: the export is `GatekeeperBoard`, the file is `GatekeeperPuzzle.tsx`).
- **Behavior:** `initialValues(puzzle)` seeds knob defaults;
  `evaluateInvariants` runs in a `useMemo`; an effect calls `onUnlock(puzzle.receiptId)`
  the moment `allInvariantsPass` — no submit button. Renders a boot banner
  (`BOOT CHECK: PASS — system starts` / `FAIL CLOSED — system refuses to
  start`), labeled range sliders with `<output>` values + units, per-invariant
  PASS/FAIL list showing failing checks as `knob op value` code, explanation,
  and a Reset knobs button.
- **Dependencies:** `lib/invariants.ts`, `types.ts`.

### Receipts drawer (`src/components/ReceiptsDrawer.tsx`)

- **Location:** `src/components/ReceiptsDrawer.tsx`
- **Purpose:** native `<dialog>` slide-over listing all receipts, locked and
  earned, with unlock hints.
- **Public API:**
  - `ReceiptsDrawer(props: { open: boolean; onClose: () => void; receipts: Receipt[]; scenarios: TriageScenario[]; puzzles: GatekeeperPuzzle[]; repos: RepoRef[]; isReceiptUnlocked: (receiptId: string) => boolean }): JSX.Element`
- **Behavior:** always-mounted `<dialog>`; a guarded effect calls
  `showModal()` when `open` and `close()` when not (idempotent under
  StrictMode). Escape arrives as the native `cancel` event → `preventDefault()`
  + `onClose()` (React state stays the source of truth). Backdrop clicks
  detected via `e.target === dialogRef.current`. Platform provides focus
  management, focus trap, and focus restoration for free. Locked receipts show
  hints built from scenarios (`Triage: "eventTitle"`) and puzzles
  (`Puzzle: "title"`). Public repos link `{name} on GitHub ↗`
  (`target="_blank" rel="noreferrer"`); `visibility: 'local'` repos render a
  `local-engine / unreleased` badge and no hyperlink.
- **Dependencies:** `types.ts`.

### Theme toggle (`src/components/ThemeToggle.tsx`)

- **Location:** `src/components/ThemeToggle.tsx`
- **Public API:**
  - `ThemeToggle(props: { theme: ThemeId; onToggle: () => void }): JSX.Element` — button labeled
    `◐ light-blueprint` / `◑ dark-terminal` with aria-label and title.

## Data Models

All domain types live in `src/types.ts`, hand-mirrored to
`public/data/site-data.json` (kept in sync manually — the contract is small
and stable; this replaces a schema library or codegen step).

### Core types

- **Defined in:** `src/types.ts`
- **Types:**
  - `ThemeId = 'dark-terminal' | 'light-blueprint'`
  - `RepoRef` — `id: string; name: string; visibility: 'public' | 'local'; repoUrl: string | null; description?: string`
  - `SiteMeta` — `appTitle: string; tagline?: string; themeDefault: ThemeId; triageTimerSeconds: number; repos: RepoRef[]`
  - `ActionOption` — `id: string; label: string`
  - `InvariantOp = '<' | '<=' | '>' | '>=' | '=='`
  - `KnobCheck` — `knob: string; op: InvariantOp; value: number | string` (string = reference to another knob's id)
  - `KnobValues = Record<string, number>`
  - `ValidationResult` (in `lib/validate.ts`) — discriminated union `{ ok: true; data } | { ok: false; violations }`
  - `InvariantResult` (in `lib/invariants.ts`) — `{ invariant; passed }`

### SiteData (top-level contract)

- **Defined in:** `src/types.ts` + `public/data/site-data.json`
- **Fields:**
  - `meta: SiteMeta` — app title, tagline, theme default, timer length, repo registry
  - `triageScenarios: TriageScenario[]` — `id, project, eventTitle, payloadPreview, correctAction, options: ActionOption[], explanation, receiptId`
  - `gatekeeperPuzzles: GatekeeperPuzzle[]` — `id, project, title, knobs: PuzzleKnob[], invariants: Invariant[], explanation, receiptId`
  - `receipts: Receipt[]` — `id, project, claim, outcome, sourceLabel, repoUrl: string | null, visualPath?: string`
- **Relationships:** everything hangs off `meta.repos` — receipts, scenarios,
  and puzzles each carry a `project` that must resolve to a repo id (enforced
  by the validator); scenarios and puzzles each carry a `receiptId` that must
  resolve to a receipt id; each receipt names the activity that unlocks it
  (derived in the drawer from scenarios/puzzles, not stored).

### Current content (as of this writing)

| Collection | Count | Content |
| ---------- | ----- | ------- |
| `meta.repos` | 2 | `sentinel-ops` (public), `content-engine` (`visibility: 'local'`, `repoUrl: null`) |
| `triageScenarios` | 5 | 404-flood → `drop`; pg_sleep → `fail-closed`; stale-pin → `manual-review`; expired-approval → `expired`; duplicate-ingest → `reconcile`. All share an identical 5-option list |
| `gatekeeperPuzzles` | 2 | `gatekeeper-boot` (confidence threshold, tool/HTTP timeouts; 3 invariants incl. a cross-knob check) and `gatekeeper-ingest` (dedup window, queue max age, retention days; 3 invariants) |
| `receipts` | 5 | 4× `sentinel-ops`, 1× `content-engine` (local, with `visualPath`) |

There is **no database, no ORM, no migrations** — the JSON file above *is* the
schema, enforced at runtime by `lib/validate.ts`.

## Interfaces

### Static asset serving

No backend and no API routes. Vite copies `public/` verbatim into `dist/`;
the only runtime request is:

- **Data fetch:** `GET {BASE_URL}data/site-data.json` — issued by `loadSiteData()`
  (`src/data.ts`); response is the `SiteData` JSON contract; validated before
  use. No auth (public content by design).
- **Bundle:** `GET /` serves `dist/index.html`; hashed JS/CSS assets; `favicon.svg`.

### Library API (internal modules)

Public function signatures per module are listed under [Modules](#modules).
In short: `loadSiteData(): Promise<SiteData>`,
`validateSiteData(raw: unknown): ValidationResult`,
`evaluateInvariants(invariants, values): InvariantResult[]`,
`allInvariantsPass(results): boolean`, and
`useTheme(dataDefault: ThemeId | null)`.

### Browser storage interfaces

| Key | Written by | Read by | Value |
| --- | ---------- | ------- | ----- |
| `proof-console.theme` | `useTheme.toggleTheme` only (explicit toggle) | pre-paint script in `index.html`; `useTheme` init | `"dark-terminal"` \| `"light-blueprint"`; absent = no user preference |
| `proof-console.receipts` | `App.unlockReceipt` | `App.readUnlocked` | JSON array of receipt id strings; one-way unlock persistence |

Both writes are best-effort (`try/catch`); failure degrades to in-session-only state.

### CLI commands (npm scripts)

| Command | Defined in | Purpose |
| ------- | ---------- | ------- |
| `npm run dev` | `package.json` | Vite dev server |
| `npm run build` | `package.json` | `tsc -b && vite build` → `dist/` |
| `npm run lint` | `package.json` | `oxlint` |
| `npm run preview` | `package.json` | `vite preview` (serves `dist/`) |
| `npm run check` | `package.json` | `node scripts/check-public-safe.mjs` |

There is **no `test` script** — see [Testing](#testing).

### Environment variables

None. The only env-style input is Vite's built-in `import.meta.env.BASE_URL`
(always `'/'` per `vite.config.ts`), used to prefix the data fetch. No `.env`
files; no CI secrets beyond GitHub's built-in Pages/OIDC tokens.

## Data Flow

### App boot and fail-closed pipeline

```mermaid
sequenceDiagram
  participant I as index.html
  participant R as React (App)
  participant F as site-data.json
  participant LS as localStorage
  I->>I: pre-paint script applies proof-console.theme (no flash)
  R->>R: render "loading console…"; useTheme(null) → dark-terminal
  R->>F: GET data/site-data.json (BASE_URL-prefixed)
  F-->>R: JSON → validateSiteData(raw)
  alt fetch/parse error or violations
    R->>R: render "Console failed closed" + joined violations
  else valid
    R->>R: setData → re-render; meta.themeDefault wins only if no stored pref
  end
```

1. The pre-paint script applies the stored theme before first paint.
2. `App` mounts, renders the loading state, and calls `useTheme(null)`.
3. `loadSiteData()` fetches and validates the JSON; the data default theme
   flows into the hook once via `useTheme(data?.meta.themeDefault ?? null)`.
4. On any failure the error screen replaces the game — nothing renders against
   unvalidated data.

### Triage round

```mermaid
stateDiagram-v2
  [*] --> question: shuffle scenarios
  question --> feedback: answer clicked
  question --> feedback: timer expires (streak=0)
  feedback --> question: next() (index++)
  feedback --> round_complete: last question
  round_complete --> question: restart() reshuffles
```

Per question: `endsAtRef` is set on entering the `question` phase; a 250 ms
interval updates `timeLeft` from the wall clock. A correct answer scores
`10 + remaining seconds`, increments streak/bestStreak/correctCount, and
calls `onUnlock(receiptId)`; the pre-answer `wasUnlocked` snapshot decides the
feedback copy (`new` / `earned` / `locked`).

### Puzzle solving

Slider `onChange` → `setValues` → `useMemo` re-runs
`evaluateInvariants(knobs, values)` → `allInvariantsPass` flips → effect fires
`onUnlock(puzzle.receiptId)` → `App` persists the id to
`localStorage['proof-console.receipts']` → drawer badge count updates.

### Unlock persistence

`App.unlockReceipt` is idempotent (Set semantics), so repeated correct answers
on an already-earned receipt never duplicate storage entries and the drawer
shows "Receipt already earned" rather than re-unlocking.

## Testing

- **Framework:** none — no test runner in dependencies, no `test` script, no
  test files (`*.{test,spec}.*` returns nothing).
- **Test locations:** n/a.
- **Run command:** n/a; verification today is `tsc -b` (types),
  `npm run lint` (oxlint), `npm run check` (public-safety scan), `npm run build`,
  and manual play via `npm run dev` / `npm run preview`.
- **Behavioral contract:** the five OpenSpec capability specs
  (`openspec/specs/{triage-gameplay,site-data-validation,receipts-drawer,theme-system,public-safety-guardrails}/spec.md`)
  carry GIVEN/WHEN/THEN scenarios and serve as the de facto acceptance criteria.
- **Coverage gaps:** `lib/validate.ts`, `lib/invariants.ts`, and `data.ts` are
  pure and trivially unit-testable but untested; timer/scoring rules are
  verified manually and via throwaway Playwright scripts kept outside the repo.

## Dependencies

Runtime surface is React + ReactDOM only; everything else is build tooling.

| Package | Version | Purpose |
| ------- | ------- | ------- |
| `react` / `react-dom` | `^19.3.1` | UI rendering |
| `vite` | `^8.4.5` | build tool + dev server |
| `@vitejs/plugin-react` | `^6.3.1` | React Fast Refresh / JSX transform |
| `typescript` | `~7.1.2` | type checking (`tsc -b` in build) |
| `oxlint` | `^1.98.0` | linter |
| `@types/node` | `^26.6.12` | node types for `vite.config.ts` |
| `@types/react` / `@types/react-dom` | `^19.3.4` / `^19.3.0` | React types |

## Build and Deployment

- **Build:** `npm run build` (`tsc -b && vite build` → `dist/`)
- **Run locally:** `npm run dev`
- **Lint / scan:** `npm run lint`, `npm run check`
- **Preview:** `npm run preview`
- **Test:** none (see [Testing](#testing))
- **Deploy:** `.github/workflows/deploy.yml`, triggered on push to `main` +
  `workflow_dispatch`. Pipeline (each gate blocks the next):
  1. `actions/checkout` (SHA-pinned, `persist-credentials: false`)
  2. `actions/setup-node` (`node-version-file: '.node-version'`, npm cache)
  3. `npm ci` → `npm run lint` → `node scripts/check-public-safe.mjs` → `npm run build`
  4. `actions/upload-pages-artifact` (`dist`) → `actions/deploy-pages`

  Permissions: `contents: read` for build, `pages: write` + `id-token: write`
  for deploy. Concurrency group `pages`, no cancel-in-progress. All action SHAs
  are pinned; Dependabot (monthly, `github-actions` ecosystem) bumps them. The
  repo's Pages source must be set to **GitHub Actions** once (manual).

### Public-safety scanner (`scripts/check-public-safe.mjs`)

Fail-closed pre-publication scan of `src`, `public`, `index.html`, and
`vite.config.ts` — a missing target fails the scan (exit 1). Eight regex rules:
`local-user-path` (`/Users/`, `/home/`, `C:\Users\`), `rfc1918-ip`,
`link-local-ip` (169.254.x.x), `private-key` (PEM headers), `bearer-token`,
`openai-style-key` (`sk-…`), `aws-access-key` (`AKIA…`), and
`placeholder-repo-url` (`example.com`, `github.com/your-org`…). Findings print
as `[rule] file:line` + excerpt; exit 1 on any finding.

## Conventions

- **Fail-closed everywhere:** invalid data → error screen; missing scan target
  → scanner failure; empty invariant set → never solved; unparseable
  localStorage → empty defaults. Persistence is always best-effort in
  `try/catch` so a storage failure never breaks a session.
- **Pure updaters, deadline timers:** state transitions never happen inside
  `setState` updater functions (StrictMode-safe); timers are wall-clock
  deadlines, not tick counters.
- **Data-driven content, no eval:** puzzles are pure JSON interpreted by a
  pure evaluator; adding content never touches UI code.
- **Accessibility:** `aria-pressed` tabs, `role="status"` feedback, native
  `<dialog>` modal semantics, labeled knobs, aria-labels on toggle/close.
- **Theming:** all colors via CSS custom properties in `src/index.css`
  (`--canvas`, `--surface`, `--accent`, `--good`, `--bad`, …); monospace for
  machine-shaped content (payloads, knobs, HUD), sans for prose.
- **Specs:** behavioral changes go through OpenSpec
  (`openspec/specs/` + `openspec/changes/`); ARCHITECTURE.md is the narrative
  source of truth (README is untouched Vite template boilerplate).

## Technical Debt and Concerns

1. **No commits yet.** The entire project is uncommitted working tree on
   `main`; the deploy workflow has never run.
2. **No automated tests.** The pure modules (`validate.ts`, `invariants.ts`,
   `data.ts`) are prime unit-test candidates; nothing tests the
   timer/scoring rules the OpenSpec specs mandate.
3. **`bestStreak` spec divergence.** `TriageArcade.restart()` resets
   score/streak/correctCount but not `bestStreak`, while
   `openspec/specs/triage-gameplay/spec.md` says best streak resets "only when
   a new round starts" — code and spec disagree (arguably the more fun
   behavior, but inconsistent).
4. **Duplicated `options[]`.** The identical 5-option action list is repeated
   in all 5 scenarios; the deferred normalization is a `meta.actionCatalog`
   with option-id references.
5. **`Receipt.repoUrl` is validated but never rendered.** The drawer links the
   repo resolved via `receipt.project → meta.repos[]` instead — two sources of
   truth for the same fact.
6. **README is still the Vite template.** Project identity lives only in
   ARCHITECTURE.md and the OpenSpec specs.
7. **Tab switching unmounts game state** — an in-progress round is lost on tab
   switch. Documented as intentional ("a round is disposable"), but a known UX
   trade-off.
8. **Spec coverage gap:** there is no OpenSpec spec for gatekeeper puzzle
   gameplay itself (triage, drawer, validation, theme, and guardrails are
   specced; puzzle behavior is only implied by `invariants.ts`).
9. **`GatekeeperBoard` name mismatch** — exported from `GatekeeperPuzzle.tsx`;
   mildly confusing but harmless.