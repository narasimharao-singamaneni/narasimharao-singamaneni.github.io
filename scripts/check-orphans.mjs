#!/usr/bin/env node

/**
 * check-orphans.mjs — CSS orphan audit (post-landing-cleanup, design D4).
 *
 * Audits three directions between the tsx components under src/ and
 * src/index.css:
 *   1. Every class used in a className attribute has a matching rule in CSS.
 *   2. Every class rule in CSS is used by at least one component.
 *   3. Every --custom-property defined in CSS has at least one var() use.
 *
 * Exits 0 when clean, 1 on any finding. A missing scan target is a failure,
 * not a pass (same fail-closed contract as check-public-safe.mjs).
 *
 * Not wired into CI yet — see design.md D4 for the trigger conditions.
 */

import { readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import process from 'node:process';

const SRC_DIR = 'src';
const CSS_FILE = join(SRC_DIR, 'index.css');
const COMPONENT_EXTENSIONS = new Set(['.tsx', '.jsx', '.ts']);

const findings = [];

async function* walk(dir) {
  const entries = await readdirWithDirs(dir);
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (COMPONENT_EXTENSIONS.has(extname(entry.name))) {
      yield full;
    }
  }
}

async function readdirWithDirs(dir) {
  const { readdir } = await import('node:fs/promises');
  const entries = await readdir(dir, { withFileTypes: true });
  return entries;
}

function extname(name) {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i);
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Collect `className="…"` / `className={'…'}` tokens with line numbers. */
async function scanComponents() {
  const used = new Map(); // class -> first-seen "file:line"
  for await (const file of walk(SRC_DIR)) {
    const text = await readFile(file, 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const attr = /className=(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})/g;
      let m;
      while ((m = attr.exec(line)) !== null) {
        const value = m[1] ?? m[2] ?? m[3] ?? '';
        // Split on whitespace; drop template-expression fragments like ${…}.
        for (const token of value.split(/\s+/)) {
          if (!token || token.includes('${') || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(token)) continue;
          if (!used.has(token)) used.set(token, `${relative('.', file)}:${i + 1}`);
        }
      }
    });
  }
  return used;
}

function scanCss(css) {
  const clean = stripCssComments(css);
  const definedClasses = new Map(); // class -> "index.css:line"
  const definedTokens = new Map(); // --token -> "index.css:line"
  const usedTokens = new Set();

  clean.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) {
      if (!definedClasses.has(m[1])) definedClasses.set(m[1], `${CSS_FILE}:${i + 1}`);
    }
    for (const m of line.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) {
      if (!definedTokens.has(m[1])) definedTokens.set(m[1], `${CSS_FILE}:${i + 1}`);
    }
    for (const m of line.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
      usedTokens.add(m[1]);
    }
  });

  return { definedClasses, definedTokens, usedTokens };
}

async function main() {
  // Fail closed on missing targets.
  for (const target of [SRC_DIR, CSS_FILE]) {
    let s;
    try {
      s = await stat(target);
    } catch {
      s = null;
    }
    const ok = target === SRC_DIR ? s?.isDirectory() : s?.isFile();
    if (!ok) {
      console.error(`check-orphans: missing scan target "${target}" — failing closed, not passing.`);
      process.exit(1);
    }
  }

  const css = await readFile(CSS_FILE, 'utf8');
  const used = await scanComponents();
  const { definedClasses, definedTokens, usedTokens } = scanCss(css);

  // 1. Used class with no CSS rule.
  for (const [cls, at] of used) {
    if (!definedClasses.has(cls)) {
      findings.push(`ORPHAN className "${cls}" used at ${at} but no .${cls} rule in ${CSS_FILE}`);
    }
  }

  // 2. CSS rule with no component using it.
  for (const [cls, at] of definedClasses) {
    if (!used.has(cls)) {
      findings.push(`UNUSED rule .${cls} defined at ${at} but no className uses it`);
    }
  }

  // 3. CSS custom property with no var() use.
  for (const [token, at] of definedTokens) {
    if (!usedTokens.has(token)) {
      findings.push(`UNUSED custom property ${token} defined at ${at} but no var(${token}) use`);
    }
  }

  if (findings.length > 0) {
    console.error(`check-orphans: ${findings.length} finding(s):`);
    for (const f of findings) console.error(`  ${f}`);
    process.exit(1);
  }

  console.log(
    `check-orphans: clean — ${used.size} classes used, ${definedClasses.size} rules, ${definedTokens.size} custom properties, all matched.`,
  );
}

main();