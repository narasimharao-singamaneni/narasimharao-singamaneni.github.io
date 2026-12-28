import type { InvariantOp, SiteData, ThemeId } from '../types';

export type ValidationResult =
  | { ok: true; data: SiteData }
  | { ok: false; violations: string[] };

const THEME_IDS: ThemeId[] = ['dark-terminal', 'light-blueprint'];
const VISIBILITIES = ['public', 'local'];
const OPS: InvariantOp[] = ['<', '<=', '>', '>=', '=='];

type Violations = string[];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Look up a field by the last dot-separated segment of `path`: dotted paths
 * like `meta.appTitle` render nicely in violation messages, while the lookup
 * happens on the object that owns the final segment.
 */
function fieldKey(path: string): string {
  return path.slice(path.lastIndexOf('.') + 1);
}

function requireString(obj: Record<string, unknown>, path: string, violations: Violations): string | null {
  const value = obj[fieldKey(path)];
  if (typeof value !== 'string') {
    violations.push(`${path}: expected string, got ${describe(value)}`);
    return null;
  }
  return value;
}

function requireNumber(obj: Record<string, unknown>, path: string, violations: Violations): number | null {
  const value = obj[fieldKey(path)];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    violations.push(`${path}: expected number, got ${describe(value)}`);
    return null;
  }
  return value;
}

function describe(value: unknown): string {
  if (value === undefined) return 'missing';
  if (Array.isArray(value)) return 'array';
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

function validateMeta(raw: unknown, violations: Violations): void {
  const path = 'meta';
  if (!isObject(raw)) {
    violations.push(`${path}: expected object, got ${describe(raw)}`);
    return;
  }
  requireString(raw, `${path}.appTitle`, violations);
  const theme = raw[fieldKey(`${path}.themeDefault`)];
  if (!THEME_IDS.includes(theme as ThemeId)) {
    violations.push(`${path}.themeDefault: expected one of ${THEME_IDS.join(' | ')}, got ${describe(theme)}`);
  }
  const timer = requireNumber(raw, `${path}.triageTimerSeconds`, violations);
  if (timer !== null && timer <= 0) {
    violations.push(`${path}.triageTimerSeconds: expected > 0, got ${timer}`);
  }
  if (!Array.isArray(raw.repos)) {
    violations.push(`${path}.repos: expected array, got ${describe(raw.repos)}`);
    return;
  }
  const repoIds = new Set<string>();
  raw.repos.forEach((repo: unknown, i: number) => {
    const repoPath = `${path}.repos[${i}]`;
    if (!isObject(repo)) {
      violations.push(`${repoPath}: expected object, got ${describe(repo)}`);
      return;
    }
    const id = requireString(repo, 'id', violations);
    requireString(repo, 'name', violations);
    const visibility = repo.visibility;
    if (!VISIBILITIES.includes(visibility as string)) {
      violations.push(`${repoPath}.visibility: expected one of ${VISIBILITIES.join(' | ')}, got ${describe(visibility)}`);
    }
    if (typeof repo.repoUrl !== 'string' && repo.repoUrl !== null) {
      violations.push(`${repoPath}.repoUrl: expected string or null, got ${describe(repo.repoUrl)}`);
    }
    if (id !== null) {
      if (repoIds.has(id)) violations.push(`${repoPath}.id: duplicate repo id "${id}"`);
      repoIds.add(id);
    }
  });
}

function validateReceipts(raw: unknown, violations: Violations, repoIds: Set<string>): void {
  if (!Array.isArray(raw)) {
    violations.push(`receipts: expected array, got ${describe(raw)}`);
    return;
  }
  const ids = new Set<string>();
  raw.forEach((receipt: unknown, i: number) => {
    const path = `receipts[${i}]`;
    if (!isObject(receipt)) {
      violations.push(`${path}: expected object, got ${describe(receipt)}`);
      return;
    }
    const id = requireString(receipt, 'id', violations);
    const project = requireString(receipt, 'project', violations);
    requireString(receipt, 'claim', violations);
    requireString(receipt, 'outcome', violations);
    requireString(receipt, 'sourceLabel', violations);
    if (typeof receipt.repoUrl !== 'string' && receipt.repoUrl !== null) {
      violations.push(`${path}.repoUrl: expected string or null, got ${describe(receipt.repoUrl)}`);
    }
    if (project !== null && !repoIds.has(project)) {
      violations.push(`${path}.project: "${project}" does not resolve to a meta.repos id`);
    }
    if (id !== null) {
      if (ids.has(id)) violations.push(`${path}.id: duplicate receipt id "${id}"`);
      ids.add(id);
    }
  });
}

function validateScenarios(raw: unknown, violations: Violations, receiptIds: Set<string>): void {
  if (!Array.isArray(raw)) {
    violations.push(`triageScenarios: expected array, got ${describe(raw)}`);
    return;
  }
  const ids = new Set<string>();
  raw.forEach((scenario: unknown, i: number) => {
    const path = `triageScenarios[${i}]`;
    if (!isObject(scenario)) {
      violations.push(`${path}: expected object, got ${describe(scenario)}`);
      return;
    }
    const id = requireString(scenario, 'id', violations);
    requireString(scenario, 'project', violations);
    requireString(scenario, 'eventTitle', violations);
    requireString(scenario, 'payloadPreview', violations);
    const correctAction = requireString(scenario, 'correctAction', violations);
    requireString(scenario, 'explanation', violations);
    const receiptId = requireString(scenario, 'receiptId', violations);

    if (!Array.isArray(scenario.options) || scenario.options.length === 0) {
      violations.push(`${path}.options: expected non-empty array, got ${describe(scenario.options)}`);
    } else {
      const optionIds = new Set<string>();
      scenario.options.forEach((option: unknown, j: number) => {
        const optionPath = `${path}.options[${j}]`;
        if (!isObject(option)) {
          violations.push(`${optionPath}: expected object, got ${describe(option)}`);
          return;
        }
        const optionId = requireString(option, 'id', violations);
        requireString(option, 'label', violations);
        if (optionId !== null) {
          if (optionIds.has(optionId)) violations.push(`${optionPath}.id: duplicate option id "${optionId}"`);
          optionIds.add(optionId);
        }
      });
      if (correctAction !== null && !optionIds.has(correctAction)) {
        violations.push(
          `${path}.correctAction: "${correctAction}" not among options ids [${[...optionIds].map((v) => JSON.stringify(v)).join(', ')}]`,
        );
      }
    }

    if (receiptId !== null && !receiptIds.has(receiptId)) {
      violations.push(`${path}.receiptId: "${receiptId}" does not resolve to a receipt id`);
    }
    if (id !== null) {
      if (ids.has(id)) violations.push(`${path}.id: duplicate scenario id "${id}"`);
      ids.add(id);
    }
  });
}

function validateKnob(knob: unknown, path: string, violations: Violations): void {
  if (!isObject(knob)) {
    violations.push(`${path}: expected object, got ${describe(knob)}`);
    return;
  }
  requireString(knob, 'id', violations);
  requireString(knob, 'label', violations);
  requireString(knob, 'description', violations);
  const min = requireNumber(knob, 'min', violations);
  const max = requireNumber(knob, 'max', violations);
  const step = requireNumber(knob, 'step', violations);
  const def = requireNumber(knob, 'default', violations);
  if (min !== null && max !== null && min >= max) {
    violations.push(`${path}: expected min < max, got min=${min}, max=${max}`);
  }
  if (step !== null && step <= 0) {
    violations.push(`${path}.step: expected > 0, got ${step}`);
  }
  if (def !== null && min !== null && max !== null && (def < min || def > max)) {
    violations.push(`${path}.default: ${def} outside [${min}, ${max}]`);
  }
  if (typeof knob.unit !== 'string' && knob.unit !== undefined) {
    violations.push(`${path}.unit: expected string or absent, got ${describe(knob.unit)}`);
  }
}

function validatePuzzle(puzzle: unknown, path: string, violations: Violations, receiptIds: Set<string>): void {
  if (!isObject(puzzle)) {
    violations.push(`${path}: expected object, got ${describe(puzzle)}`);
    return;
  }
  requireString(puzzle, 'id', violations);
  requireString(puzzle, 'project', violations);
  requireString(puzzle, 'title', violations);
  requireString(puzzle, 'explanation', violations);
  const receiptId = requireString(puzzle, 'receiptId', violations);

  if (!Array.isArray(puzzle.knobs) || puzzle.knobs.length === 0) {
    violations.push(`${path}.knobs: expected non-empty array, got ${describe(puzzle.knobs)}`);
  } else {
    const knobIds = new Set<string>();
    puzzle.knobs.forEach((knob: unknown, k: number) => {
      const knobPath = `${path}.knobs[${k}]`;
      validateKnob(knob, knobPath, violations);
      if (isObject(knob) && typeof knob.id === 'string') {
        if (knobIds.has(knob.id)) violations.push(`${knobPath}.id: duplicate knob id "${knob.id}"`);
        knobIds.add(knob.id);
      }
    });
    validateInvariants(puzzle.invariants, `${path}.invariants`, violations, knobIds);
  }

  if (receiptId !== null && !receiptIds.has(receiptId)) {
    violations.push(`${path}.receiptId: "${receiptId}" does not resolve to a receipt id`);
  }
}

function validateInvariants(raw: unknown, path: string, violations: Violations, knobIds: Set<string>): void {
  if (!Array.isArray(raw)) {
    violations.push(`${path}: expected array, got ${describe(raw)}`);
    return;
  }
  const ids = new Set<string>();
  raw.forEach((invariant: unknown, i: number) => {
    const invPath = `${path}[${i}]`;
    if (!isObject(invariant)) {
      violations.push(`${invPath}: expected object, got ${describe(invariant)}`);
      return;
    }
    const id = requireString(invariant, 'id', violations);
    requireString(invariant, 'label', violations);
    requireString(invariant, 'description', violations);
    if (!Array.isArray(invariant.checks) || invariant.checks.length === 0) {
      violations.push(`${invPath}.checks: expected non-empty array, got ${describe(invariant.checks)}`);
      return;
    }
    invariant.checks.forEach((check: unknown, j: number) => {
      const checkPath = `${invPath}.checks[${j}]`;
      if (!isObject(check)) {
        violations.push(`${checkPath}: expected object, got ${describe(check)}`);
        return;
      }
      const knob = check.knob;
      if (typeof knob !== 'string') {
        violations.push(`${checkPath}.knob: expected string, got ${describe(knob)}`);
      } else if (!knobIds.has(knob)) {
        violations.push(`${checkPath}.knob: "${knob}" not declared in this puzzle's knobs`);
      }
      if (!OPS.includes(check.op as InvariantOp)) {
        violations.push(`${checkPath}.op: expected one of ${OPS.join(' | ')}, got ${describe(check.op)}`);
      }
      const value = check.value;
      if (typeof value === 'number') {
        if (!Number.isFinite(value)) violations.push(`${checkPath}.value: expected finite number`);
      } else if (typeof value === 'string') {
        if (!knobIds.has(value)) {
          violations.push(`${checkPath}.value: knob reference "${value}" not declared in this puzzle's knobs`);
        }
      } else {
        violations.push(`${checkPath}.value: expected number or knob-id string, got ${describe(value)}`);
      }
    });
    if (id !== null) {
      if (ids.has(id)) violations.push(`${invPath}.id: duplicate invariant id "${id}"`);
      ids.add(id);
    }
  });
}

/**
 * Validate site-data.json against the data contract. Collects every
 * violation in one pass so a hand-edit with multiple problems gets a
 * complete report instead of a fix-repeat loop.
 */
export function validateSiteData(raw: unknown): ValidationResult {
  const violations: Violations = [];
  if (!isObject(raw)) {
    return { ok: false, violations: [`site data: expected object, got ${describe(raw)}`] };
  }

  validateMeta(raw.meta, violations);
  const repoIds = new Set<string>();
  if (isObject(raw.meta) && Array.isArray(raw.meta.repos)) {
    for (const repo of raw.meta.repos) {
      if (isObject(repo) && typeof repo.id === 'string') repoIds.add(repo.id);
    }
  }

  // Receipt ids must exist before scenarios/puzzles can be cross-checked.
  const receiptIds = new Set<string>();
  if (Array.isArray(raw.receipts)) {
    for (const receipt of raw.receipts) {
      if (isObject(receipt) && typeof receipt.id === 'string') receiptIds.add(receipt.id);
    }
  }

  validateReceipts(raw.receipts, violations, repoIds);
  if (!Array.isArray(raw.triageScenarios)) {
    violations.push(`triageScenarios: expected array, got ${describe(raw.triageScenarios)}`);
  } else {
    validateScenarios(raw.triageScenarios, violations, receiptIds);
  }
  if (!Array.isArray(raw.gatekeeperPuzzles)) {
    violations.push(`gatekeeperPuzzles: expected array, got ${describe(raw.gatekeeperPuzzles)}`);
  } else {
    raw.gatekeeperPuzzles.forEach((puzzle: unknown, i: number) => {
      validatePuzzle(puzzle, `gatekeeperPuzzles[${i}]`, violations, receiptIds);
    });
    const puzzleIds = new Set<string>();
    raw.gatekeeperPuzzles.forEach((puzzle: unknown, i: number) => {
      if (isObject(puzzle) && typeof puzzle.id === 'string') {
        if (puzzleIds.has(puzzle.id)) violations.push(`gatekeeperPuzzles[${i}].id: duplicate puzzle id "${puzzle.id}"`);
        puzzleIds.add(puzzle.id);
      }
    });
  }

  if (violations.length > 0) return { ok: false, violations };
  return { ok: true, data: raw as unknown as SiteData };
}