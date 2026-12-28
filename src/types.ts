/** Data contract for public/data/site-data.json — see ARCHITECTURE.md. */

export type ThemeId = 'dark-terminal' | 'light-blueprint';

export interface RepoRef {
  id: string;
  name: string;
  visibility: 'public' | 'local';
  /** null for local-only projects (no public GitHub URL). */
  repoUrl: string | null;
  description?: string;
}

export interface SiteMeta {
  appTitle: string;
  tagline?: string;
  themeDefault: ThemeId;
  triageTimerSeconds: number;
  repos: RepoRef[];
}

export interface ActionOption {
  id: string;
  label: string;
}

export interface TriageScenario {
  id: string;
  project: string;
  eventTitle: string;
  /** Multi-line, monospace-rendered event payload. */
  payloadPreview: string;
  correctAction: string;
  options: ActionOption[];
  explanation: string;
  receiptId: string;
}

export type InvariantOp = '<' | '<=' | '>' | '>=' | '==';

export interface KnobCheck {
  knob: string;
  op: InvariantOp;
  /**
   * A number is a constant bound; a string is the id of another knob,
   * enabling cross-knob invariants like the timeout ladder.
   */
  value: number | string;
}

export interface Invariant {
  id: string;
  label: string;
  description: string;
  checks: KnobCheck[];
}

export interface PuzzleKnob {
  id: string;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
}

export type KnobValues = Record<string, number>;

export interface GatekeeperPuzzle {
  id: string;
  project: string;
  title: string;
  knobs: PuzzleKnob[];
  invariants: Invariant[];
  explanation: string;
  receiptId: string;
}

export interface Receipt {
  id: string;
  project: string;
  claim: string;
  outcome: string;
  sourceLabel: string;
  /** null for local-only projects (no dead placeholder URLs allowed). */
  repoUrl: string | null;
  visualPath?: string;
}

export interface SiteData {
  meta: SiteMeta;
  triageScenarios: TriageScenario[];
  gatekeeperPuzzles: GatekeeperPuzzle[];
  receipts: Receipt[];
}