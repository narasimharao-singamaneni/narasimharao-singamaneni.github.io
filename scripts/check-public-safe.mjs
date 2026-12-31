#!/usr/bin/env node
/**
 * check-public-safe.mjs — fail-closed pre-publication scanner.
 *
 * Scans src/, public/, index.html, vite.config.ts, README.md, and
 * ARCHITECTURE.md for anything that must never ship on a public GitHub
 * Pages site: local filesystem paths, private IP ranges, private keys,
 * credential-shaped tokens, dead/placeholder repository URLs, and
 * references to unreleased local projects. A missing target is a
 * scanner failure.
 *
 * Exits 0 when clean, 1 on any finding. Used by CI and available locally
 * via `npm run check`.
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import process from 'node:process';

// Directories are walked; files are scanned directly.
const SCAN_TARGETS = ['src', 'public', 'index.html', 'vite.config.ts', 'README.md', 'ARCHITECTURE.md'];
const ROOT = new URL('..', import.meta.url).pathname;

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.json', '.css', '.scss', '.html', '.htm', '.svg',
  '.md', '.txt', '.xml', '.yml', '.yaml', '.env',
]);

const MAX_FILE_BYTES = 2_000_000; // skip anything absurdly large (binary-ish)

const RULES = [
  {
    id: 'local-user-path',
    description: 'Local filesystem path (/Users/, /home/, C:\\Users\\)',
    pattern: /(\/Users\/|\/home\/[a-zA-Z0-9_.-]+\/|[A-Za-z]:\\+Users\\+)/,
  },
  {
    id: 'rfc1918-ip',
    description: 'RFC1918 private IP address',
    pattern: /\b(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/,
  },
  {
    id: 'link-local-ip',
    description: 'Link-local / cloud metadata IP (169.254.x.x)',
    pattern: /\b169\.254\.\d{1,3}\.\d{1,3}\b/,
  },
  {
    id: 'private-key',
    description: 'PEM private key block',
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
  {
    id: 'bearer-token',
    description: 'Bearer token',
    pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/,
  },
  {
    id: 'openai-style-key',
    description: 'sk- API key shape',
    pattern: /\bsk-[A-Za-z0-9_-]{16,}\b/,
  },
  {
    id: 'aws-access-key',
    description: 'AWS access key id shape',
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    id: 'placeholder-repo-url',
    description: 'Dead/placeholder repository URL (example.com, your-org, etc.)',
    pattern:
      /github\.com\/(example|your[-_]?(org|user|repo|name)|placeholder)|https?:\/\/(www\.)?example\.(com|org|net)\b/i,
  },
  {
    id: 'unreleased-project-blocklist',
    description: 'Unreleased/local project reference (must never ship publicly)',
    pattern: /\b(content-engine|local-engine)\b/i,
  },
];

async function* walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return; // missing directory is a scanner failure, handled by caller check below
  }
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(fullPath);
    } else if (entry.isFile()) {
      yield fullPath;
    }
  }
}

const findings = [];

async function scanFile(filePath) {
  const ext = filePath.slice(filePath.lastIndexOf('.'));
  if (!TEXT_EXTENSIONS.has(ext.toLowerCase())) return;

  const info = await stat(filePath);
  if (info.size > MAX_FILE_BYTES) return;

  const content = await readFile(filePath, 'utf8');
  const lines = content.split('\n');
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        findings.push({
          rule: rule.id,
          description: rule.description,
          file: relative(ROOT, filePath),
          line: i + 1,
          excerpt: line.trim().slice(0, 120),
        });
      }
    }
  });
}

for (const target of SCAN_TARGETS) {
  const absolute = join(ROOT, target);
  let s;
  try {
    s = await stat(absolute);
  } catch {
    console.error(`FAIL: scan target '${target}' does not exist.`);
    process.exit(1);
  }

  if (s.isDirectory()) {
    for await (const filePath of walk(absolute)) {
      await scanFile(filePath);
    }
  } else if (s.isFile()) {
    await scanFile(absolute);
  } else {
    console.error(`FAIL: scan target '${target}' is neither a file nor a directory.`);
    process.exit(1);
  }
}

if (findings.length > 0) {
  console.error(`\nFAIL: ${findings.length} public-safety finding(s):\n`);
  for (const f of findings) {
    console.error(`  [${f.rule}] ${f.file}:${f.line}`);
    console.error(`    ${f.description}`);
    console.error(`    > ${f.excerpt}\n`);
  }
  console.error('Refusing to publish. Remove or sanitize the findings above, then re-run.');
  process.exit(1);
}

console.log(`OK: public-safety scan clean (${SCAN_TARGETS.join(', ')}).`);