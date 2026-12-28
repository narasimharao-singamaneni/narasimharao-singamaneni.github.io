import { useEffect, useMemo, useRef } from 'react';
import type { GatekeeperPuzzle, Receipt, RepoRef, TriageScenario } from '../types';

interface ReceiptsDrawerProps {
  open: boolean;
  onClose: () => void;
  receipts: Receipt[];
  scenarios: TriageScenario[];
  puzzles: GatekeeperPuzzle[];
  repos: RepoRef[];
  isReceiptUnlocked: (receiptId: string) => boolean;
}

export function ReceiptsDrawer({
  open,
  onClose,
  receipts,
  scenarios,
  puzzles,
  repos,
  isReceiptUnlocked,
}: ReceiptsDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Native modal semantics: showModal() moves focus in and makes the
  // background inert; close() returns focus to the Receipts button. The
  // guards make this idempotent (StrictMode double-invocation, re-renders):
  // showModal() throws if the dialog is already open.
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const repoById = useMemo(() => new Map(repos.map((r) => [r.id, r])), [repos]);

  /** Where each receipt can be earned — used for locked hints and grouping. */
  const unlockHints = useMemo(() => {
    const hints = new Map<string, string[]>();
    for (const s of scenarios) {
      const list = hints.get(s.receiptId) ?? [];
      list.push(`Triage: “${s.eventTitle}”`);
      hints.set(s.receiptId, list);
    }
    for (const p of puzzles) {
      const list = hints.get(p.receiptId) ?? [];
      list.push(`Puzzle: “${p.title}”`);
      hints.set(p.receiptId, list);
    }
    return hints;
  }, [scenarios, puzzles]);

  return (
    <dialog
      ref={dialogRef}
      className="drawer-dialog"
      aria-label="Receipts"
      // Escape arrives as the native cancel event; keep React state the
      // single source of truth and let the effect perform close().
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Backdrop clicks target the <dialog> element itself.
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <header className="drawer-head">
        <h2>Receipts</h2>
        <button type="button" className="btn btn-close" onClick={onClose} aria-label="Close receipts">
          ✕
        </button>
      </header>
      <div className="drawer-body">
          {receipts.map((receipt) => {
            const unlocked = isReceiptUnlocked(receipt.id);
            const repo = repoById.get(receipt.project);
            const hints = unlockHints.get(receipt.id) ?? [];
            return (
              <article key={receipt.id} className={`receipt-card ${unlocked ? '' : 'receipt-locked'}`}>
                <div className="receipt-head">
                  <span className="tag">{receipt.project}</span>
                  {repo?.visibility === 'local' ? (
                    <span className="badge badge-local">local-engine / unreleased</span>
                  ) : (
                    <span className={`badge ${unlocked ? 'badge-ok' : 'badge-locked'}`}>
                      {unlocked ? 'earned' : 'locked'}
                    </span>
                  )}
                </div>
                <h3>{receipt.claim}</h3>
                <dl className="receipt-grid">
                  <dt>outcome</dt>
                  <dd>{receipt.outcome}</dd>
                  <dt>source</dt>
                  <dd>{receipt.sourceLabel}</dd>
                </dl>
                <div className="receipt-links">
                  {repo?.repoUrl ? (
                    <a href={repo.repoUrl} target="_blank" rel="noreferrer">
                      {repo.name} on GitHub ↗
                    </a>
                  ) : (
                    <span className="receipt-local-note">
                      {receipt.visualPath ? `${receipt.visualPath} — ` : ''}no public repository
                    </span>
                  )}
                </div>
                {!unlocked && hints.length > 0 && (
                  <p className="receipt-hint">Unlock by: {hints.join(' · ')}</p>
                )}
              </article>
            );
          })}
      </div>
    </dialog>
  );
}