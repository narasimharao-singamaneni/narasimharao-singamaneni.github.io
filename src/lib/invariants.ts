import type { Invariant, KnobCheck, KnobValues } from '../types';

/** Resolve a check bound: numeric constant or reference to another knob. */
function resolveBound(bound: number | string, values: KnobValues): number | null {
  if (typeof bound === 'number') return bound;
  const referenced = values[bound];
  return typeof referenced === 'number' ? referenced : null;
}

function checkPasses(check: KnobCheck, values: KnobValues): boolean {
  const left = values[check.knob];
  const right = resolveBound(check.value, values);
  if (typeof left !== 'number' || right === null) return false;
  switch (check.op) {
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '==':
      return left === right;
  }
}

export interface InvariantResult {
  invariant: Invariant;
  passed: boolean;
}

export function evaluateInvariants(invariants: Invariant[], values: KnobValues): InvariantResult[] {
  return invariants.map((invariant) => ({
    invariant,
    passed: invariant.checks.every((check) => checkPasses(check, values)),
  }));
}

export function allInvariantsPass(results: InvariantResult[]): boolean {
  return results.length > 0 && results.every((r) => r.passed);
}