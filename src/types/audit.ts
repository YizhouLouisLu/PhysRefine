export type RuleCategory =
  | 'Anti-AI Fluff'
  | 'Physics Logic'
  | 'Structure & Flow'
  | 'LaTeX & Conventions';

export type CritiqueSeverity =
  | 'Critical Logic'
  | 'Style / Fluff'
  | 'Notation / Convention';

export type TargetJournal =
  | 'Physical Review D (PRD)'
  | 'JHEP'
  | 'Classical and Quantum Gravity (CQG)';

export interface StyleRule {
  id: string;
  category: RuleCategory;
  label: string;
  description: string;
  enabled: boolean;
  isCustom?: boolean;
}

export interface RefereeCritique {
  id: string;
  paragraphIndex: number;
  severity: CritiqueSeverity;
  quote: string;
  diagnosis: string;
  suggestedFix: string;
}

export interface RevisionBlock {
  paragraphIndex: number;
  originalLatex: string;
  revisedLatex: string;
  rationale: string;
  appliedRuleIds: string[];
}

export interface AuditSession {
  conventionsNote: string; // e.g., "(-,+,+,+), 8\pi G = 1, Newtonian gauge"
  targetJournal: TargetJournal;
  rawLatexInput: string;
  critiques: RefereeCritique[];
  revisions: RevisionBlock[];
  status: 'idle' | 'refereeing' | 'rewriting' | 'done';
}

export interface MacroInventory {
  labels: string[];
  eqrefs: string[];
  refs: string[];
  cites: string[];
  environments: string[];
  customMacros: string[];
}

export interface MacroIntegrityReport {
  preserved: boolean;
  missingTokens: string[];
  totalChecked: number;
}

export type SectionKind = 'preamble' | 'abstract' | 'section' | 'appendix';

export interface ManuscriptSection {
  id: string;
  index: number;
  kind: SectionKind;
  title: string;
  rawLatex: string;
  sourceStart: number;
  paragraphCount: number;
  equationCount: number;
  labels: string[];
}

export type GlobalIssueCategory =
  | 'Narrative Coherence'
  | 'Cross-Section Logic'
  | 'Symbol / Convention Drift'
  | 'Structure / Redundancy';

export interface SymbolEntry {
  symbol: string;
  meaning: string;
  firstDefinedIn: string;
}

export interface EquationIndexEntry {
  label: string;
  sectionTitle: string;
  role: string;
}

export interface SectionSummaryEntry {
  sectionIndex: number;
  title: string;
  summary: string;
}

export interface GlobalIssue {
  id: string;
  category: GlobalIssueCategory;
  affectedSections: string[];
  diagnosis: string;
  suggestedFix: string;
}

export interface GlobalPaperContext {
  thesisSummary: string;
  sectionSummaries: SectionSummaryEntry[];
  symbolGlossary: SymbolEntry[];
  equationIndex: EquationIndexEntry[];
  globalAssumptions: string[];
  macroIssues: GlobalIssue[];
  analyzedAt: string;
}

export type ProviderId =
  | 'gemini-api'
  | 'deepseek-api'
  | 'openai-compatible'
  | 'codex-cli'
  | 'claude-code'
  | 'antigravity-cli';

export interface ProviderConfig {
  provider: ProviderId;
  modelOverride: string;
}

export interface ProviderStatus {
  id: ProviderId;
  available: boolean;
  resolvedBinary: string | null;
  detail: string;
}

export type RebuttalPriority = 'Major' | 'Minor' | 'Typo';

export type RebuttalStatus = 'open' | 'patched' | 'resolved';

export interface RebuttalItem {
  id: string;
  refereeLabel: string;
  priority: RebuttalPriority;
  originalComment: string;
  targetSectionTitle: string;
  actionPlan: string;
  draftResponse: string;
  suggestedLatexDirective: string;
  status: RebuttalStatus;
  patchedSectionId?: string;
  patchedLocation?: string;
}

export interface LoadedLatexProject {
  archiveName: string;
  rootFile: string;
  includedFiles: string[];
  bibFiles: string[];
  bibKeyCount: number;
  unmatchedIncludes: string[];
}

export interface LatexSelection {
  start: number;
  end: number;
  latex: string;
}

export interface MicroEditResult {
  revisedLatex: string;
  rationale: string;
}

export type PhysicsCheckCategory =
  | 'Dimensional Analysis'
  | 'Tensor Index & Contraction'
  | 'Metric Signature & Signs'
  | 'Units & Normalization';

export type PhysicsCheckSeverity = 'Error' | 'Warning' | 'Info';

export interface PhysicsEquationIssue {
  id: string;
  equationLabel: string;
  equationSnippet: string;
  category: PhysicsCheckCategory;
  severity: PhysicsCheckSeverity;
  diagnosis: string;
  suggestedFix: string;
  paragraphIndex: number;
}

export interface InspirePaperResult {
  inspireId: string;
  citationKey: string;
  title: string;
  authors: string[];
  year: string;
  arxivId: string | null;
  journal: string | null;
  citationCount: number;
  bibtex: string;
}

export interface PreFlightHygieneItem {
  kind: 'draft-marker' | 'redline-leftover' | 'unmatched-env';
  token: string;
  line: number;
  detail: string;
}

export interface PreFlightReport {
  proseWordCount: number;
  displayEquationCount: number;
  displayEquationLines: number;
  equationWordEquivalent: number;
  figureTableCount: number;
  figureTableWordEquivalent: number;
  prlTotalEquivalentWords: number;
  prlLimit: number;
  abstractWordCount: number;
  abstractCharCount: number;
  hasAbstract: boolean;
  totalLabels: number;
  brokenRefs: string[];
  unusedLabels: string[];
  hygieneIssues: PreFlightHygieneItem[];
}

export interface BibEntrySummary {
  key: string;
  entryType: string;
  title: string;
  author: string;
  year: string;
}

export interface BibAuditReport {
  citedKeys: string[];
  bibEntries: BibEntrySummary[];
  missingKeys: string[];
  unusedKeys: string[];
  duplicateKeys: string[];
}

export interface PaperSnapshot {
  id: string;
  label: string;
  createdAt: string;
  latex: string;
  wordCount: number;
  sectionCount: number;
}

export interface ScopeAuditCache {
  sourceLatex?: string;
  critiques: RefereeCritique[];
  revisions: RevisionBlock[];
  selectedCritiqueIds: string[];
  acceptedIndices: number[];
}

export interface PaperProject {
  id: string;
  title: string;
  targetJournal: TargetJournal;
  conventionsNote: string;
  rawLatexInput: string;
  baselineLatex: string;
  bibtexContent: string;
  snapshots: PaperSnapshot[];
  scopeAuditCache?: Record<string, ScopeAuditCache>;
  lastSectionId?: string;
  updatedAt: string;
}

export interface AuthorStyleProfile {
  id: string;
  name: string;
  sourceSummary: string;
  voiceSummary: string;
  preferredTerms: string[];
  avoidedPhrases: string[];
  notationHabits: string[];
  sentenceCadence: string;
  enabled: boolean;
  updatedAt: string;
}



