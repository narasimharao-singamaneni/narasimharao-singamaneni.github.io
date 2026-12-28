import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Receipt, TriageScenario } from '../types';

interface TriageArcadeProps {
  scenarios: TriageScenario[];
  receipts: Receipt[];
  timerSeconds: number;
  isReceiptUnlocked: (receiptId: string) => boolean;
  onUnlock: (receiptId: string) => void;
}

type Phase = 'question' | 'feedback' | 'round-complete';

/** Receipt state at feedback time: newly unlocked, already earned, or still locked. */
type ReceiptOutcome = 'new' | 'earned' | 'locked';

function shuffle(items: string[]): string[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function TriageArcade({ scenarios, receipts, timerSeconds, isReceiptUnlocked, onUnlock }: TriageArcadeProps) {
  const [order, setOrder] = useState<string[]>(() => shuffle(scenarios.map((s) => s.id)));
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('question');
  const [selected, setSelected] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [receiptOutcome, setReceiptOutcome] = useState<ReceiptOutcome | null>(null);
  const endsAtRef = useRef(0);
  const [timeLeft, setTimeLeft] = useState(timerSeconds);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const byId = useMemo(() => new Map(scenarios.map((s) => [s.id, s])), [scenarios]);
  const receiptById = useMemo(() => new Map(receipts.map((r) => [r.id, r])), [receipts]);
  const current = byId.get(order[index]);

  // Wall-clock countdown: derived from a deadline, so tab throttling can never
  // stretch the window. All transitions happen in the interval body — never
  // inside a state updater. Expiry counts as a miss and resets the streak.
  useEffect(() => {
    if (phase !== 'question') return;
    endsAtRef.current = Date.now() + timerSeconds * 1000;
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(id);
        setTimedOut(true);
        setStreak(0);
        // A miss never unlocks: earned stays earned, otherwise still locked.
        if (current) setReceiptOutcome(isReceiptUnlocked(current.receiptId) ? 'earned' : 'locked');
        setPhase('feedback');
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, index, timerSeconds, current, isReceiptUnlocked]);

  const answer = useCallback(
    (optionId: string) => {
      if (phase !== 'question' || !current) return;
      setSelected(optionId);
      const remaining = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      const correct = optionId === current.correctAction;
      // Snapshot unlock history BEFORE onUnlock flips it: feedback must know
      // whether this answer newly earned the receipt or it was already earned.
      const wasUnlocked = isReceiptUnlocked(current.receiptId);
      if (correct) {
        const nextStreak = streak + 1;
        setScore(score + 10 + remaining);
        setStreak(nextStreak);
        setBestStreak(Math.max(bestStreak, nextStreak));
        setCorrectCount(correctCount + 1);
        setReceiptOutcome(wasUnlocked ? 'earned' : 'new');
        onUnlock(current.receiptId);
      } else {
        setStreak(0);
        setReceiptOutcome(wasUnlocked ? 'earned' : 'locked');
      }
      setPhase('feedback');
    },
    [phase, current, score, streak, bestStreak, correctCount, isReceiptUnlocked, onUnlock],
  );

  const next = useCallback(() => {
    if (index + 1 >= order.length) {
      setPhase('round-complete');
      return;
    }
    setIndex((i) => i + 1);
    setSelected(null);
    setTimedOut(false);
    setReceiptOutcome(null);
    setTimeLeft(timerSeconds);
    setPhase('question');
  }, [index, order.length, timerSeconds]);

  const restart = useCallback(() => {
    setOrder(shuffle(scenarios.map((s) => s.id)));
    setIndex(0);
    setSelected(null);
    setTimedOut(false);
    setReceiptOutcome(null);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setTimeLeft(timerSeconds);
    setPhase('question');
  }, [scenarios, timerSeconds]);

  if (!current) return null;

  const correctLabel =
    current.options.find((o) => o.id === current.correctAction)?.label ?? current.correctAction;
  const receiptClaim = receiptById.get(current.receiptId)?.claim ?? current.receiptId;

  const receiptFeedback =
    receiptOutcome === 'new' ? (
      <p className="feedback-unlock">Receipt unlocked: “{receiptClaim}”</p>
    ) : receiptOutcome === 'earned' ? (
      <p className="feedback-unlock">Receipt already earned: “{receiptClaim}”</p>
    ) : (
      <p className="feedback-hint">Receipt still locked: “{receiptClaim}” unlocks on a correct answer.</p>
    );

  return (
    <section className="arcade" aria-label="Incident triage arcade">
      <header className="arcade-hud">
        <span className="hud-stat">
          score <strong>{score}</strong>
        </span>
        <span className="hud-stat">
          streak <strong>{streak}</strong>
        </span>
        <span className="hud-stat">
          best <strong>{bestStreak}</strong>
        </span>
        <span className="hud-stat hud-progress">
          queue {Math.min(index + 1, order.length)}/{order.length}
        </span>
      </header>

      {phase === 'round-complete' ? (
        <div className="card round-complete">
          <h2>Round complete</h2>
          <p>
            {correctCount}/{order.length} correct · score {score} · best streak {bestStreak}
          </p>
          <button type="button" className="btn btn-primary" onClick={restart}>
            Run the queue again
          </button>
        </div>
      ) : (
        <>
          <div className="timer-bar" aria-hidden="true">
            <div
              className={`timer-fill ${timeLeft <= 3 ? 'timer-fill-low' : ''}`}
              style={{ width: `${(timeLeft / timerSeconds) * 100}%` }}
            />
          </div>

          <article className="card event-card">
            <div className="event-meta">
              <span className="tag">{current.project}</span>
              <span className={`countdown ${timeLeft <= 3 ? 'countdown-low' : ''}`}>{timeLeft}s</span>
            </div>
            <h2>{current.eventTitle}</h2>
            <pre className="payload">{current.payloadPreview}</pre>
          </article>

          {phase === 'question' ? (
            <div className="option-grid" role="group" aria-label="Choose contract response">
              {current.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="btn btn-option"
                  onClick={() => answer(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : (
            <div
              className={`card feedback ${timedOut ? 'feedback-timeout' : selected === current.correctAction ? 'feedback-correct' : 'feedback-wrong'}`}
              role="status"
            >
              <h3>
                {timedOut
                  ? 'Window missed'
                  : selected === current.correctAction
                    ? 'Contract honored'
                    : 'Contract violated'}
              </h3>
              <p className="feedback-answer">
                Correct response: <strong>{correctLabel}</strong>
              </p>
              <p>{current.explanation}</p>
              {receiptFeedback}
              <button type="button" className="btn btn-primary" onClick={next}>
                Next event
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}