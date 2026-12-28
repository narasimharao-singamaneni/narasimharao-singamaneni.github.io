import { useCallback, useEffect, useState } from 'react';
import { loadSiteData } from './data';
import { GatekeeperBoard } from './components/GatekeeperPuzzle';
import { ReceiptsDrawer } from './components/ReceiptsDrawer';
import { ThemeToggle } from './components/ThemeToggle';
import { TriageArcade } from './components/TriageArcade';
import { useTheme } from './hooks/useTheme';
import type { SiteData } from './types';

const UNLOCK_STORAGE_KEY = 'proof-console.receipts';

type TabId = 'triage' | 'gatekeeper';

function readUnlocked(): string[] {
  try {
    const raw = localStorage.getItem(UNLOCK_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [data, setData] = useState<SiteData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('triage');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unlocked, setUnlocked] = useState<ReadonlySet<string>>(() => new Set(readUnlocked()));

  // Data default flows through once loaded; only wins when no stored preference.
  const { theme, toggleTheme } = useTheme(data?.meta.themeDefault ?? null);

  useEffect(() => {
    loadSiteData()
      .then(setData)
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : 'Failed to load site data'));
  }, []);

  const unlockReceipt = useCallback((receiptId: string) => {
    setUnlocked((prev) => {
      if (prev.has(receiptId)) return prev;
      const next = new Set(prev);
      next.add(receiptId);
      try {
        localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Persistence is best-effort; unlocks still work for this session.
      }
      return next;
    });
  }, []);

  const isReceiptUnlocked = useCallback((receiptId: string) => unlocked.has(receiptId), [unlocked]);

  if (loadError) {
    return (
      <main className="shell">
        <div className="card feedback feedback-wrong">
          <h2>Console failed closed</h2>
          <p>{loadError}</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="shell">
        <p className="loading">loading console…</p>
      </main>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-title">
          <h1>{data.meta.appTitle}</h1>
          {data.meta.tagline && <p className="tagline">{data.meta.tagline}</p>}
        </div>
        <div className="topbar-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <button type="button" className="btn btn-primary" onClick={() => setDrawerOpen(true)}>
            Receipts
            <span className="count-badge">
              {unlocked.size}/{data.receipts.length}
            </span>
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="Game modes">
        <button
          type="button"
          className={`tab ${tab === 'triage' ? 'tab-active' : ''}`}
          aria-pressed={tab === 'triage'}
          onClick={() => setTab('triage')}
        >
          Incident Triage Arcade
        </button>
        <button
          type="button"
          className={`tab ${tab === 'gatekeeper' ? 'tab-active' : ''}`}
          aria-pressed={tab === 'gatekeeper'}
          onClick={() => setTab('gatekeeper')}
        >
          Gatekeeper Config Puzzle
        </button>
      </nav>

      <main className="content">
        {tab === 'triage' ? (
          <TriageArcade
            scenarios={data.triageScenarios}
            receipts={data.receipts}
            timerSeconds={data.meta.triageTimerSeconds}
            isReceiptUnlocked={isReceiptUnlocked}
            onUnlock={unlockReceipt}
          />
        ) : (
          <div className="puzzle-stack">
            {data.gatekeeperPuzzles.map((puzzle) => (
              <GatekeeperBoard
                key={puzzle.id}
                puzzle={puzzle}
                isReceiptUnlocked={isReceiptUnlocked}
                onUnlock={unlockReceipt}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="footer">
        <span>zero backend · zero auth · all state lives in your browser</span>
      </footer>

      <ReceiptsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        receipts={data.receipts}
        scenarios={data.triageScenarios}
        puzzles={data.gatekeeperPuzzles}
        repos={data.meta.repos}
        isReceiptUnlocked={isReceiptUnlocked}
      />
    </div>
  );
}