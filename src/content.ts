/**
 * Landing content — every string the page renders, in one place (design D1).
 *
 * The copy is static: no fetch, no validator, no runtime data. The intro
 * paragraphs are FINAL — owner-supplied text, signed off 2026-12-31 (task
 * 4.1). They satisfy the no-unverifiable-claims rule: no benchmarks, no
 * measured latency/uptime numbers, no user counts, no production-traffic
 * implications. Do not edit without owner sign-off.
 */

export const OWNER_NAME = 'Narasimharao Singamaneni';

export const HERO_PREFIX = 'I build';
export const HERO_PROJECT = 'sentinel-ops';

export const INTRO_PARAGRAPHS: string[] = [
  'Sentinel-ops is a self-hosted AI operations platform: it ingests incident signals, enforces deterministic contracts on every machine-generated action, and gates anything uncertain behind a human approval step.',
  'It exists because of one question I keep coming back to: how do you let automation act on infrastructure without letting it guess? The answer is contracts at the boundary, idempotency in the ledger, and a confidence floor that stops execution before damage happens.',
];

export const CTA_LABEL = 'Read the source ↗';
export const CTA_HREF = 'https://github.com/narasimharao-singamaneni/sentinel-ops';

export const CORNER_LABEL = 'GitHub ↗';
export const CORNER_HREF = 'https://github.com/narasimharao-singamaneni';

export const FOOTER_NOTE = 'static · no backend · no tracking';

export const PROFILE_LINKS: { label: string; href: string }[] = [
  { label: 'GitHub', href: 'https://github.com/narasimharao-singamaneni' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/narasimharao-singamaneni/' },
  { label: 'Medium', href: 'https://medium.com/@narasimha572' },
];

/** Static default theme (design D4) — stored preference still wins. */
export const DEFAULT_THEME = 'dark-terminal' as const;