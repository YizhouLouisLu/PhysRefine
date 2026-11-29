import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Play, X } from 'lucide-react';
import type {
  AuditSession,
  AuthorStyleProfile,
  GlobalIssue,
  GlobalPaperContext,
  LatexSelection,
  LoadedLatexProject,
  MicroEditResult,
  PaperProject,
  PaperSnapshot,
  PhysicsEquationIssue,
  ProviderConfig,
  ProviderStatus,
  RebuttalItem,
  RefereeCritique,
  RevisionBlock,
  ScopeAuditCache,
  StyleRule,
  TargetJournal,
} from './types/audit';
import {
  DEFAULT_STYLE_RULES,
  SAMPLE_MANUSCRIPTS,
  type SampleManuscript,
} from './data/presets';
import {
  extractMacroInventory,
  getLockedTokens,
  normalizeLatexNewlines,
  originalLatexOffset,
  parseLatexDocumentSections,
  replaceSectionInDocument,
  splitLatexParagraphs,
} from './utils/latex';
import { generateLatexdiffTex } from './utils/latexProject';
import { UI_TEXT, type UiLanguage } from './i18n/translations';
import { LeftRail } from './components/LeftRail';
import { ManuscriptView } from './components/ManuscriptView';
import { GlobalContextView } from './components/GlobalContextView';
import { PhysicsLabView } from './components/PhysicsLabView';
import { RefereeView } from './components/RefereeView';
import { RebuttalView } from './components/RebuttalView';
import { RevisionDiffView } from './components/RevisionDiffView';
import { StyleRulesView } from './components/StyleRulesView';
import { SnapshotHistoryModal } from './components/SnapshotHistoryModal';

type ActiveTab =
  | 'manuscript'
  | 'global'
  | 'checks'
  | 'referee'
  | 'rebuttal'
  | 'diff'
  | 'rules';

const RULES_STORAGE_KEY = 'physrefine_style_rules_v1';
const LANG_STORAGE_KEY = 'physrefine_ui_lang_v1';
const PROVIDER_STORAGE_KEY = 'physrefine_provider_config_v1';
const PROJECTS_STORAGE_KEY = 'physrefine_projects_v1';
const ACTIVE_PROJECT_KEY = 'physrefine_active_project_v1';
const STYLE_PROFILE_STORAGE_KEY = 'physrefine_style_profile_v1';

function loadSavedRules(): StyleRule[] {
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_STYLE_RULES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const savedList = parsed as StyleRule[];
      const savedById = new Map(savedList.map((r) => [r.id, r]));
      const mergedDefaults = DEFAULT_STYLE_RULES.map((defRule) => {
        const existing = savedById.get(defRule.id);
        return existing ? { ...defRule, enabled: existing.enabled } : defRule;
      });
      const customRules = savedList.filter(
        (r) => r.isCustom || !DEFAULT_STYLE_RULES.some((def) => def.id === r.id)
      );
      return [...mergedDefaults, ...customRules];
    }
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_STYLE_RULES;
}

function loadSavedLanguage(): UiLanguage {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'en' || raw === 'zh') return raw;
  } catch {
    // Default to Chinese UI
  }
  return 'zh';
}

function loadSavedProviderConfig(): ProviderConfig {
  try {
    const raw = localStorage.getItem(PROVIDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProviderConfig>;
      if (
        parsed.provider === 'gemini-api' ||
        parsed.provider === 'deepseek-api' ||
        parsed.provider === 'openai-compatible' ||
        parsed.provider === 'codex-cli' ||
        parsed.provider === 'claude-code' ||
        parsed.provider === 'antigravity-cli'
      ) {
        return {
          provider: parsed.provider,
          modelOverride: typeof parsed.modelOverride === 'string' ? parsed.modelOverride : '',
        };
      }
    }
  } catch {
    // Default to Gemini API
  }
  return { provider: 'gemini-api', modelOverride: '' };
}

function makeSnapshot(label: string, latex: string): PaperSnapshot {
  const words = latex.trim() ? latex.trim().split(/\s+/).length : 0;
  const secs = parseLatexDocumentSections(latex).length;
  return {
    id: `snap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    createdAt: new Date().toISOString(),
    latex,
    wordCount: words,
    sectionCount: secs,
  };
}

function createInitialProject(): PaperProject {
  const sample = SAMPLE_MANUSCRIPTS[0];
  return {
    id: 'proj-default-1',
    title: 'AdS3/CFT2 Island Transition',
    targetJournal: sample.targetJournal,
    conventionsNote: sample.conventionsNote,
    rawLatexInput: sample.latex,
    baselineLatex: sample.latex,
    bibtexContent: '',
    snapshots: [makeSnapshot('Initial Draft', sample.latex)],
    updatedAt: new Date().toISOString(),
  };
}

function loadSavedProjects(): { projects: PaperProject[]; activeId: string } {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PaperProject[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.id) {
        const savedActive = localStorage.getItem(ACTIVE_PROJECT_KEY);
        const activeId = parsed.some((p) => p.id === savedActive)
          ? (savedActive as string)
          : parsed[0].id;
        return { projects: parsed, activeId };
      }
    }
  } catch {
    // Fallback to initial default project
  }
  const initial = createInitialProject();
  return { projects: [initial], activeId: initial.id };
}

function loadSavedStyleProfile(): AuthorStyleProfile | null {
  try {
    const raw = localStorage.getItem(STYLE_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthorStyleProfile;
    if (parsed && typeof parsed.voiceSummary === 'string') return parsed;
  } catch {
    // Ignore invalid storage
  }
  return null;
}

async function safeReadJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text.trim()) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Server returned an unexpected response (HTTP ${res.status}).`);
  }
}

function persistProjectsSafely(projects: PaperProject[], activeId: string): void {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    localStorage.setItem(ACTIVE_PROJECT_KEY, activeId);
    return;
  } catch {
    // Quota exceeded on large multi-paper workspaces: trim oldest snapshots first so current manuscripts still save
    try {
      const compacted = projects.map((p) => ({
        ...p,
        snapshots: p.snapshots.slice(0, 5),
      }));
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(compacted));
      localStorage.setItem(ACTIVE_PROJECT_KEY, activeId);
    } catch {
      // Last-resort: save projects without historical snapshots
      try {
        const minimal = projects.map((p) => ({ ...p, snapshots: [] }));
        localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(minimal));
        localStorage.setItem(ACTIVE_PROJECT_KEY, activeId);
      } catch {
        // Storage unavailable
      }
    }
  }
}

export default function App() {
  const initialStore = useMemo(() => loadSavedProjects(), []);
  const initialProject =
    initialStore.projects.find((p) => p.id === initialStore.activeId) ??
    initialStore.projects[0];

  const [lang, setLang] = useState<UiLanguage>(loadSavedLanguage);
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(loadSavedProviderConfig);
  const [providerStatuses, setProviderStatuses] = useState<ProviderStatus[]>([]);
  const [isCheckingProviders, setIsCheckingProviders] = useState(false);

  const [projects, setProjects] = useState<PaperProject[]>(initialStore.projects);
  const [activeProjectId, setActiveProjectId] = useState<string>(initialProject.id);
  const [showSnapshotsModal, setShowSnapshotsModal] = useState(false);

  const [session, setSession] = useState<AuditSession>({
    conventionsNote: initialProject.conventionsNote,
    targetJournal: initialProject.targetJournal,
    rawLatexInput: initialProject.rawLatexInput,
    critiques: [],
    revisions: [],
    status: 'idle',
  });

  const [rules, setRules] = useState<StyleRule[]>(loadSavedRules);
  const [styleProfile, setStyleProfile] = useState<AuthorStyleProfile | null>(
    loadSavedStyleProfile
  );
  const [isExtractingProfile, setIsExtractingProfile] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('manuscript');
  const [activeSectionId, setActiveSectionId] = useState(initialProject.lastSectionId ?? 'full');
  const [baselineLatex, setBaselineLatex] = useState<string>(initialProject.baselineLatex);
  const [bibtexContent, setBibtexContent] = useState<string>(initialProject.bibtexContent || '');
  const [loadedProject, setLoadedProject] = useState<LoadedLatexProject | null>(null);
  const [globalContext, setGlobalContext] = useState<GlobalPaperContext | null>(null);
  const [isAnalyzingGlobal, setIsAnalyzingGlobal] = useState(false);
  const [mathIssues, setMathIssues] = useState<PhysicsEquationIssue[]>([]);
  const [isRunningMathAudit, setIsRunningMathAudit] = useState(false);
  const [fixingMathIssueId, setFixingMathIssueId] = useState<string | null>(null);
  const [fixingCritiqueId, setFixingCritiqueId] = useState<string | null>(null);
  const [fixingMacroId, setFixingMacroId] = useState<string | null>(null);
  const [rawRefereeReport, setRawRefereeReport] = useState<string>('');
  const [rebuttalItems, setRebuttalItems] = useState<RebuttalItem[]>([]);
  const [isParsingRebuttal, setIsParsingRebuttal] = useState(false);
  const [patchingRebuttalId, setPatchingRebuttalId] = useState<string | null>(null);
  const [scopeCache, setScopeCache] = useState<Record<string, ScopeAuditCache>>(
    initialProject.scopeAuditCache ?? {}
  );
  const [focusedParagraph, setFocusedParagraph] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const t = UI_TEXT[lang];
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const refreshProviders = useCallback(async (forceRefresh = false) => {
    setIsCheckingProviders(true);
    try {
      const url = forceRefresh ? '/api/providers?refresh=1' : '/api/providers';
      const res = await fetch(url);
      if (res.ok) {
        const data = await safeReadJson<{ providers?: ProviderStatus[] }>(res);
        if (Array.isArray(data.providers)) {
          setProviderStatuses(data.providers);
        }
      }
    } catch {
      // Ignore transient probe errors
    } finally {
      setIsCheckingProviders(false);
    }
  }, []);

  useEffect(() => {
    void refreshProviders(false);
  }, [refreshProviders]);

  useEffect(() => {
    try {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }, [rules]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(providerConfig));
    } catch {
      // Ignore storage errors
    }
  }, [providerConfig]);

  useEffect(() => {
    try {
      if (styleProfile) {
        localStorage.setItem(STYLE_PROFILE_STORAGE_KEY, JSON.stringify(styleProfile));
      } else {
        localStorage.removeItem(STYLE_PROFILE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [styleProfile]);

  // Sync active workspace edits into active project record only when fields actually changed
  useEffect(() => {
    setProjects((prev) => {
      let changed = false;
      const next = prev.map((p) => {
        if (p.id !== activeProjectId) return p;
        if (
          p.targetJournal === session.targetJournal &&
          p.conventionsNote === session.conventionsNote &&
          p.rawLatexInput === session.rawLatexInput &&
          p.baselineLatex === baselineLatex &&
          p.bibtexContent === bibtexContent &&
          p.scopeAuditCache === scopeCache &&
          p.lastSectionId === activeSectionId
        ) {
          return p;
        }
        changed = true;
        return {
          ...p,
          targetJournal: session.targetJournal,
          conventionsNote: session.conventionsNote,
          rawLatexInput: session.rawLatexInput,
          baselineLatex,
          bibtexContent,
          scopeAuditCache: scopeCache,
          lastSectionId: activeSectionId,
          updatedAt: new Date().toISOString(),
        };
      });
      return changed ? next : prev;
    });
  }, [
    activeProjectId,
    session.targetJournal,
    session.conventionsNote,
    session.rawLatexInput,
    baselineLatex,
    bibtexContent,
    scopeCache,
    activeSectionId,
  ]);

  // Persist audit changes and project switches promptly. Debounce manuscript typing.
  const latestProjectsRef = useRef({ projects, activeProjectId });
  latestProjectsRef.current = { projects, activeProjectId };
  const lastAuditSave = useRef<{
    projectId: string;
    cache: PaperProject['scopeAuditCache'];
    sectionId: PaperProject['lastSectionId'];
  } | null>(null);

  useEffect(() => {
    const active = projects.find((project) => project.id === activeProjectId);
    const previous = lastAuditSave.current;
    if (
      previous?.projectId !== activeProjectId ||
      previous.cache !== active?.scopeAuditCache ||
      previous.sectionId !== active?.lastSectionId
    ) {
      lastAuditSave.current = {
        projectId: activeProjectId,
        cache: active?.scopeAuditCache,
        sectionId: active?.lastSectionId,
      };
      persistProjectsSafely(projects, activeProjectId);
      return;
    }
    const timer = window.setTimeout(() => {
      persistProjectsSafely(projects, activeProjectId);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [projects, activeProjectId]);

  useEffect(() => {
    const flush = () => {
      const { projects: curProjects, activeProjectId: curId } = latestProjectsRef.current;
      persistProjectsSafely(curProjects, curId);
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  // Parse the full manuscript into logical sections
  const sections = useMemo(
    () => parseLatexDocumentSections(session.rawLatexInput),
    [session.rawLatexInput]
  );

  // Resolve active section (fallback to full if ID no longer exists)
  const activeSection = useMemo(() => {
    if (activeSectionId === 'full') return null;
    return sections.find((s) => s.id === activeSectionId) ?? null;
  }, [sections, activeSectionId]);

  const effectiveScopeKey = activeSection ? activeSection.id : 'full';
  const activeScopeTitle = activeSection
    ? activeSection.title
    : t.rail.fullPaperScope;

  const activeScopeLatex = activeSection
    ? activeSection.rawLatex
    : session.rawLatexInput;

  const activeParagraphs = useMemo(
    () => splitLatexParagraphs(activeScopeLatex),
    [activeScopeLatex]
  );

  const activeInventory = useMemo(
    () => extractMacroInventory(activeScopeLatex),
    [activeScopeLatex]
  );

  // Active scope cached critiques & revisions
  const cachedScope = scopeCache[effectiveScopeKey];
  const currentScopeData = cachedScope?.sourceLatex === undefined || cachedScope.sourceLatex === activeScopeLatex
    ? cachedScope
    : undefined;
  const activeCritiques = currentScopeData?.critiques ?? [];
  const activeRevisions = currentScopeData?.revisions ?? [];
  const selectedCritiqueIds = useMemo(
    () => new Set(currentScopeData?.selectedCritiqueIds ?? []),
    [currentScopeData]
  );
  const acceptedIndices = useMemo(
    () => new Set(currentScopeData?.acceptedIndices ?? []),
    [currentScopeData]
  );

  const auditedSectionIds = useMemo(() => {
    const set = new Set<string>();
    for (const section of sections) {
      const result = scopeCache[section.id];
      if (
        result &&
        (result.sourceLatex === undefined || result.sourceLatex === section.rawLatex) &&
        (result.revisions.length > 0 || result.critiques.length > 0)
      ) {
        set.add(section.id);
      }
    }
    return set;
  }, [scopeCache, sections]);

  const isBusy =
    isAnalyzingGlobal ||
    isRunningMathAudit ||
    isExtractingProfile ||
    isParsingRebuttal ||
    patchingRebuttalId !== null ||
    fixingMathIssueId !== null ||
    fixingCritiqueId !== null ||
    fixingMacroId !== null ||
    session.status === 'refereeing' ||
    session.status === 'rewriting';

  const hasBaselineDiff = session.rawLatexInput.trim() !== baselineLatex.trim();

  const updateCurrentScopeCache = (
    scopeKey: string,
    updater: (prev: ScopeAuditCache) => ScopeAuditCache
  ) => {
    setScopeCache((prev) => {
      const existing: ScopeAuditCache = prev[scopeKey] ?? {
        critiques: [],
        revisions: [],
        selectedCritiqueIds: [],
        acceptedIndices: [],
      };
      const next = updater(existing);
      return { ...prev, [scopeKey]: next };
    });
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((rule) => (rule.id === id ? { ...rule, enabled: !rule.enabled } : rule))
    );
  };

  const handleAddRule = (input: Omit<StyleRule, 'id' | 'enabled' | 'isCustom'>) => {
    const slug = input.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28);
    const id = `custom-${slug || 'rule'}-${Date.now().toString(36)}`;
    setRules((prev) => [
      ...prev,
      {
        id,
        category: input.category,
        label: input.label,
        description: input.description,
        enabled: true,
        isCustom: true,
      },
    ]);
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((rule) => rule.id !== id));
  };

  const handleResetRules = () => {
    setRules(DEFAULT_STYLE_RULES);
  };

  const appendSnapshotToActiveProject = (label: string, latexContent: string) => {
    const snap = makeSnapshot(label, latexContent);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProjectId
          ? { ...p, snapshots: [snap, ...p.snapshots].slice(0, 25) }
          : p
      )
    );
  };

  const resetFullPaperWorkspace = (
    nextLatex: string,
    nextJournal?: TargetJournal,
    nextConventions?: string,
    nextProject: LoadedLatexProject | null = null,
    nextBibtex?: string
  ) => {
    setErrorMessage(null);
    setNoticeMessage(null);
    setSession((prev) => ({
      conventionsNote: nextConventions ?? prev.conventionsNote,
      targetJournal: nextJournal ?? prev.targetJournal,
      rawLatexInput: nextLatex,
      critiques: [],
      revisions: [],
      status: 'idle',
    }));
    setBaselineLatex(nextLatex);
    setLoadedProject(nextProject);
    if (typeof nextBibtex === 'string') {
      setBibtexContent(nextBibtex);
    }
    setGlobalContext(null);
    setMathIssues([]);
    setScopeCache({});
    setActiveSectionId('full');
    setFocusedParagraph(null);
    setActiveTab('manuscript');
    appendSnapshotToActiveProject(
      nextProject ? `Imported ${nextProject.rootFile}` : lang === 'zh' ? '导入新稿件' : 'Loaded Manuscript',
      nextLatex
    );
  };

  const handleSelectProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target || target.id === activeProjectId) return;
    setActiveProjectId(target.id);
    setSession({
      conventionsNote: target.conventionsNote,
      targetJournal: target.targetJournal,
      rawLatexInput: target.rawLatexInput,
      critiques: [],
      revisions: [],
      status: 'idle',
    });
    setBaselineLatex(target.baselineLatex);
    setBibtexContent(target.bibtexContent || '');
    setLoadedProject(null);
    setGlobalContext(null);
    setMathIssues([]);
    setScopeCache(target.scopeAuditCache ?? {});
    setRawRefereeReport('');
    setRebuttalItems([]);
    setActiveSectionId(target.lastSectionId ?? 'full');
    setFocusedParagraph(null);
    setErrorMessage(null);
    setNoticeMessage(
      lang === 'zh' ? `已切换至论文项目「${target.title}」。` : `Switched to paper project "${target.title}".`
    );
  };

  const handleCreateProject = () => {
    const idx = projects.length + 1;
    const title = lang === 'zh' ? `新论文草稿 ${idx}` : `Untitled Paper ${idx}`;
    const newProj: PaperProject = {
      id: `proj-${Date.now().toString(36)}`,
      title,
      targetJournal: 'Physical Review D (PRD)',
      conventionsNote: '(-,+,+,+), 8\\pi G_N = 1',
      rawLatexInput: '',
      baselineLatex: '',
      bibtexContent: '',
      snapshots: [],
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setSession({
      conventionsNote: newProj.conventionsNote,
      targetJournal: newProj.targetJournal,
      rawLatexInput: '',
      critiques: [],
      revisions: [],
      status: 'idle',
    });
    setBaselineLatex('');
    setBibtexContent('');
    setLoadedProject(null);
    setGlobalContext(null);
    setMathIssues([]);
    setScopeCache({});
    setRawRefereeReport('');
    setRebuttalItems([]);
    setFocusedParagraph(null);
    setErrorMessage(null);
    setNoticeMessage(null);
    setActiveSectionId('full');
    setActiveTab('manuscript');
  };

  const handleRenameProject = (projectId: string, nextTitle: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, title: nextTitle } : p))
    );
  };

  const handleDeleteProject = (projectId: string) => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== projectId);
    setProjects(remaining);
    if (activeProjectId === projectId && remaining[0]) {
      const next = remaining[0];
      setActiveProjectId(next.id);
      setSession({
        conventionsNote: next.conventionsNote,
        targetJournal: next.targetJournal,
        rawLatexInput: next.rawLatexInput,
        critiques: [],
        revisions: [],
        status: 'idle',
      });
      setBaselineLatex(next.baselineLatex);
      setBibtexContent(next.bibtexContent || '');
      setLoadedProject(null);
      setGlobalContext(null);
      setMathIssues([]);
      setScopeCache(next.scopeAuditCache ?? {});
      setRawRefereeReport('');
      setRebuttalItems([]);
      setFocusedParagraph(null);
      setActiveSectionId(next.lastSectionId ?? 'full');
      setErrorMessage(null);
      setNoticeMessage(
        lang === 'zh'
          ? `已删除项目并切换至「${next.title}」。`
          : `Deleted project and switched to "${next.title}".`
      );
    }
  };

  const handleLoadSample = (sample: SampleManuscript) => {
    resetFullPaperWorkspace(sample.latex, sample.targetJournal, sample.conventionsNote, null, '');
  };

  const handleImportFullTex = (
    fullText: string,
    projectMeta: LoadedLatexProject | null = null,
    extractedBibtex?: string
  ) => {
    resetFullPaperWorkspace(fullText, undefined, undefined, projectMeta, extractedBibtex);
    if (projectMeta) {
      setNoticeMessage(
        t.banner.zipLoadedNotice(
          projectMeta.rootFile,
          projectMeta.includedFiles.length,
          projectMeta.bibKeyCount
        )
      );
    }
  };

  const handleResetBaseline = () => {
    setBaselineLatex(session.rawLatexInput);
    setNoticeMessage(t.banner.baselineResetNotice);
  };

  const handleActiveScopeLatexChange = (nextText: string) => {
    if (activeSection) {
      const updatedFull = replaceSectionInDocument(sections, activeSection.id, nextText);
      setSession((prev) => ({ ...prev, rawLatexInput: updatedFull }));
    } else {
      setSession((prev) => ({ ...prev, rawLatexInput: nextText }));
    }
  };

  // Agent 0: Whole-Paper Context Extraction & Macro Audit
  const handleRunGlobalAudit = async () => {
    if (sections.length === 0 || isBusy) return;
    setErrorMessage(null);
    setNoticeMessage(null);
    setIsAnalyzingGlobal(true);
    setActiveTab('global');

    try {
      const res = await fetch('/api/audit/global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sections: sections.map((s) => ({
            index: s.index,
            kind: s.kind,
            title: s.title,
            rawLatex: s.rawLatex,
          })),
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          uiLanguage: lang,
          providerConfig,
        }),
      });

      const data = await safeReadJson<{
        globalContext?: GlobalPaperContext;
        error?: string;
      }>(res);

      if (!res.ok || !data.globalContext) {
        throw new Error(data.error || 'Agent 0 failed to analyze the full paper.');
      }

      setGlobalContext(data.globalContext);
      setNoticeMessage(
        t.banner.globalReadyNotice(
          data.globalContext.macroIssues.length,
          data.globalContext.symbolGlossary.length
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Whole-paper analysis failed.';
      setErrorMessage(msg);
    } finally {
      setIsAnalyzingGlobal(false);
    }
  };

  // Agent 2: Context-Aware Precision Rewriter (full scope)
  const runRewriteAgent = async (
    scopeKey: string,
    scopeTitle: string,
    scopeLatex: string,
    currentParagraphs: string[],
    critiquesToApply: RefereeCritique[],
    navigateToDiff = true
  ): Promise<RevisionBlock[]> => {
    setSession((prev) => ({ ...prev, status: 'rewriting' }));
    setErrorMessage(null);

    const lockedTokens = getLockedTokens(scopeLatex);
    const rewriteRes = await fetch('/api/audit/rewrite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paragraphs: currentParagraphs,
        critiques: critiquesToApply,
        conventionsNote: session.conventionsNote,
        targetJournal: session.targetJournal,
        rules,
        lockedTokens,
        uiLanguage: lang,
        globalContext: globalContext ?? undefined,
        styleProfile: styleProfile?.enabled ? styleProfile : undefined,
        activeSectionTitle: scopeTitle,
        providerConfig,
      }),
    });

    const rewriteData = await safeReadJson<{
      revisions?: RevisionBlock[];
      error?: string;
    }>(rewriteRes);

    if (!rewriteRes.ok || !Array.isArray(rewriteData.revisions)) {
      throw new Error(rewriteData.error || 'Rewriter agent failed to produce revisions.');
    }

    const revisions = rewriteData.revisions;
    setSession((prev) => ({
      ...prev,
      revisions,
      status: 'done',
    }));
    updateCurrentScopeCache(scopeKey, (prev) => ({
      ...prev,
      sourceLatex: scopeLatex,
      critiques: prev.sourceLatex === scopeLatex ? prev.critiques : [],
      selectedCritiqueIds: prev.sourceLatex === scopeLatex ? prev.selectedCritiqueIds : [],
      revisions,
      acceptedIndices: revisions.map((r) => r.paragraphIndex),
    }));
    if (navigateToDiff) {
      setActiveTab('diff');
    }
    return revisions;
  };

  // One-click surgical Agent 2 fix for ONE specific RefereeCritique (fast, touches only that paragraph)
  const handleFixSingleCritique = async (critique: RefereeCritique) => {
    if (isBusy) return;
    const targetIdx = critique.paragraphIndex;
    const targetParagraph = activeParagraphs[targetIdx];
    if (!targetParagraph) return;

    setErrorMessage(null);
    setNoticeMessage(null);
    setFixingCritiqueId(critique.id);
    setSession((prev) => ({ ...prev, status: 'rewriting' }));

    try {
      const remappedCritique: RefereeCritique = {
        ...critique,
        paragraphIndex: 0,
      };
      const lockedTokens = getLockedTokens(targetParagraph);

      const rewriteRes = await fetch('/api/audit/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraphs: [targetParagraph],
          critiques: [remappedCritique],
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          rules,
          lockedTokens,
          uiLanguage: lang,
          globalContext: globalContext ?? undefined,
          styleProfile: styleProfile?.enabled ? styleProfile : undefined,
          activeSectionTitle: activeScopeTitle,
          providerConfig,
        }),
      });

      const rewriteData = await safeReadJson<{
        revisions?: RevisionBlock[];
        error?: string;
      }>(rewriteRes);

      if (!rewriteRes.ok || !Array.isArray(rewriteData.revisions) || !rewriteData.revisions[0]) {
        throw new Error(rewriteData.error || 'Rewriter agent failed to fix this critique.');
      }

      const fixedBlock: RevisionBlock = {
        ...rewriteData.revisions[0],
        paragraphIndex: targetIdx,
        originalLatex: targetParagraph,
      };

      // Merge into existing scope revisions (preserving other paragraphs untouched)
      updateCurrentScopeCache(effectiveScopeKey, (prev) => {
        const baseRevisions: RevisionBlock[] =
          prev.revisions.length === activeParagraphs.length
            ? [...prev.revisions]
            : activeParagraphs.map((orig, idx) => ({
                paragraphIndex: idx,
                originalLatex: orig,
                revisedLatex: orig,
                rationale:
                  lang === 'zh'
                    ? '未选中修改，保持原文不变。'
                    : 'Not targeted in this single-issue fix; original preserved.',
                appliedRuleIds: [],
              }));
        baseRevisions[targetIdx] = fixedBlock;
        const acceptedSet = new Set(prev.acceptedIndices);
        acceptedSet.add(targetIdx);
        return {
          ...prev,
          revisions: baseRevisions,
          acceptedIndices: Array.from(acceptedSet),
        };
      });

      setSession((prev) => ({ ...prev, status: 'done' }));
      setNoticeMessage(t.banner.singleFixReadyNotice(targetIdx + 1));
      setFocusedParagraph(targetIdx);
      setActiveTab('diff');
      setTimeout(() => {
        const el = document.getElementById(`revision-paragraph-${targetIdx}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fix critique.';
      setErrorMessage(msg);
      setSession((prev) => ({
        ...prev,
        status: activeRevisions.length > 0 ? 'done' : 'idle',
      }));
    } finally {
      setFixingCritiqueId(null);
    }
  };

  const mapMacroIssueToCritique = (issue: GlobalIssue): RefereeCritique => ({
    id: issue.id,
    paragraphIndex: 0,
    severity:
      issue.category === 'Symbol / Convention Drift'
        ? 'Notation / Convention'
        : 'Critical Logic',
    quote: `[Cross-Section Macro Issue: ${issue.category}]`,
    diagnosis: issue.diagnosis,
    suggestedFix: issue.suggestedFix,
  });

  // One-click Agent 2 fix for ONE specific Global Macro Issue on its affected section
  const handleFixMacroIssue = async (issue: GlobalIssue, targetSectionId: string) => {
    if (isBusy) return;
    const targetSec = sections.find((s) => s.id === targetSectionId);
    if (!targetSec) return;

    const secParagraphs = splitLatexParagraphs(targetSec.rawLatex);
    if (secParagraphs.length === 0) return;

    setErrorMessage(null);
    setNoticeMessage(null);
    setFixingMacroId(issue.id);
    setActiveSectionId(targetSec.id);

    try {
      const syntheticCritique = mapMacroIssueToCritique(issue);
      // Apply macro directive across every paragraph in the affected section so Agent 2 edits whichever paragraph needs fixing
      const directives: RefereeCritique[] = secParagraphs.map((_, idx) => ({
        ...syntheticCritique,
        id: `${issue.id}-p${idx}`,
        paragraphIndex: idx,
      }));

      await runRewriteAgent(
        targetSec.id,
        targetSec.title,
        targetSec.rawLatex,
        secParagraphs,
        directives,
        true
      );
      setNoticeMessage(t.banner.macroFixReadyNotice(targetSec.title));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to fix macro issue.';
      setErrorMessage(msg);
      setSession((prev) => ({ ...prev, status: 'idle' }));
    } finally {
      setFixingMacroId(null);
    }
  };

  // One-click batch Agent 2 fix for ALL Global Macro Issues grouped by affected section
  const handleFixAllMacroIssues = async () => {
    if (isBusy || !globalContext || globalContext.macroIssues.length === 0) return;

    setErrorMessage(null);
    setNoticeMessage(null);
    setFixingMacroId('all');

    try {
      // Group macro issues by target section ID
      const issuesBySection = new Map<string, GlobalIssue[]>();
      for (const issue of globalContext.macroIssues) {
        let matchedSec = sections.find((s) =>
          issue.affectedSections.some((name) => {
            const lower = name.toLowerCase();
            return (
              s.title.toLowerCase() === lower ||
              s.title.toLowerCase().includes(lower) ||
              lower.includes(s.title.toLowerCase()) ||
              (s.kind === 'abstract' &&
                (lower.includes('abstract') || lower.includes('摘要')))
            );
          })
        );
        if (!matchedSec) matchedSec = sections[0];
        if (!matchedSec) continue;
        const list = issuesBySection.get(matchedSec.id) ?? [];
        list.push(issue);
        issuesBySection.set(matchedSec.id, list);
      }

      let firstFixedSectionId: string | null = null;
      let fixedCount = 0;

      for (const [secId, secIssues] of issuesBySection.entries()) {
        const targetSec = sections.find((s) => s.id === secId);
        if (!targetSec) continue;
        const secParagraphs = splitLatexParagraphs(targetSec.rawLatex);
        if (secParagraphs.length === 0) continue;

        const directives: RefereeCritique[] = [];
        for (const issue of secIssues) {
          const base = mapMacroIssueToCritique(issue);
          secParagraphs.forEach((_, pIdx) => {
            directives.push({
              ...base,
              id: `${issue.id}-p${pIdx}`,
              paragraphIndex: pIdx,
            });
          });
        }

        await runRewriteAgent(
          targetSec.id,
          targetSec.title,
          targetSec.rawLatex,
          secParagraphs,
          directives,
          false
        );

        if (!firstFixedSectionId) firstFixedSectionId = targetSec.id;
        fixedCount++;
      }

      if (firstFixedSectionId) {
        setActiveSectionId(firstFixedSectionId);
        setActiveTab('diff');
        setNoticeMessage(t.banner.macroBatchReadyNotice(fixedCount));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Batch macro fix failed.';
      setErrorMessage(msg);
      setSession((prev) => ({ ...prev, status: 'idle' }));
    } finally {
      setFixingMacroId(null);
    }
  };

  // Agent 1 -> Agent 2 Context-Aware Pipeline on Active Scope (or Explicit Section)
  const runAuditForScope = async (targetScopeId: string | 'full') => {
    const targetSec =
      targetScopeId === 'full'
        ? null
        : sections.find((s) => s.id === targetScopeId) ?? null;
    const scopeKey = targetSec ? targetSec.id : 'full';
    const scopeTitle = targetSec ? targetSec.title : t.rail.fullPaperScope;
    const scopeLatex = targetSec ? targetSec.rawLatex : session.rawLatexInput;
    const scopeParagraphs = splitLatexParagraphs(scopeLatex);

    if (scopeParagraphs.length === 0 || isBusy) return;

    setActiveSectionId(scopeKey);
    setErrorMessage(null);
    setNoticeMessage(null);
    setFocusedParagraph(null);
    setSession((prev) => ({
      ...prev,
      status: 'refereeing',
      critiques: [],
      revisions: [],
    }));
    setActiveTab('referee');

    try {
      const refRes = await fetch('/api/audit/referee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraphs: scopeParagraphs,
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          rules,
          uiLanguage: lang,
          globalContext: globalContext ?? undefined,
          styleProfile: styleProfile?.enabled ? styleProfile : undefined,
          activeSectionTitle: scopeTitle,
          providerConfig,
        }),
      });

      const refData = await safeReadJson<{
        critiques?: RefereeCritique[];
        error?: string;
      }>(refRes);

      if (!refRes.ok || !Array.isArray(refData.critiques)) {
        throw new Error(refData.error || 'Referee agent failed to complete the audit.');
      }

      const critiques = refData.critiques;
      const allIds = critiques.map((c) => c.id);
      setSession((prev) => ({
        ...prev,
        critiques,
        status: 'rewriting',
      }));
      updateCurrentScopeCache(scopeKey, () => ({
        sourceLatex: scopeLatex,
        critiques,
        revisions: [],
        selectedCritiqueIds: allIds,
        acceptedIndices: [],
      }));

      await runRewriteAgent(scopeKey, scopeTitle, scopeLatex, scopeParagraphs, critiques);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Audit pipeline failed unexpectedly.';
      setErrorMessage(msg);
      setSession((prev) => ({
        ...prev,
        status: activeRevisions.length > 0 ? 'done' : 'idle',
      }));
    }
  };

  const handleRunFullAudit = () => {
    void runAuditForScope(effectiveScopeKey);
  };

  const handleRunRewriterOnly = async () => {
    if (activeParagraphs.length === 0 || isBusy) return;
    const chosenCritiques = activeCritiques.filter((c) => selectedCritiqueIds.has(c.id));
    setNoticeMessage(null);
    setActiveTab('diff');
    try {
      await runRewriteAgent(
        effectiveScopeKey,
        activeScopeTitle,
        activeScopeLatex,
        activeParagraphs,
        chosenCritiques
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Rewriter agent failed unexpectedly.';
      setErrorMessage(msg);
      setSession((prev) => ({
        ...prev,
        status: activeRevisions.length > 0 ? 'done' : 'idle',
      }));
    }
  };

  const handleToggleCritique = (id: string) => {
    updateCurrentScopeCache(effectiveScopeKey, (prev) => {
      const next = new Set(prev.selectedCritiqueIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, selectedCritiqueIds: Array.from(next) };
    });
  };

  const handleSelectAllCritiques = (selectAll: boolean) => {
    updateCurrentScopeCache(effectiveScopeKey, (prev) => ({
      ...prev,
      selectedCritiqueIds: selectAll ? prev.critiques.map((c) => c.id) : [],
    }));
  };

  const handleToggleAccept = (paragraphIndex: number) => {
    updateCurrentScopeCache(effectiveScopeKey, (prev) => {
      const next = new Set(prev.acceptedIndices);
      if (next.has(paragraphIndex)) next.delete(paragraphIndex);
      else next.add(paragraphIndex);
      return { ...prev, acceptedIndices: Array.from(next) };
    });
  };

  const handleAcceptAll = (accept: boolean) => {
    updateCurrentScopeCache(effectiveScopeKey, (prev) => ({
      ...prev,
      acceptedIndices: accept ? prev.revisions.map((r) => r.paragraphIndex) : [],
    }));
  };

  const handleUpdateRevisedLatex = (paragraphIndex: number, nextLatex: string) => {
    updateCurrentScopeCache(effectiveScopeKey, (prev) => ({
      ...prev,
      revisions: prev.revisions.map((rev) =>
        rev.paragraphIndex === paragraphIndex
          ? { ...rev, revisedLatex: nextLatex }
          : rev
      ),
    }));
  };

  const assembleFullPaperWithActiveRevisions = (): string => {
    if (activeRevisions.length === 0) return session.rawLatexInput;
    const mergedScope = activeRevisions
      .map((rev) =>
        acceptedIndices.has(rev.paragraphIndex) ? rev.revisedLatex : rev.originalLatex
      )
      .join('\n\n');

    if (activeSection) {
      return replaceSectionInDocument(sections, activeSection.id, mergedScope);
    }
    return mergedScope;
  };

  const handleDownloadFullTex = () => {
    const fullMerged = assembleFullPaperWithActiveRevisions();
    const blob = new Blob([fullMerged], { type: 'application/x-tex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'physrefine-full-paper.tex';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRedlineTex = () => {
    const fullMerged = assembleFullPaperWithActiveRevisions();
    const redlineTex = generateLatexdiffTex(baselineLatex, fullMerged);
    const blob = new Blob([redlineTex], { type: 'application/x-tex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'physrefine-redline-latexdiff.tex';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const requestMicroEdit = async (
    paragraphLatex: string,
    instruction: string,
    selection?: { start: number; end: number },
    signal?: AbortSignal
  ): Promise<MicroEditResult> => {
    const editableLatex = selection
      ? paragraphLatex.slice(selection.start, selection.end)
      : paragraphLatex;
    const res = await fetch('/api/audit/micro-edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        paragraphLatex,
        selection,
        instruction,
        conventionsNote: session.conventionsNote,
        targetJournal: session.targetJournal,
        lockedTokens: getLockedTokens(editableLatex),
        uiLanguage: lang,
        globalContext: globalContext ?? undefined,
        styleProfile: styleProfile?.enabled ? styleProfile : undefined,
        activeSectionTitle: activeScopeTitle,
        providerConfig,
      }),
    });
    const data = await safeReadJson<{
      revisedLatex?: string;
      replacementLatex?: string;
      rationale?: string;
      error?: string;
    }>(res);
    const revisedLatex = selection ? data.replacementLatex : data.revisedLatex;
    if (!res.ok || typeof revisedLatex !== 'string') {
      throw new Error(data.error || t.manuscript.microEditFailed);
    }
    return { revisedLatex, rationale: data.rationale || '' };
  };

  const handleRunParagraphMicroEdit = async (paragraphIndex: number, instruction: string) => {
    const paragraph = activeParagraphs[paragraphIndex];
    if (!paragraph) throw new Error(t.manuscript.microEditStale);
    return requestMicroEdit(paragraph, instruction);
  };

  const handleRunSelectionMicroEdit = async (
    selection: LatexSelection,
    instruction: string,
    signal: AbortSignal
  ) => {
    const scope = normalizeLatexNewlines(activeScopeLatex);
    if (scope.slice(selection.start, selection.end) !== selection.latex) {
      throw new Error(t.manuscript.microEditStale);
    }
    const contextStart = Math.max(0, selection.start - 1000);
    const contextEnd = Math.min(scope.length, selection.end + 1000);
    return requestMicroEdit(
      scope.slice(contextStart, contextEnd),
      instruction,
      { start: selection.start - contextStart, end: selection.end - contextStart },
      signal
    );
  };

  const commitMicroEdit = (nextFull: string, snapshotLabel: string, notice: string) => {
    setSession((prev) => ({ ...prev, rawLatexInput: nextFull }));
    setScopeCache((prev) => {
      const next = { ...prev };
      delete next[effectiveScopeKey];
      delete next.full;
      return next;
    });
    appendSnapshotToActiveProject(snapshotLabel, nextFull);
    setNoticeMessage(notice);
  };

  const handleApplyParagraphMicroEdit = (paragraphIndex: number, nextParagraphLatex: string) => {
    const updatedParagraphs = activeParagraphs.map((p, idx) =>
      idx === paragraphIndex ? nextParagraphLatex.trim() : p
    );
    const nextScope = updatedParagraphs.join('\n\n');
    const nextFull = activeSection
      ? replaceSectionInDocument(sections, activeSection.id, nextScope)
      : nextScope;
    commitMicroEdit(
      nextFull,
      lang === 'zh'
        ? `段落微调 P${paragraphIndex + 1} (${activeScopeTitle})`
        : `Paragraph Micro-Edit P${paragraphIndex + 1} (${activeScopeTitle})`,
      t.banner.microEditAppliedNotice(paragraphIndex + 1)
    );
  };

  const handleApplySelectionMicroEdit = (selection: LatexSelection, replacement: string) => {
    const full = session.rawLatexInput;
    const scopeStart = activeSection?.sourceStart ?? 0;
    const start = originalLatexOffset(full, scopeStart + selection.start);
    const end = originalLatexOffset(full, scopeStart + selection.end);
    if (
      normalizeLatexNewlines(activeScopeLatex).slice(selection.start, selection.end) !== selection.latex ||
      normalizeLatexNewlines(full.slice(start, end)) !== selection.latex
    ) {
      return false;
    }
    const nextFull = full.slice(0, start) + replacement + full.slice(end);
    commitMicroEdit(
      nextFull,
      `${t.manuscript.selectionEditTitle} (${activeScopeTitle})`,
      t.banner.selectionEditAppliedNotice
    );
    return true;
  };

  // Feature: Read-Only Physics Equation Dimensional, Tensor Index & Sign Audit
  const handleRunMathAudit = async () => {
    const allParagraphs = splitLatexParagraphs(session.rawLatexInput);
    if (isBusy || allParagraphs.length === 0) return;
    setErrorMessage(null);
    setNoticeMessage(null);
    setIsRunningMathAudit(true);
    try {
      const res = await fetch('/api/audit/physics-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraphs: allParagraphs,
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          uiLanguage: lang,
          globalContext: globalContext ?? undefined,
          providerConfig,
        }),
      });
      const data = await safeReadJson<{
        issues?: PhysicsEquationIssue[];
        error?: string;
      }>(res);
      if (!res.ok || !Array.isArray(data.issues)) {
        throw new Error(data.error || 'Equation sanity check failed.');
      }
      setMathIssues(data.issues);
      setNoticeMessage(
        lang === 'zh'
          ? `公式只读核查完成：共发现 ${data.issues.length} 处需复核的量纲、指标或符号项。`
          : `Read-only equation check complete: ${data.issues.length} items flagged for verification.`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Equation sanity check failed.');
    } finally {
      setIsRunningMathAudit(false);
    }
  };

  const handleFixMathIssue = async (issue: PhysicsEquationIssue) => {
    const allParagraphs = splitLatexParagraphs(session.rawLatexInput);
    const targetPara = allParagraphs[issue.paragraphIndex];
    if (isBusy || !targetPara) return;

    setErrorMessage(null);
    setNoticeMessage(null);
    setFixingMathIssueId(issue.id);
    setActiveSectionId('full');
    setSession((prev) => ({ ...prev, status: 'rewriting' }));

    try {
      const synthetic: RefereeCritique = {
        id: issue.id,
        paragraphIndex: 0,
        severity: 'Notation / Convention',
        quote: issue.equationSnippet || issue.equationLabel,
        diagnosis: `[${issue.category}] ${issue.diagnosis}`,
        suggestedFix: issue.suggestedFix,
      };
      const res = await fetch('/api/audit/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paragraphs: [targetPara],
          critiques: [synthetic],
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          rules,
          lockedTokens: getLockedTokens(targetPara),
          uiLanguage: lang,
          globalContext: globalContext ?? undefined,
          styleProfile: styleProfile?.enabled ? styleProfile : undefined,
          activeSectionTitle: t.rail.fullPaperScope,
          providerConfig,
        }),
      });
      const data = await safeReadJson<{ revisions?: RevisionBlock[]; error?: string }>(res);
      if (!res.ok || !Array.isArray(data.revisions) || !data.revisions[0]) {
        throw new Error(data.error || 'Failed to fix equation issue.');
      }

      const fixedBlock: RevisionBlock = {
        ...data.revisions[0],
        paragraphIndex: issue.paragraphIndex,
        originalLatex: targetPara,
      };

      updateCurrentScopeCache('full', (prev) => {
        const baseRevisions: RevisionBlock[] =
          prev.revisions.length === allParagraphs.length
            ? [...prev.revisions]
            : allParagraphs.map((orig, idx) => ({
                paragraphIndex: idx,
                originalLatex: orig,
                revisedLatex: orig,
                rationale:
                  lang === 'zh'
                    ? '未选中修改，保持原文不变。'
                    : 'Unchanged in this targeted math fix.',
                appliedRuleIds: [],
              }));
        baseRevisions[issue.paragraphIndex] = fixedBlock;
        const acceptedSet = new Set(prev.acceptedIndices);
        acceptedSet.add(issue.paragraphIndex);
        return {
          ...prev,
          revisions: baseRevisions,
          acceptedIndices: Array.from(acceptedSet),
        };
      });

      setSession((prev) => ({ ...prev, status: 'done' }));
      setFocusedParagraph(issue.paragraphIndex);
      setActiveTab('diff');
      setNoticeMessage(
        lang === 'zh'
          ? `已针对 ${issue.equationLabel} 生成公式核正补丁，请在下方核对后合并。`
          : `Generated targeted math fix for ${issue.equationLabel}. Review the diff before merging.`
      );
      setTimeout(() => {
        const el = document.getElementById(`revision-paragraph-${issue.paragraphIndex}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to fix equation issue.');
      setSession((prev) => ({
        ...prev,
        status: activeRevisions.length > 0 ? 'done' : 'idle',
      }));
    } finally {
      setFixingMathIssueId(null);
    }
  };

  // Feature: Personal / Research Group Style Profile Extraction
  const handleExtractStyleProfile = async (profileName: string, sampleLatex: string) => {
    if (isBusy) return;
    setErrorMessage(null);
    setNoticeMessage(null);
    setIsExtractingProfile(true);
    try {
      const res = await fetch('/api/style-profile/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileName,
          sampleLatex,
          uiLanguage: lang,
          providerConfig,
        }),
      });
      const data = await safeReadJson<{ profile?: AuthorStyleProfile; error?: string }>(res);
      if (!res.ok || !data.profile) {
        throw new Error(data.error || 'Failed to extract author style profile.');
      }
      setStyleProfile(data.profile);
      setNoticeMessage(
        lang === 'zh'
          ? `已提炼并激活风格档案「${data.profile.name}」，后续改写将贴合你的学术表达习惯。`
          : `Extracted and activated style profile "${data.profile.name}".`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Style extraction failed.');
    } finally {
      setIsExtractingProfile(false);
    }
  };

  // Feature 1: Real Referee Rebuttal Parser & Section Patching
  const handleParseRebuttal = async () => {
    if (isBusy || rawRefereeReport.trim().length === 0) return;
    setErrorMessage(null);
    setNoticeMessage(null);
    setIsParsingRebuttal(true);

    try {
      const res = await fetch('/api/rebuttal/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refereeReportText: rawRefereeReport,
          sections: sections.map((s) => ({
            index: s.index,
            kind: s.kind,
            title: s.title,
            rawLatex: s.rawLatex,
          })),
          conventionsNote: session.conventionsNote,
          targetJournal: session.targetJournal,
          uiLanguage: lang,
          globalContext: globalContext ?? undefined,
          providerConfig,
        }),
      });
      const data = await safeReadJson<{
        items?: RebuttalItem[];
        error?: string;
      }>(res);
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || 'Failed to parse referee report.');
      }
      setRebuttalItems(data.items);
      setNoticeMessage(t.banner.rebuttalParsedNotice(data.items.length));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse referee report.';
      setErrorMessage(msg);
    } finally {
      setIsParsingRebuttal(false);
    }
  };

  const handlePatchRebuttalItem = async (item: RebuttalItem, targetSectionId: string) => {
    if (isBusy) return;
    const targetSec = sections.find((s) => s.id === targetSectionId) ?? sections[0];
    if (!targetSec) return;
    const secParagraphs = splitLatexParagraphs(targetSec.rawLatex);
    if (secParagraphs.length === 0) return;

    setErrorMessage(null);
    setNoticeMessage(null);
    setPatchingRebuttalId(item.id);
    setActiveSectionId(targetSec.id);

    try {
      const directives: RefereeCritique[] = secParagraphs.map((_, idx) => ({
        id: `${item.id}-p${idx}`,
        paragraphIndex: idx,
        severity:
          item.priority === 'Major'
            ? 'Critical Logic'
            : item.priority === 'Minor'
            ? 'Notation / Convention'
            : 'Style / Fluff',
        quote: `[${item.refereeLabel} · ${item.priority}] ${item.originalComment.slice(0, 180)}`,
        diagnosis: item.actionPlan,
        suggestedFix: item.suggestedLatexDirective,
      }));

      const revisions = await runRewriteAgent(
        targetSec.id,
        targetSec.title,
        targetSec.rawLatex,
        secParagraphs,
        directives,
        true
      );

      const touchedIdx = revisions.findIndex(
        (r) => r.originalLatex.trim() !== r.revisedLatex.trim()
      );
      const locationStr =
        touchedIdx >= 0 ? `${targetSec.title}, P${touchedIdx + 1}` : targetSec.title;

      setRebuttalItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                status: 'patched',
                patchedSectionId: targetSec.id,
                patchedLocation: locationStr,
              }
            : it
        )
      );
      setNoticeMessage(t.banner.rebuttalPatchedNotice(item.id, targetSec.title));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate rebuttal patch.';
      setErrorMessage(msg);
      setSession((prev) => ({ ...prev, status: 'idle' }));
    } finally {
      setPatchingRebuttalId(null);
    }
  };

  const handleUpdateRebuttalResponse = (id: string, nextResponse: string) => {
    setRebuttalItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, draftResponse: nextResponse } : it))
    );
  };

  const handleToggleResolveRebuttal = (id: string) => {
    setRebuttalItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              status: it.status === 'resolved' ? (it.patchedSectionId ? 'patched' : 'open') : 'resolved',
            }
          : it
      )
    );
  };

  const handleApplyToManuscript = () => {
    if (activeRevisions.length === 0) return;
    const acceptedCount = acceptedIndices.size;
    const fullMerged = assembleFullPaperWithActiveRevisions();

    setSession((prev) => ({
      ...prev,
      rawLatexInput: fullMerged,
      critiques: [],
      revisions: [],
      status: 'idle',
    }));
    updateCurrentScopeCache(effectiveScopeKey, () => ({
      critiques: [],
      revisions: [],
      selectedCritiqueIds: [],
      acceptedIndices: [],
    }));
    setFocusedParagraph(null);
    setActiveTab('manuscript');
    appendSnapshotToActiveProject(
      lang === 'zh'
        ? `合并修订 · ${activeScopeTitle} (${acceptedCount} 段)`
        : `Merged ${acceptedCount} revisions · ${activeScopeTitle}`,
      fullMerged
    );
    setNoticeMessage(t.banner.appliedNotice(acceptedCount, activeScopeTitle));
  };

  const handleJumpToDiffParagraph = (paragraphIndex: number) => {
    setFocusedParagraph(paragraphIndex);
    setActiveTab('diff');
    setTimeout(() => {
      const el = document.getElementById(`revision-paragraph-${paragraphIndex}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const primaryCtaLabel = isAnalyzingGlobal
    ? t.cta.indexing
    : session.status === 'refereeing'
    ? t.cta.refereeing
    : session.status === 'rewriting'
    ? t.cta.rewriting
    : activeSection
    ? t.cta.runAuditSection
    : t.cta.runAuditPaper;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#37352F]">
      {/* Top Bar Contract: 1-row, 3-zone header separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#ECECE9] px-5 h-12 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('manuscript')}
          className="font-serif text-[17px] font-bold tracking-tight text-[#37352F] whitespace-nowrap shrink-0 hover:opacity-75 transition-opacity"
        >
          PhysRefine
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          className="flex items-center gap-5 overflow-x-auto h-full"
          aria-label="Primary workspace navigation"
        >
          {(
            [
              { id: 'manuscript', label: t.nav.manuscript },
              {
                id: 'global',
                label:
                  globalContext && globalContext.macroIssues.length > 0
                    ? `${t.nav.global} (${globalContext.macroIssues.length})`
                    : t.nav.global,
              },
              {
                id: 'checks',
                label:
                  mathIssues.length > 0
                    ? `${t.nav.checks} (${mathIssues.length})`
                    : t.nav.checks,
              },
              {
                id: 'referee',
                label:
                  activeCritiques.length > 0
                    ? `${t.nav.referee} (${activeCritiques.length})`
                    : t.nav.referee,
              },
              {
                id: 'rebuttal',
                label:
                  rebuttalItems.length > 0
                    ? `${t.nav.rebuttal} (${rebuttalItems.length})`
                    : t.nav.rebuttal,
              },
              {
                id: 'diff',
                label:
                  activeRevisions.length > 0
                    ? `${t.nav.diff} (${activeRevisions.length})`
                    : t.nav.diff,
              },
              { id: 'rules', label: t.nav.rules },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full inline-flex items-center text-[13px] border-b-[1.5px] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-[#37352F] text-[#37352F] font-medium'
                    : 'border-transparent text-[#787774] hover:text-[#37352F]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={isBusy || activeParagraphs.length === 0}
            onClick={handleRunFullAudit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3 h-3" />
            )}
            {primaryCtaLabel}
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Left Control Column + Flex-1 Stage */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <LeftRail
          lang={lang}
          onLanguageChange={setLang}
          projects={projects}
          activeProjectId={activeProjectId}
          snapshotCount={activeProject?.snapshots.length ?? 0}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          onOpenSnapshots={() => setShowSnapshotsModal(true)}
          providerConfig={providerConfig}
          onProviderConfigChange={setProviderConfig}
          providerStatuses={providerStatuses}
          isCheckingProviders={isCheckingProviders}
          onRefreshProviders={() => void refreshProviders(true)}
          sections={sections}
          activeSectionId={effectiveScopeKey}
          onSelectSection={(secId) => {
            setActiveSectionId(secId);
            setFocusedParagraph(null);
            if (activeTab === 'global' || activeTab === 'rules' || activeTab === 'checks') {
              setActiveTab('manuscript');
            }
          }}
          auditedSectionIds={auditedSectionIds}
          globalContext={globalContext}
          onRunGlobalAudit={() => void handleRunGlobalAudit()}
          targetJournal={session.targetJournal}
          onJournalChange={(journal: TargetJournal) =>
            setSession((prev) => ({ ...prev, targetJournal: journal }))
          }
          conventionsNote={session.conventionsNote}
          onConventionsChange={(note: string) =>
            setSession((prev) => ({ ...prev, conventionsNote: note }))
          }
          rules={rules}
          onToggleRule={handleToggleRule}
          onOpenRulesView={() => setActiveTab('rules')}
          inventory={activeInventory}
          disabled={isBusy}
        />

        <main className="flex-1 min-w-0 flex flex-col bg-white">
          {/* Pipeline Progress / Error / Notice Strip */}
          {errorMessage && (
            <div
              role="alert"
              className="mx-6 lg:mx-10 mt-4 px-3.5 py-2.5 rounded-[5px] border border-[#F3D1D1] bg-[#FBE4E4]/65 flex items-start justify-between gap-3 text-[13px] text-[#7D2622]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#D44C47] mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-[#9B5551] hover:text-[#7D2622] p-0.5 rounded hover:bg-[#F5D6D6]"
                aria-label={t.banner.dismissError}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {noticeMessage && (
            <div className="mx-6 lg:mx-10 mt-4 px-3.5 py-2.5 rounded-[5px] border border-[#D8E7D6] bg-[#EDF3EC] flex items-center justify-between gap-3 text-[13px] text-[#245337]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2E7D4B] shrink-0" />
                <span>{noticeMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setNoticeMessage(null)}
                className="text-[#567C63] hover:text-[#245337] p-0.5 rounded hover:bg-[#DCE9DA]"
                aria-label={t.banner.dismissNotice}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isBusy && (
            <div className="mx-6 lg:mx-10 mt-4 px-3.5 py-2 rounded-[5px] border border-[#E8E8E5] bg-[#F7F7F5] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#37352F]">
              <div className="flex items-center gap-2 font-medium">
                <Loader2 className="w-3.5 h-3.5 text-[#2383E2] animate-spin" />
                <span>
                  {isAnalyzingGlobal
                    ? t.banner.step0
                    : isRunningMathAudit
                    ? lang === 'zh'
                      ? '正在执行只读公式量纲、张量指标与度规正负号核查...'
                      : 'Running read-only equation dimensional, tensor index & sign verification...'
                    : isExtractingProfile
                    ? lang === 'zh'
                      ? '正在从代表作中提炼个人 / 课题组学术风格记忆...'
                      : 'Extracting personal / research group academic style profile...'
                    : isParsingRebuttal
                    ? lang === 'zh'
                      ? '正在拆解审稿意见并起草逐条英文 Rebuttal 回复...'
                      : 'Decomposing referee report and drafting point-by-point responses...'
                    : session.status === 'refereeing'
                    ? t.banner.step1
                    : t.banner.step2}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#787774]">
                {providerConfig.provider} · {activeScopeTitle}
              </span>
            </div>
          )}

          {/* Active Stage */}
          <div className="flex-1 min-h-0">
            {activeTab === 'manuscript' && (
              <ManuscriptView
                key={`${activeProjectId}:${effectiveScopeKey}`}
                lang={lang}
                activeScopeLatex={activeScopeLatex}
                onActiveScopeLatexChange={handleActiveScopeLatexChange}
                activeSection={activeSection}
                onSwitchToFull={() => setActiveSectionId('full')}
                paragraphs={activeParagraphs}
                critiques={activeCritiques}
                globalContext={globalContext}
                loadedProject={loadedProject}
                hasBaselineDiff={hasBaselineDiff}
                onRunGlobalAudit={() => void handleRunGlobalAudit()}
                onOpenGlobalView={() => setActiveTab('global')}
                onLoadSample={handleLoadSample}
                onImportFullTex={handleImportFullTex}
                onImportError={(msg) => setErrorMessage(msg)}
                onDownloadRedlineTex={handleDownloadRedlineTex}
                onResetBaseline={handleResetBaseline}
                onRunParagraphMicroEdit={handleRunParagraphMicroEdit}
                onApplyParagraphMicroEdit={handleApplyParagraphMicroEdit}
                onRunSelectionMicroEdit={handleRunSelectionMicroEdit}
                onApplySelectionMicroEdit={handleApplySelectionMicroEdit}
                onInspectParagraphCritiques={() => setActiveTab('referee')}
                disabled={isBusy}
              />
            )}

            {activeTab === 'global' && (
              <GlobalContextView
                lang={lang}
                globalContext={globalContext}
                sections={sections}
                isAnalyzingGlobal={isAnalyzingGlobal}
                isBusy={isBusy}
                fixingMacroId={fixingMacroId}
                onRunGlobalAudit={() => void handleRunGlobalAudit()}
                onFixMacroIssue={(issue, secId) => void handleFixMacroIssue(issue, secId)}
                onFixAllMacroIssues={() => void handleFixAllMacroIssues()}
                onOpenSection={(sectionId) => {
                  setActiveSectionId(sectionId);
                  setActiveTab('manuscript');
                }}
                onAuditSection={(sectionId) => {
                  void runAuditForScope(sectionId);
                }}
              />
            )}

            {activeTab === 'checks' && (
              <PhysicsLabView
                lang={lang}
                fullLatex={session.rawLatexInput}
                targetJournal={session.targetJournal}
                conventionsNote={session.conventionsNote}
                bibtexContent={bibtexContent}
                onBibtexContentChange={setBibtexContent}
                mathIssues={mathIssues}
                isRunningMathAudit={isRunningMathAudit}
                fixingMathIssueId={fixingMathIssueId}
                onRunMathAudit={() => void handleRunMathAudit()}
                onFixMathIssue={(issue) => void handleFixMathIssue(issue)}
                isBusy={isBusy}
              />
            )}

            {activeTab === 'referee' && (
              <RefereeView
                lang={lang}
                activeScopeTitle={activeScopeTitle}
                critiques={activeCritiques}
                paragraphs={activeParagraphs}
                selectedCritiqueIds={selectedCritiqueIds}
                fixingCritiqueId={fixingCritiqueId}
                onToggleCritique={handleToggleCritique}
                onSelectAllCritiques={handleSelectAllCritiques}
                onRunRewriterOnly={() => void handleRunRewriterOnly()}
                onFixSingleCritique={(critique) => void handleFixSingleCritique(critique)}
                onRunFullAudit={handleRunFullAudit}
                status={session.status}
                isBusy={isBusy}
                onJumpToParagraph={handleJumpToDiffParagraph}
              />
            )}

            {activeTab === 'rebuttal' && (
              <RebuttalView
                lang={lang}
                targetJournal={session.targetJournal}
                sections={sections}
                rawReportText={rawRefereeReport}
                onRawReportTextChange={setRawRefereeReport}
                items={rebuttalItems}
                onParseReport={() => void handleParseRebuttal()}
                onPatchItem={(item, secId) => void handlePatchRebuttalItem(item, secId)}
                onUpdateItemResponse={handleUpdateRebuttalResponse}
                onToggleResolveItem={handleToggleResolveRebuttal}
                onClearItems={() => setRebuttalItems([])}
                onJumpToSectionDiff={(sectionId) => {
                  setActiveSectionId(sectionId);
                  setActiveTab('diff');
                }}
                isParsing={isParsingRebuttal}
                patchingItemId={patchingRebuttalId}
                isBusy={isBusy}
              />
            )}

            {activeTab === 'diff' && (
              <RevisionDiffView
                lang={lang}
                activeScopeTitle={activeScopeTitle}
                revisions={activeRevisions}
                rules={rules}
                acceptedIndices={acceptedIndices}
                onToggleAccept={handleToggleAccept}
                onAcceptAll={handleAcceptAll}
                onUpdateRevisedLatex={handleUpdateRevisedLatex}
                onApplyToManuscript={handleApplyToManuscript}
                onDownloadFullTex={handleDownloadFullTex}
                onDownloadRedlineTex={handleDownloadRedlineTex}
                onRunFullAudit={handleRunFullAudit}
                status={session.status}
                isBusy={isBusy}
                focusedParagraph={focusedParagraph}
              />
            )}

            {activeTab === 'rules' && (
              <StyleRulesView
                lang={lang}
                rules={rules}
                onToggleRule={handleToggleRule}
                onAddRule={handleAddRule}
                onDeleteRule={handleDeleteRule}
                onResetDefaults={handleResetRules}
                styleProfile={styleProfile}
                isExtractingProfile={isExtractingProfile}
                onExtractStyleProfile={handleExtractStyleProfile}
                onUpdateStyleProfile={setStyleProfile}
                isBusy={isBusy}
              />
            )}
          </div>
        </main>
      </div>

      {/* Notion Version History & Snapshots Modal */}
      {showSnapshotsModal && activeProject && (
        <SnapshotHistoryModal
          lang={lang}
          projectTitle={activeProject.title}
          currentLatex={session.rawLatexInput}
          snapshots={activeProject.snapshots}
          onClose={() => setShowSnapshotsModal(false)}
          onSaveManualSnapshot={(label) => {
            appendSnapshotToActiveProject(label, session.rawLatexInput);
            setNoticeMessage(
              lang === 'zh' ? `已保存快照「${label}」。` : `Saved snapshot "${label}".`
            );
          }}
          onRestoreSnapshot={(snap) => {
            appendSnapshotToActiveProject(
              lang === 'zh' ? '回滚前自动备份' : 'Auto-backup before restore',
              session.rawLatexInput
            );
            setSession((prev) => ({ ...prev, rawLatexInput: snap.latex }));
            setScopeCache({});
            setActiveSectionId('full');
            setNoticeMessage(
              lang === 'zh'
                ? `已回滚至快照「${snap.label}」。`
                : `Restored manuscript to "${snap.label}".`
            );
          }}
          onSetSnapshotAsBaseline={(snap) => {
            setBaselineLatex(snap.latex);
            setNoticeMessage(
              lang === 'zh'
                ? `已将「${snap.label}」设为 latexdiff 红线对比基线。`
                : `Set "${snap.label}" as latexdiff redline baseline.`
            );
          }}
          onDeleteSnapshot={(snapId) => {
            setProjects((prev) =>
              prev.map((p) =>
                p.id === activeProjectId
                  ? { ...p, snapshots: p.snapshots.filter((s) => s.id !== snapId) }
                  : p
              )
            );
          }}
        />
      )}
    </div>
  );
}
