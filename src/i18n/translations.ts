import type {
  CritiqueSeverity,
  GlobalIssueCategory,
  RuleCategory,
  SectionKind,
  TargetJournal,
} from '../types/audit';

export type UiLanguage = 'zh' | 'en';

export const CATEGORY_LABELS: Record<UiLanguage, Record<RuleCategory, string>> = {
  en: {
    'Anti-AI Fluff': 'Anti-AI Fluff',
    'Physics Logic': 'Physics Logic',
    'Structure & Flow': 'Structure & Flow',
    'LaTeX & Conventions': 'LaTeX & Conventions',
  },
  zh: {
    'Anti-AI Fluff': '去除 AI 腔调',
    'Physics Logic': '物理逻辑严谨性',
    'Structure & Flow': '结构与行文流',
    'LaTeX & Conventions': 'LaTeX 与符号约定',
  },
};

export const SEVERITY_LABELS: Record<UiLanguage, Record<CritiqueSeverity, string>> = {
  en: {
    'Critical Logic': 'Critical Logic',
    'Style / Fluff': 'Style / Fluff',
    'Notation / Convention': 'Notation / Convention',
  },
  zh: {
    'Critical Logic': '核心逻辑问题',
    'Style / Fluff': '文风 / AI 腔',
    'Notation / Convention': '符号 / 约定冲突',
  },
};

export const GLOBAL_ISSUE_CATEGORY_LABELS: Record<
  UiLanguage,
  Record<GlobalIssueCategory, string>
> = {
  en: {
    'Narrative Coherence': 'Narrative Coherence',
    'Cross-Section Logic': 'Cross-Section Logic',
    'Symbol / Convention Drift': 'Symbol / Convention Drift',
    'Structure / Redundancy': 'Structure / Redundancy',
  },
  zh: {
    'Narrative Coherence': '主线与结论一致性',
    'Cross-Section Logic': '跨章节逻辑矛盾',
    'Symbol / Convention Drift': '前后符号 / 约定漂移',
    'Structure / Redundancy': '结构衔接与冗余',
  },
};

export const SECTION_KIND_LABELS: Record<UiLanguage, Record<SectionKind, string>> = {
  en: {
    preamble: 'Preamble',
    abstract: 'Abstract',
    section: 'Sec.',
    appendix: 'App.',
  },
  zh: {
    preamble: '导言区',
    abstract: '摘要',
    section: '章节',
    appendix: '附录',
  },
};

export const JOURNAL_NOTES_I18N: Record<
  UiLanguage,
  Record<TargetJournal, { short: string; citationStyle: string; proseStandard: string }>
> = {
  en: {
    'Physical Review D (PRD)': {
      short: 'PRD',
      citationStyle: 'Eq. (1), Sec. II, American spelling',
      proseStandard: 'Direct APS register; no meta-signposting or rhetorical hype.',
    },
    JHEP: {
      short: 'JHEP',
      citationStyle: 'eq. (2.1), section 2, crisp HEP register',
      proseStandard: 'Explicit bulk/boundary limits, holographic dictionary precision.',
    },
    'Classical and Quantum Gravity (CQG)': {
      short: 'CQG',
      citationStyle: 'equation (1), section 2, IOP rigor',
      proseStandard: 'Explicit geometric hypotheses, asymptotic conditions, index rigor.',
    },
  },
  zh: {
    'Physical Review D (PRD)': {
      short: 'PRD',
      citationStyle: 'Eq. (1)、Sec. II，美式拼写',
      proseStandard: '直接克制的 APS 物理论述风格，剔除空泛预告与夸张修饰。',
    },
    JHEP: {
      short: 'JHEP',
      citationStyle: 'eq. (2.1)、section 2，凝练高能物理风格',
      proseStandard: '明确体/边界极限、大 N / 半经典展开与全息字典对应。',
    },
    'Classical and Quantum Gravity (CQG)': {
      short: 'CQG',
      citationStyle: 'equation (1)、section 2，IOP 数学物理严谨度',
      proseStandard: '显式交代微分几何假设、渐近衰减条件、能量条件与张量指标规范。',
    },
  },
};

export const CONVENTION_PRESET_LABELS_ZH: Record<string, string> = {
  'GR / Cosmology (Newtonian)': '广义相对论 / 宇宙学（牛顿规范）',
  'AdS/CFT (Poincaré / FG)': 'AdS/CFT（庞加莱 / FG 坐标）',
  'Black Hole Thermodynamics': '黑洞热力学（欧氏作用量）',
  'QFT / Effective Field Theory': '量子场论 / 有效场论（EFT）',
};

export const SAMPLE_LABELS_ZH: Record<string, { subfield: string; title: string }> = {
  'ads-cft-qes': {
    subfield: 'AdS/CFT 全文示例',
    title: 'AdS₃/CFT₂ 全息纠缠熵与岛屿相变（含摘要+4章）',
  },
  'cosmo-inflation': {
    subfield: '宇宙学全文示例',
    title: '单场慢滚暴胀中的标量微扰（含摘要+3章）',
  },
  'gr-kerr-ads': {
    subfield: '广义相对论全文示例',
    title: 'AdS₄ 史瓦西黑洞的欧氏作用量与 Hawking-Page 相变（含摘要+3章）',
  },
};

export const DEFAULT_RULE_ZH: Record<string, { label: string; description: string }> = {
  'fluff-cliches': {
    label: '禁用常见 LLM 学术套话',
    description:
      '清除 "delve into"、"rich tapestry"、"pivotal"、"remarkable interplay"、"sheds light on"、"underscores"、"paradigm shift" 等典型 AI 生成表达。',
  },
  'fluff-throat-clearing': {
    label: '删去无效铺垫开头',
    description:
      '删除 "It is worth noting that"、"In order to gain deeper insight"、"Importantly, we can see that" 等空泛引导语，直接陈述物理结论。',
  },
  'fluff-adverbs': {
    label: '剔除主观吹捧副词与形容词',
    description:
      '用定量或结构化的物理表述替代 "crucially"、"profoundly"、"elegant"、"intriguing" 等主观修饰词。',
  },
  'fluff-triads': {
    label: '打破机械三联词堆砌',
    description:
      '标记并精简 AI 惯用的同义三连修饰（如 "robust, consistent, and physically viable"），仅保留最精确的物理术语。',
  },
  'fluff-negative-parallelism': {
    label: '破除 "Not just X, but Y" 否定排比套路（Sepia）',
    description:
      '消除 AI 高频对比句式（如 "not merely a technical artifact, but a fundamental feature"、"not just X—it is Y"），直接正面陈述物理机制。',
  },
  'fluff-participle-tails': {
    label: '删去句尾空洞的现在分词（-ing）总结从句（Wikipedia / Humanizer）',
    description:
      '移除附加在公式或句末、假装做深层总结的分词尾巴（如 "...highlighting the intricate interplay..."、"...paving the way for..."、"...ensuring consistency..."）。',
  },
  'fluff-copula-avoidance': {
    label: '禁用回避系动词的冗长替代词',
    description:
      '将 "serves as"、"acts as"、"stands as a testament to"、"constitutes a key mechanism for" 等浮夸替代词改回 "is"、"yields"、"determines" 等直白动词。',
  },
  'fluff-emdash-overuse': {
    label: '限制破折号（---）与戏剧化冒号停顿（Sepia）',
    description:
      '标出 AI 过度使用 LaTeX 破折号（---）或情绪化冒号制造停顿的写法，改写为干净的从句、括号补充或独立短句。',
  },
  'fluff-significance-inflation': {
    label: '剔除拔高意义与模糊泛指（"Many studies..."）',
    description:
      '删去空泛拔高表述（如 "opens new avenues"、"bridges the gap"）及无引用的权威泛指（如 "widely recognized"、"extensive literature"），除非配以明确 \\cite{}。',
  },
  'fluff-synonym-cycling': {
    label: '禁止对同一物理概念做“换词式”同义轮换',
    description:
      '防止 AI 为避免重复而在同一推导中频繁切换术语别名（如把 horizon 轮流写成 null surface / causal boundary / trapping interface），锁定统一术语。',
  },
  'logic-approximations': {
    label: '省略高阶项前须声明近似条件',
    description:
      '在化简方程前明确写出展开参数与适用范围（如慢滚 \\epsilon,\\eta \\ll 1、大 N、探针极限、忽略反作用）。',
  },
  'logic-boundary-terms': {
    label: '审查边界项与全息反项遗漏',
    description:
      '指出变分或壳上作用量计算中遗漏的 Gibbons-Hawking-York 边界项、全息重整化反项，以及视界/渐近边界正则性条件。',
  },
  'logic-equation-bridges': {
    label: '补全公式前后的逻辑跳跃',
    description:
      '检查公式之后的文字推论是否真正可由该式推出（例如是否隐含求导、分部积分或比安基恒等式）。',
  },
  'logic-gauge-invariance': {
    label: '区分坐标规范量与物理观测量',
    description:
      '标出未声明规范固定或未构造规范不变量（如 Bardeen 势、曲率微扰 \\mathcal{R}）却当作物理观测量的表述。',
  },
  'logic-scope-overclaim': {
    label: '将结论严格限定在推导的有效范围内（Academic Humanizer）',
    description:
      '防止正文夸大解析或数值推导的适用性（例如推导仅在鞍点近似、线性化或首阶展开下成立，却宣称给出了“精确”或“非微扰”证明）。',
  },
  'flow-topic-sentences': {
    label: '段首直入物理核心论点',
    description:
      '确保每段首句交代本段推导目标或核心物理结果，而非泛泛回顾背景。',
  },
  'flow-sentence-cadence': {
    label: '打破 AI 均匀句长与机械排比节奏（Sepia 结构法则）',
    description:
      '消除连续句子长度高度一致或重复套用 "While X..., Y..." 对称模板造成的机器节奏，使简短结论句与完整条件推导句自然交错。',
  },
  'flow-anti-formulaic-wrapup': {
    label: '删除机械收尾句与伪条目化行文',
    description:
      '剔除 "In summary, these findings demonstrate..."、"Taken together, this highlights..." 等套路结尾，并将不必要的加粗条目列表还原为连贯的期刊正文。',
  },
  'flow-hedging-calibration': {
    label: '校准堆叠模糊词并严守证据边界（Academic Humanizer）',
    description:
      '精简 "might potentially suggest"、"tends to indicate" 等多余防御性套话，同时将 "universally proves" 等绝对化断言收束到精确的数学阶次与假设条件。',
  },
  'flow-equation-punctuation': {
    label: '规范公式与句子的语法衔接',
    description:
      '将独立公式作为句子语法成分处理，补齐末尾逗号/句号，并在公式后紧接清晰的 "where..." 符号定义。',
  },
  'flow-journal-voice': {
    label: '严格遵循目标期刊行文规范',
    description:
      '统一拼写、公式/章节交叉引用格式以及目标期刊（PRD、JHEP 或 CQG）的简明学术语域。',
  },
  'latex-macro-lock': {
    label: '严格锁定 LaTeX 宏、标签与引用',
    description:
      '除非存在明确的符号/约定错误修复，否则严禁改动 \\label{}、\\eqref{}、\\ref{}、\\cite{} 及自定义宏命令。',
  },
  'latex-sign-signature': {
    label: '核对度规号差与符号约定',
    description:
      '对照「符号与约定备注」检查动能项正负号、爱因斯坦方程符号、达朗贝尔算符符号以及微扰方程正负号。',
  },
  'latex-units-normalization': {
    label: '核对 G_N、M_Pl 与 L_AdS 归一化因子',
    description:
      '捕获相对于约定备注遗漏或矛盾的 8\\pi G_N、M_{\\text{Pl}}^2 或 L_{\\text{AdS}} 幂次因子。',
  },
  'latex-index-contraction': {
    label: '核查张量指标上下位置与缩并',
    description:
      '标出公式与正文中的协变/逆变指标失配、哑指标重复或未定义自由指标。',
  },
};

export const UI_TEXT = {
  en: {
    nav: {
      manuscript: 'Manuscript',
      global: 'Context',
      checks: 'Physics Checks',
      referee: 'Referee',
      rebuttal: 'Rebuttal',
      diff: 'Diff',
      rules: 'Rules',
    },
    cta: {
      runAuditSection: 'Audit Section',
      runAuditPaper: 'Run Audit',
      indexing: 'Agent 0: Indexing...',
      refereeing: 'Agent 1: Refereeing...',
      rewriting: 'Agent 2: Rewriting...',
    },
    banner: {
      step0:
        'Agent 0 (Whole-Paper Indexer) is reading the entire .tex paper to extract global symbols, equations, assumptions, and cross-section contradictions...',
      step1:
        'Step 1 of 2: Agent 1 (Referee) is auditing this section with whole-paper context...',
      step2:
        'Step 2 of 2: Agent 2 (Rewriter) is revising paragraphs while locking LaTeX macros and global consistency...',
      appliedNotice: (count: number, scope: string) =>
        `Merged ${count} accepted paragraph revisions back into ${scope} inside the full .tex manuscript.`,
      globalReadyNotice: (issues: number, symbols: number) =>
        `Whole-paper context extracted (${symbols} symbols indexed, ${issues} cross-section issues found). It will now be injected into every section audit.`,
      singleFixReadyNotice: (paraNum: number) =>
        `Agent 2 revised Paragraph ${paraNum} for the selected issue. Review the diff below and merge when ready.`,
      macroFixReadyNotice: (sectionTitle: string) =>
        `Agent 2 generated targeted fixes in "${sectionTitle}" for the macro issue. Review the diff and merge into the full paper.`,
      macroBatchReadyNotice: (count: number) =>
        `Agent 2 generated targeted fixes across ${count} affected sections. Switch sections in the left outline to review and merge each diff.`,
      microEditAppliedNotice: (paraNum: number) =>
        `Updated Paragraph ${paraNum} inline. Your latexdiff baseline is preserved for redline export.`,
      selectionEditAppliedNotice: 'Replaced the selected text.',
      zipLoadedNotice: (root: string, count: number, bibs: number) =>
        `Loaded multi-file project "${root}" (${count} included .tex files merged${bibs > 0 ? `, ${bibs} BibTeX entries indexed` : ''}).`,
      rebuttalParsedNotice: (count: number) =>
        `Decomposed referee report into ${count} actionable points with draft responses and section targets.`,
      rebuttalPatchedNotice: (id: string, sectionTitle: string) =>
        `Generated targeted LaTeX patch for ${id} in "${sectionTitle}". Review the diff and merge into the full paper.`,
      baselineResetNotice:
        'Saved current manuscript as the new latexdiff redline baseline.',
      dismissError: 'Dismiss error',
      dismissNotice: 'Dismiss notice',
    },
    rail: {
      language: 'Interface Language',
      providerTitle: 'Inference Backend',
      providerRefresh: 'Check',
      providerModelLabel: 'Model',
      providerModelCustomOption: 'Other model (enter manually)...',
      providerModelPlaceholder: 'Enter custom model ID...',
      providerAvailable: 'Ready on server',
      providerUnavailableApi: 'API key not set in server env',
      providerUnavailable: 'Not detected here (run locally)',
      providerLocalHintTitle: 'Local subscription setup',
      providers: {
        'gemini-api': 'Gemini API (Default · gemini-4-hydrogen)',
        'deepseek-api': 'DeepSeek API (DeepSeek-V4.1-Flash / V4 Pro)',
        'openai-compatible': 'OpenAI-Compatible API (OpenAI / OpenRouter / Custom)',
        'codex-cli': 'Codex CLI (Local ChatGPT Plus/Pro)',
        'claude-code': 'Claude Code (Local Claude Pro/Max)',
        'antigravity-cli': 'Antigravity / Gemini CLI (Local Google AI Pro)',
      },
      providerSetupSteps: {
        'gemini-api': 'Uses GEMINI_API_KEY configured in Settings > Secrets.',
        'deepseek-api':
          'Add DEEPSEEK_API_KEY in Settings > Secrets (or local .env). Supports deepseek-flash (DeepSeek-V4.1-Flash) and deepseek-v4-pro.',
        'openai-compatible':
          'Add OPENAI_COMPATIBLE_API_KEY, OPENAI_COMPATIBLE_BASE_URL, and optional OPENAI_COMPATIBLE_MODEL in Settings > Secrets or local .env.',
        'codex-cli':
          'Run locally: npm i -g @openai/codex && codex login, then start PhysRefine with npm run dev.',
        'claude-code':
          'Run locally: npm i -g @anthropic-ai/claude-code && claude, then start PhysRefine with npm run dev.',
        'antigravity-cli':
          'Run locally with Antigravity CLI (antigravity / agy) or Gemini CLI (gemini) logged in, or set ANTIGRAVITY_CLI_BIN in .env.',
      },
      outlineTitle: 'Paper Outline & Scope',
      fullPaperScope: 'Full Manuscript (.tex)',
      runGlobalBtn: 'Analyze Full Paper (Agent 0)',
      rerunGlobalBtn: 'Refresh Full-Paper Context',
      globalActiveNote: 'Global context active for section audits',
      globalNotRunNote: 'Run Agent 0 first so section edits see the entire paper',
      targetJournal: 'Target Journal',
      conventions: 'Sign & Notation Conventions',
      conventionsHint: 'Injected into all agents',
      conventionsPlaceholder:
        'e.g., (-,+,+,+), 8\\pi G = 1, Newtonian gauge, L_{AdS} = 1',
      quickPresets: 'Quick convention presets',
      activeRules: 'Active Audit Rules',
      manage: 'Manage',
      lockedTokens: 'Locked LaTeX Tokens',
      refsSuffix: 'refs',
      noTokensYet: 'No \\label, \\eqref, or \\cite keys detected yet.',
      labels: 'Labels: ',
      crossRefs: 'Cross-refs: ',
      citations: 'Citations: ',
      macros: 'Macros: ',
      parasShort: 'p',
      eqsShort: 'eq',
    },
    global: {
      loadingTitle: 'Agent 0: Whole-Paper Context & Macro Audit Running',
      loadingDesc: (secs: number) =>
        `Reading all ${secs} sections together to build the global symbol table, equation index, approximation ledger, and cross-section critique.`,
      emptyTitle: 'Whole-Paper Context Not Extracted Yet',
      emptyDesc:
        'Let Agent 0 read your entire .tex manuscript once before editing individual sections. It flags Abstract/Conclusion overclaims, cross-section symbol drift, and feeds a compact global ledger into Agents 1 and 2.',
      runBtn: 'Analyze Full Paper (Agent 0)',
      title: 'Whole-Paper Context & Macro Audit',
      rerunBtn: 'Re-analyze Paper',
      thesisTitle: 'Core Thesis & Physical Scope',
      assumptionsTitle: 'Global Approximations & Hypotheses',
      macroIssuesTitle: 'Cross-Section Macro Issues',
      fixAllMacroBtn: 'Auto-Fix All Macro Issues',
      fixMacroBtn: 'Fix with Agent',
      fixingMacroBtn: 'Fixing...',
      noMacroIssues: 'No cross-section contradictions detected.',
      affectedLabel: 'Affected: ',
      jumpSection: 'Open Section',
      auditSectionBtn: 'Audit This Section',
      outlineTitle: 'Section-by-Section Narrative Map',
      symbolsTitle: 'Full-Paper Symbol Glossary',
      equationsTitle: 'Full-Paper Equation Index',
      colSymbol: 'Symbol',
      colMeaning: 'Definition & Physical Role',
      colFirstSeen: 'First Defined',
      colEqLabel: 'Label',
      colEqSection: 'Section',
      colEqRole: 'Role in Derivation',
      diagnosis: 'Diagnosis',
      suggestedFix: 'Suggested Fix',
    },
    manuscript: {
      title: 'Manuscript Workspace',
      editingScopeFull: 'Editing full .tex document',
      editingScopeSection: (title: string) => `Editing section: ${title}`,
      switchToFull: 'View Full .tex',
      paragraphs: 'paragraphs',
      tokens: 'tokens',
      equations: 'display equations',
      segmentHint: 'Blank lines segment paragraphs for indexing',
      loadSample: 'Load Multi-Section Sample...',
      importTex: 'Import .tex / .zip',
      exportRedline: 'Export latexdiff',
      resetBaseline: 'Set Baseline',
      clear: 'Clear',
      sourceHeader: 'LaTeX Source',
      previewHeader: 'Typeset Manuscript Preview',
      selectionHint: 'Select a word or sentence to edit',
      previewSub: 'Select text to edit it in place',
      sourcePlaceholder:
        'Paste an entire .tex paper (with Abstract and \\section{...}), or import a .tex / Overleaf .zip archive above...',
      emptyTitle: 'No LaTeX loaded',
      emptyBody:
        'Paste a full .tex paper on the left, import a .tex or multi-file .zip archive, or choose a multi-section sample above.',
      findingSingular: 'finding',
      findingPlural: 'findings',
      contextBadgeActive: 'Global paper context linked',
      contextBadgeMissing: 'Local scope only — run Agent 0 for full-paper awareness',
      runGlobalInline: 'Extract Global Context',
      projectBanner: (root: string, included: number, bibs: number) =>
        `Multi-file project: ${root} · ${included} included .tex merged${bibs > 0 ? ` · ${bibs} BibTeX keys` : ''}`,
      microEditBtn: 'Ask AI',
      selectionEditTitle: 'Edit selection',
      selectionEditPlaceholder: 'How should this text change?',
      selectionEditApply: 'Replace Selection',
      selectionEditPresets: [
        { label: 'Polish', prompt: 'Polish the selected wording while preserving its meaning and notation.' },
        { label: 'Shorten', prompt: 'Make the selected wording more concise while preserving its meaning and notation.' },
      ],
      selectionEditChanges: 'Suggested change',
      selectionEditUnmapped: 'Select plain text here or edit the LaTeX source.',
      microEditFailed: 'The edit request failed.',
      microEditStale: 'The source changed. Select the text again.',
      microEditPlaceholder:
        'Tell AI how to tweak this paragraph (e.g., trim 20%, state slow-roll limit, Weinberg tone)...',
      microEditRun: 'Rewrite',
      microEditRunning: 'Rewriting...',
      microEditApply: 'Replace Paragraph',
      microEditDiscard: 'Discard',
      microEditPresets: [
        { label: 'Trim 20%', prompt: 'Tighten this paragraph by ~20% while keeping all physics content and LaTeX macros intact.' },
        { label: 'De-AI prose', prompt: 'Remove AI clichés, negative parallelisms, and participle tails; make prose understated and journal-ready.' },
        { label: 'State approximations', prompt: 'Explicitly state the physical approximations, expansion parameters, and validity regime behind the derivation.' },
        { label: 'Smooth eq. bridge', prompt: 'Strengthen the logical transition leading into and out of the equation(s) and clarify symbols immediately after.' },
        { label: 'Journal polish', prompt: 'Polish tone, sentence cadence, and cross-reference phrasing to match the target journal house style.' },
      ],
    },
    referee: {
      loadingTitle: 'Agent 1: Referee Audit in Progress',
      loadingDesc: (n: number, scope: string) =>
        `Auditing ${n} paragraphs in "${scope}" for logical leaps around equations, sign convention slips, and non-academic prose.`,
      emptyTitle: 'No Referee Report for This Scope Yet',
      emptyDesc:
        'Run the two-agent audit pipeline on the active section (or full manuscript) to inspect paragraph-level critiques grounded in your whole-paper context.',
      runRefereeBtn: 'Run Section Audit',
      title: 'Referee Report',
      scopePrefix: 'Scope: ',
      findings: 'findings',
      selectAll: 'Select All',
      deselectAll: 'Deselect All',
      rewriteSelected: (n: number) => `Auto-Fix Selected (${n})`,
      fixThisItem: 'Fix with Agent',
      fixingThisItem: 'Fixing...',
      allFilter: 'All',
      toggleHint:
        'Toggle checkboxes to include or exclude critiques before re-running Agent 2.',
      noFilterMatch: 'No critiques match the selected severity filter.',
      inspectDiff: 'Inspect Diff',
      diagnosis: 'Diagnosis',
      suggestedFix: 'Suggested Fix',
    },
    rebuttal: {
      title: 'Referee Rebuttal & Response Letter',
      subtitle:
        'Paste a real referee report from PRD, JHEP, or CQG to split it into actionable points, patch your .tex sections, and export a point-by-point response letter.',
      inputLabel: 'Paste Raw Referee Report',
      inputPlaceholder:
        'Paste the journal decision email / referee report here (supports single or multiple referees)...',
      loadSampleReport: 'Load Sample Referee Report',
      parseBtn: 'Parse & Draft Rebuttal',
      parsingBtn: 'Parsing Report...',
      copyMarkdown: 'Copy Response Letter',
      copied: 'Copied',
      exportTex: 'Export Letter (.tex)',
      clearItems: 'Clear',
      emptyTitle: 'Ready for Peer-Review Revision',
      emptyDesc:
        'Paste a real referee report above (or load a realistic example) to generate structured action items, targeted .tex patches, and a calm, publication-grade English response letter.',
      summaryTotal: (total: number, major: number, patched: number) =>
        `${total} points · ${major} Major · ${patched}/${total} patched or resolved`,
      targetSectionLabel: 'Patch target:',
      actionPlanLabel: 'Revision Plan',
      responseDraftLabel: 'Point-by-Point Response (Editable English Draft)',
      patchBtn: 'Generate .tex Patch',
      patchingBtn: 'Patching...',
      viewDiffBtn: 'Inspect Diff',
      markResolved: 'Mark Resolved',
      markedResolved: 'Resolved',
      patchedTag: 'Patched',
      openTag: 'Open',
      priorityLabels: {
        Major: 'Major',
        Minor: 'Minor',
        Typo: 'Typo',
      },
    },
    diff: {
      loadingTitle: 'Agent 2: Precision Rewriter Running',
      loadingDesc:
        'Resolving selected referee critiques while locking every LaTeX macro, equation label, citation key, and global paper convention.',
      emptyTitle: 'No Revisions Produced for This Scope Yet',
      emptyDesc:
        'Run the Referee and Rewriter pipeline to compare word-level LaTeX diffs, verify preserved labels and macros, and merge changes cleanly back into the full .tex paper.',
      runPipelineBtn: 'Run Audit Pipeline',
      title: 'Revision Diff & LaTeX Export',
      scopePrefix: 'Scope: ',
      revisedCount: (mod: number, total: number) => `${mod}/${total} paragraphs revised`,
      acceptedCount: (acc: number, total: number) => `${acc}/${total} accepted`,
      acceptAll: 'Accept All',
      revertAll: 'Revert All',
      copyLatex: 'Copy Section',
      copied: 'Copied',
      downloadTex: 'Download Clean .tex',
      downloadRedlineTex: 'Export latexdiff (.tex)',
      applyToManuscript: 'Merge into Full Paper',
      modeInline: 'Inline Word Diff',
      modeSideBySide: 'Side-by-Side LaTeX',
      modeTypeset: 'Typeset Preview',
      legend: 'Removed text appears struck in crimson; insertions appear in emerald.',
      revised: 'Revised',
      unchanged: 'Unchanged',
      macrosLocked: (n: number) => `${n}/${n} labels & cites locked`,
      macrosMissing: 'Missing: ',
      editLatex: 'Edit LaTeX',
      closeEditor: 'Close Editor',
      accepted: 'Accepted',
      keepingOriginal: 'Keeping Original',
      directOverride: (n: number) => `Direct LaTeX Override (Paragraph ${n})`,
      originalLatex: 'Original LaTeX',
      revisedLatex: 'Revised LaTeX',
      originalTypeset: 'Original Typeset',
      revisedTypeset: 'Revised Typeset',
      rationaleLabel: 'Editorial rationale: ',
      appliedRulesLabel: 'Applied rules: ',
    },
    rules: {
      title: 'Audit & Rewrite Style Rules',
      subtitle:
        'Configure the constraints passed to the Referee and Rewriter agents.',
      activeSummary: (en: number, total: number) => `${en} of ${total} active`,
      resetDefaults: 'Reset Defaults',
      addTitle: 'Add Custom Rule',
      addSubtitle:
        'Encode group-specific notation habits, banned phrases, or theoretical rigor checks.',
      categoryLabel: 'Category',
      ruleNameLabel: 'Rule Name',
      ruleNamePlaceholder: "e.g., Enforce G_N subscript on Newton's constant",
      instructionLabel: 'Instruction for Referee & Rewriter',
      instructionPlaceholder:
        'e.g., Flag bare G in gravitational actions and replace with G_N to avoid confusion with the Einstein tensor G_{\\mu\\nu}.',
      addBtn: 'Add Rule',
      enabledSuffix: 'enabled',
      customTag: '· Custom',
    },
  },
  zh: {
    nav: {
      manuscript: '手稿编辑',
      global: '全篇总览',
      checks: '物理核查',
      referee: '审稿报告',
      rebuttal: '审稿回复',
      diff: '修订对比',
      rules: '审校规则',
    },
    cta: {
      runAuditSection: '审校当前章节',
      runAuditPaper: '运行审校',
      indexing: '智能体 0：通读全篇...',
      refereeing: '智能体 1：审稿中...',
      rewriting: '智能体 2：改写中...',
    },
    banner: {
      step0:
        '智能体 0（全篇通读器）正在阅读整份 .tex 论文，抽取全局符号词典、公式索引、核心假设并排查跨章节矛盾...',
      step1: '第 1/2 步：审稿智能体正在结合「全篇上下文」逐段审查当前章节...',
      step2: '第 2/2 步：改写智能体正在修订当前章节，并锁定所有 LaTeX 宏、标签与全篇一致性...',
      appliedNotice: (count: number, scope: string) =>
        `已将「${scope}」中 ${count} 个已接受段落的修订内容无损合并回完整 .tex 论文。`,
      globalReadyNotice: (issues: number, symbols: number) =>
        `全篇上下文已建档（收录 ${symbols} 个核心符号，发现 ${issues} 处跨章节宏观问题），后续分章审校将自动注入全篇上下文。`,
      singleFixReadyNotice: (paraNum: number) =>
        `改写智能体已针对该条意见修改第 ${paraNum} 段，请核对下方词级差异后确认合并。`,
      macroFixReadyNotice: (sectionTitle: string) =>
        `改写智能体已针对该宏观问题修改「${sectionTitle}」，请核对下方差异后合并回整篇论文。`,
      macroBatchReadyNotice: (count: number) =>
        `改写智能体已完成全部 ${count} 个受影响章节的宏观问题修复，可在左侧章节树依次核对并合并。`,
      microEditAppliedNotice: (paraNum: number) =>
        `已原位更新第 ${paraNum} 段，初始基线已保留，可随时导出 latexdiff 红线对比版。`,
      selectionEditAppliedNotice: '已替换所选文字。',
      zipLoadedNotice: (root: string, count: number, bibs: number) =>
        `已解包多文件项目「${root}」（自动展开 ${count} 个子 .tex 文件${bibs > 0 ? `，索引 ${bibs} 条 BibTeX 文献` : ''}）。`,
      rebuttalParsedNotice: (count: number) =>
        `已将审稿意见拆解为 ${count} 条待办，并匹配目标章节与英文回复初稿。`,
      rebuttalPatchedNotice: (id: string, sectionTitle: string) =>
        `已针对审稿意见 ${id} 在「${sectionTitle}」生成定向 .tex 修改补丁，请核对差异后合并。`,
      baselineResetNotice: '已将当前手稿设为新的 latexdiff 红线对比基线。',
      dismissError: '关闭错误提示',
      dismissNotice: '关闭提示',
    },
    rail: {
      language: '界面语言',
      providerTitle: '模型 API / 本地订阅',
      providerRefresh: '重新检测',
      providerModelLabel: '选择模型',
      providerModelCustomOption: '其他模型（手动输入）...',
      providerModelPlaceholder: '输入自定义模型 ID...',
      providerAvailable: '当前环境已就绪',
      providerUnavailableApi: '未配置对应服务端 API Key',
      providerUnavailable: '当前环境未检测到（下载到本地后可用）',
      providerLocalHintTitle: '本地运行与订阅登录方式',
      providers: {
        'gemini-api': 'Gemini API（云端默认 · gemini-4-hydrogen）',
        'deepseek-api': 'DeepSeek API（DeepSeek-V4.1-Flash / V4 Pro）',
        'openai-compatible': '通用 OpenAI 兼容 API（GPT / Qwen / OpenRouter）',
        'codex-cli': 'Codex CLI（本地 ChatGPT Plus / Pro 订阅）',
        'claude-code': 'Claude Code（本地 Claude Pro / Max 订阅）',
        'antigravity-cli': 'Antigravity / Gemini CLI（本地 Google AI Pro）',
      },
      providerSetupSteps: {
        'gemini-api': '直接调用服务端环境变量 GEMINI_API_KEY，云端与本地均可用。',
        'deepseek-api':
          '在 Settings > Secrets（或本地 .env）中添加 DEEPSEEK_API_KEY 即可使用，默认调用 deepseek-flash（DeepSeek-V4.1-Flash 深度思考）并支持 deepseek-v4-pro。',
        'openai-compatible':
          '在 Settings > Secrets（或本地 .env）中添加 OPENAI_COMPATIBLE_API_KEY、OPENAI_COMPATIBLE_BASE_URL 与可选 OPENAI_COMPATIBLE_MODEL，兼容 OpenAI、硅基流动、OpenRouter、通义千问、Kimi 等接口。',
        'codex-cli':
          '本地终端执行：npm i -g @openai/codex && codex login 登录 ChatGPT 订阅账号，再运行 npm run dev 启动本应用。',
        'claude-code':
          '本地终端执行：npm i -g @anthropic-ai/claude-code && claude 完成 Claude 订阅登录，再运行 npm run dev 启动本应用。',
        'antigravity-cli':
          '在本地安装并登录 Antigravity CLI（antigravity / agy）或 Gemini CLI（gemini）；如需自定义路径，可在本地 .env 中设置 ANTIGRAVITY_CLI_BIN。',
      },
      outlineTitle: '论文章节大纲与作用域',
      fullPaperScope: '整篇论文源码 (.tex)',
      runGlobalBtn: '通读全篇并宏观审稿 (Agent 0)',
      rerunGlobalBtn: '重新提取全篇上下文',
      globalActiveNote: '全篇上下文已就绪，分章审校自动注入',
      globalNotRunNote: '建议先运行 Agent 0，让分章精修看到整篇论文上下文',
      targetJournal: '目标期刊',
      conventions: '符号与约定备注',
      conventionsHint: '自动注入全部智能体',
      conventionsPlaceholder:
        '例如：(-,+,+,+), 8\\pi G = 1, 牛顿规范, L_{AdS} = 1',
      quickPresets: '常用物理约定预设',
      activeRules: '已启用审校规则',
      manage: '管理规则',
      lockedTokens: '当前范围已锁定 LaTeX 标记',
      refsSuffix: '项引用',
      noTokensYet: '暂未检测到 \\label、\\eqref 或 \\cite 标记。',
      labels: '公式标签：',
      crossRefs: '交叉引用：',
      citations: '文献引用：',
      macros: '自定义宏：',
      parasShort: '段',
      eqsShort: '式',
    },
    global: {
      loadingTitle: '智能体 0：正在通读全篇并执行宏观审稿',
      loadingDesc: (secs: number) =>
        `正在联立分析全部 ${secs} 个章节，抽取全篇符号词典、公式索引、近似假设清单与跨章节逻辑冲突。`,
      emptyTitle: '尚未建立全篇上下文账本',
      emptyDesc:
        '建议在对单个章节精修之前，先让智能体 0 一次性通读整份 .tex 论文。它会自动排查摘要/引言与结论的矛盾、前后符号漂移，并在你后续逐章审校时把全篇上下文注入智能体 1 和 2。',
      runBtn: '通读全篇并宏观审稿 (Agent 0)',
      title: '全篇上下文账本与宏观审稿',
      rerunBtn: '重新通读全篇',
      thesisTitle: '论文核心主线与物理范围',
      assumptionsTitle: '全篇近似条件与显式假设',
      macroIssuesTitle: '跨章节宏观审稿问题',
      fixAllMacroBtn: '一键让 Agent 修复全部宏观问题',
      fixMacroBtn: '一键让 Agent 修改',
      fixingMacroBtn: '修复中...',
      noMacroIssues: '未发现明显的跨章节逻辑或符号冲突。',
      affectedLabel: '涉及章节：',
      jumpSection: '打开章节',
      auditSectionBtn: '精修此章',
      outlineTitle: '各章节逻辑脉络摘要',
      symbolsTitle: '全篇符号定义词典',
      equationsTitle: '全篇公式标签索引',
      colSymbol: '符号',
      colMeaning: '物理含义与定义',
      colFirstSeen: '首次定义于',
      colEqLabel: '标签',
      colEqSection: '所在章节',
      colEqRole: '推导作用',
      diagnosis: '宏观问题诊断',
      suggestedFix: '全篇协调建议',
    },
    manuscript: {
      title: '手稿工作区',
      editingScopeFull: '当前视图：整篇 .tex 源码',
      editingScopeSection: (title: string) => `当前聚焦章节：${title}`,
      switchToFull: '查看整篇 .tex',
      paragraphs: '个段落',
      tokens: '个词元',
      equations: '个独立公式',
      segmentHint: '空行自动分段以对齐审稿索引',
      loadSample: '载入多章节示例论文...',
      importTex: '导入 .tex / .zip',
      exportRedline: '导出 latexdiff 红线版',
      resetBaseline: '设为基线',
      clear: '清空',
      sourceHeader: 'LaTeX 源码',
      previewHeader: '学术排版实时预览',
      selectionHint: '划选词句即可微调',
      previewSub: '划选词句即可微调',
      sourcePlaceholder:
        '在此粘贴完整的 .tex 论文（包含 Abstract 与多个 \\section{...}），或点击上方导入本地 .tex / Overleaf .zip 项目包...',
      emptyTitle: '尚未载入 LaTeX 手稿',
      emptyBody: '请在左侧粘贴完整 .tex 论文、导入本地 .tex 或 Overleaf .zip 压缩包，或在上方选择多章节示例。',
      findingSingular: '条意见',
      findingPlural: '条意见',
      contextBadgeActive: '已关联全篇上下文（符号表 + 跨章节摘要）',
      contextBadgeMissing: '尚未提取全篇上下文 — 建议先运行 Agent 0 通读全篇',
      runGlobalInline: '立即通读全篇',
      projectBanner: (root: string, included: number, bibs: number) =>
        `已载入多文件项目：${root} · 自动合并 ${included} 个子文件${bibs > 0 ? ` · 识别 ${bibs} 条 BibTeX 文献` : ''}`,
      microEditBtn: '微调',
      selectionEditTitle: '词句微调',
      selectionEditPlaceholder: '输入对所选文字的修改要求',
      selectionEditApply: '替换选区',
      selectionEditPresets: [
        { label: '润色', prompt: '润色所选文字，保留原意与 LaTeX 记号。' },
        { label: '精简', prompt: '精简所选文字，保留原意与 LaTeX 记号。' },
      ],
      selectionEditChanges: '修改建议',
      selectionEditUnmapped: '请划选普通文字，或在左侧 LaTeX 源码中选择。',
      microEditFailed: '微调请求未能完成。',
      microEditStale: '源码已变动，请重新划选。',
      microEditPlaceholder:
        '输入针对本段的修改指令（如：压缩 20% 篇幅、补全慢滚近似条件、改为 Weinberg 风格）...',
      microEditRun: '执行微调',
      microEditRunning: '改写中...',
      microEditApply: '直接替换原文',
      microEditDiscard: '放弃',
      microEditPresets: [
        { label: '压缩 20% 篇幅', prompt: '在完整保留物理内容与所有 LaTeX 宏/标签的前提下，将本段精简压缩约 20%。' },
        { label: '去除 AI 腔', prompt: '彻底消除 AI 套话、否定排比与句尾分词尾巴，改写为克制地道的顶级物理期刊表述。' },
        { label: '补全近似假设', prompt: '显式交代本段推导背后的物理近似条件、展开参数与有效适用范围。' },
        { label: '优化公式衔接', prompt: '强化公式前后的逻辑推演过渡，并在公式后补齐清晰的符号定义。' },
        { label: '期刊风格润色', prompt: '按目标期刊惯例优化句式节奏、学术语域与交叉引用表达。' },
      ],
    },
    referee: {
      loadingTitle: '智能体 1：正在结合全篇上下文执行审稿',
      loadingDesc: (n: number, scope: string) =>
        `正在逐段审阅「${scope}」中的 ${n} 个段落，对照全篇符号词典与假设清单排查逻辑跳跃、符号冲突与 AI 腔调。`,
      emptyTitle: '当前范围尚未生成审稿报告',
      emptyDesc:
        '点击右上角按钮对当前选中章节（或全文）运行双智能体审校；若已运行 Agent 0，审稿人会自动参考整篇论文的上下文。',
      runRefereeBtn: '运行当前章节审校',
      title: '审稿人报告',
      scopePrefix: '审校范围：',
      findings: '条问题',
      selectAll: '全选',
      deselectAll: '取消全选',
      rewriteSelected: (n: number) => `一键让 Agent 修复已选（${n} 条）`,
      fixThisItem: '一键让 Agent 修改',
      fixingThisItem: '修改中...',
      allFilter: '全部',
      toggleHint: '可勾选或取消单条审稿意见，再重新运行智能体 2 进行定向改写。',
      noFilterMatch: '当前严重程度筛选下暂无审稿意见。',
      inspectDiff: '查看修订对比',
      diagnosis: '问题诊断',
      suggestedFix: '修改建议',
    },
    rebuttal: {
      title: '真实审稿回复信（Rebuttal）工作流',
      subtitle:
        '粘贴 PRD / JHEP / CQG 审稿人的真实意见，自动拆解为逐条待办、生成对应 .tex 修改补丁，并一键导出可直接编译的英文回复信。',
      inputLabel: '粘贴审稿人原始意见（支持多审稿人）',
      inputPlaceholder:
        '在此粘贴期刊发来的审稿邮件或 Referee Report 正文...',
      loadSampleReport: '载入示例审稿意见',
      parseBtn: '拆解意见并起草回复',
      parsingBtn: '正在拆解审稿意见...',
      copyMarkdown: '复制完整回复信',
      copied: '已复制',
      exportTex: '导出回复信 (.tex)',
      clearItems: '清空列表',
      emptyTitle: '准备进入返修与回复阶段',
      emptyDesc:
        '在上方粘贴真实审稿意见（或载入一份 PRD/JHEP 风格示例），系统将自动拆分 Major / Minor / Typo 条目、定位对应章节，并同时生成修改计划与克制专业的英文回复草稿。',
      summaryTotal: (total: number, major: number, patched: number) =>
        `共 ${total} 条意见 · ${major} 条核心（Major） · 已处理 ${patched}/${total}`,
      targetSectionLabel: '修补章节：',
      actionPlanLabel: '物理与手稿修改方案',
      responseDraftLabel: '逐条英文回复信草稿（可直接编辑）',
      patchBtn: '生成对应 .tex 补丁',
      patchingBtn: '生成补丁中...',
      viewDiffBtn: '查看修订对比',
      markResolved: '标记已解决',
      markedResolved: '已解决',
      patchedTag: '已生成补丁',
      openTag: '待处理',
      priorityLabels: {
        Major: '核心问题 (Major)',
        Minor: '次要建议 (Minor)',
        Typo: '笔误/措辞 (Typo)',
      },
    },
    diff: {
      loadingTitle: '智能体 2：正在执行带全篇上下文的精准改写',
      loadingDesc:
        '正在逐条落实所选审稿意见，严格保持全篇符号一致并锁定所有 LaTeX 宏、公式标签与文献引用键。',
      emptyTitle: '当前范围尚未生成修订版本',
      emptyDesc:
        '运行「审稿 → 改写」流水线后，可在此逐段对比词级 LaTeX 差异、核查标签保留情况，并无损合并回完整 .tex 论文。',
      runPipelineBtn: '运行审校流水线',
      title: '修订对比与 LaTeX 导出',
      scopePrefix: '修订范围：',
      revisedCount: (mod: number, total: number) => `已修订 ${mod}/${total} 段`,
      acceptedCount: (acc: number, total: number) => `已接受 ${acc}/${total} 段`,
      acceptAll: '全部接受',
      revertAll: '全部恢复原文',
      copyLatex: '复制当前章',
      copied: '已复制',
      downloadTex: '下载干净 .tex',
      downloadRedlineTex: '导出 latexdiff 红线版',
      applyToManuscript: '合并回完整论文',
      modeInline: '行内词级对比',
      modeSideBySide: '左右源码对比',
      modeTypeset: 'KaTeX 排版对比',
      legend: '红色删除线表示删去的原文，绿色高亮表示新增或改写内容。',
      revised: '已修订',
      unchanged: '无改动',
      macrosLocked: (n: number) => `${n}/${n} 个标签与引用已完整保留`,
      macrosMissing: '缺失标记：',
      editLatex: '手动微调 LaTeX',
      closeEditor: '收起编辑',
      accepted: '已接受修订',
      keepingOriginal: '保留原文',
      directOverride: (n: number) => `手动编辑修订版 LaTeX（第 ${n} 段）`,
      originalLatex: '原始 LaTeX',
      revisedLatex: '修订后 LaTeX',
      originalTypeset: '原始排版预览',
      revisedTypeset: '修订后排版预览',
      rationaleLabel: '修订说明：',
      appliedRulesLabel: '触发规则：',
    },
    rules: {
      title: '审校与改写规则库',
      subtitle: '配置同时传递给审稿智能体与改写智能体的约束条目。',
      activeSummary: (en: number, total: number) => `已启用 ${en} / ${total} 条`,
      resetDefaults: '恢复默认规则',
      addTitle: '添加自定义规则',
      addSubtitle: '录入课题组专属符号习惯、禁用词表或理论推导检查项。',
      categoryLabel: '规则分类',
      ruleNameLabel: '规则名称',
      ruleNamePlaceholder: '例如：牛顿常数统一写作 G_N',
      instructionLabel: '给审稿与改写智能体的具体指令',
      instructionPlaceholder:
        '例如：标出引力作用量中裸写的 G 并统一为 G_N，避免与爱因斯坦张量 G_{\\mu\\nu} 混淆。',
      addBtn: '添加规则',
      enabledSuffix: '已启用',
      customTag: '· 自定义',
    },
  },
} as const;

export function formatParagraphLabel(lang: UiLanguage, indexOneBased: number): string {
  return lang === 'zh' ? `第 ${indexOneBased} 段` : `Paragraph ${indexOneBased}`;
}
