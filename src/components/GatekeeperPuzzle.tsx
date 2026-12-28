import { useCallback, useEffect, useMemo, useState } from 'react';
import { allInvariantsPass, evaluateInvariants } from '../lib/invariants';
import type { GatekeeperPuzzle, KnobValues } from '../types';

interface GatekeeperPuzzleProps {
  puzzle: GatekeeperPuzzle;
  isReceiptUnlocked: (receiptId: string) => boolean;
  onUnlock: (receiptId: string) => void;
}

function initialValues(puzzle: GatekeeperPuzzle): KnobValues {
  return Object.fromEntries(puzzle.knobs.map((k) => [k.id, k.default]));
}

export function GatekeeperBoard({ puzzle, isReceiptUnlocked, onUnlock }: GatekeeperPuzzleProps) {
  const [values, setValues] = useState<KnobValues>(() => initialValues(puzzle));

  const results = useMemo(() => evaluateInvariants(puzzle.invariants, values), [puzzle, values]);
  const solved = allInvariantsPass(results);

  useEffect(() => {
    if (solved) onUnlock(puzzle.receiptId);
  }, [solved, puzzle.receiptId, onUnlock]);

  const setKnob = useCallback((knobId: string, value: number) => {
    setValues((v) => ({ ...v, [knobId]: value }));
  }, []);

  const reset = useCallback(() => setValues(initialValues(puzzle)), [puzzle]);

  return (
    <article className="card puzzle-card">
      <div className="event-meta">
        <span className="tag">{puzzle.project}</span>
      </div>
      <h2>{puzzle.title}</h2>

      <div className={`boot-banner ${solved ? 'boot-ok' : 'boot-fail'}`} role="status">
        {solved ? 'BOOT CHECK: PASS — system starts' : 'BOOT CHECK: FAIL CLOSED — system refuses to start'}
      </div>

      <div className="knob-list">
        {puzzle.knobs.map((knob) => (
          <div key={knob.id} className="knob">
            <div className="knob-head">
              <label htmlFor={`knob-${puzzle.id}-${knob.id}`}>{knob.label}</label>
              <output>
                {values[knob.id]}
                {knob.unit ? ` ${knob.unit}` : ''}
              </output>
            </div>
            <input
              id={`knob-${puzzle.id}-${knob.id}`}
              type="range"
              min={knob.min}
              max={knob.max}
              step={knob.step}
              value={values[knob.id]}
              onChange={(e) => setKnob(knob.id, Number(e.target.value))}
            />
            <p className="knob-desc">{knob.description}</p>
          </div>
        ))}
      </div>

      <ul className="invariant-list">
        {results.map(({ invariant, passed }) => (
          <li key={invariant.id} className={`invariant ${passed ? 'invariant-pass' : 'invariant-fail'}`}>
            <span className="invariant-mark" aria-hidden="true">
              {passed ? 'PASS' : 'FAIL'}
            </span>
            <div>
              <strong>{invariant.label}</strong>
              <p>{invariant.description}</p>
              {!passed && (
                <p className="invariant-detail">
                  {invariant.checks.map((check) => (
                    <code key={`${check.knob}-${check.op}-${check.value}`}>
                      {check.knob} {check.op} {check.value}
                    </code>
                  ))}{' '}
                  not satisfied
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="puzzle-explanation">{puzzle.explanation}</p>

      <div className="puzzle-actions">
        <button type="button" className="btn" onClick={reset}>
          Reset knobs
        </button>
        {solved ? (
          <span className="feedback-unlock">Receipt unlocked: {puzzle.receiptId}</span>
        ) : (
          <span className="feedback-hint">
            Receipt locked: {isReceiptUnlocked(puzzle.receiptId) ? 'already collected' : 'satisfy every invariant to unlock'}
          </span>
        )}
      </div>
    </article>
  );
}