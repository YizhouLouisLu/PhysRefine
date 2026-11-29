import type { ProviderId, StyleRule, TargetJournal } from '../types/audit';

export interface ProviderModelOption {
  value: string;
  labelEn: string;
  labelZh: string;
}

export const PROVIDER_MODEL_OPTIONS: Record<ProviderId, ProviderModelOption[]> = {
  'gemini-api': [
    {
      value: 'gemini-4-hydrogen',
      labelEn: 'gemini-4-hydrogen (Default · Fast Reasoning)',
      labelZh: 'gemini-4-hydrogen（默认 · 高速深度推理）',
    },
    {
      value: 'gemini-4-neon',
      labelEn: 'gemini-4-neon (Balanced Agentic)',
      labelZh: 'gemini-4-neon（均衡全能推理）',
    },
    {
      value: 'gemini-4-argon',
      labelEn: 'gemini-4-argon (Efficient Frontier)',
      labelZh: 'gemini-4-argon（高效前沿推理）',
    },
    {
      value: 'gemini-4-carbon',
      labelEn: 'gemini-4-carbon (Flagship Scientific Reasoning)',
      labelZh: 'gemini-4-carbon（旗舰重度科学推理）',
    },
  ],
  'deepseek-api': [
    {
      value: 'deepseek-flash',
      labelEn: 'deepseek-flash (DeepSeek-V4.1-Flash · Default)',
      labelZh: 'deepseek-flash（DeepSeek-V4.1-Flash 深度思考 · 默认）',
    },
    {
      value: 'deepseek-v4-pro',
      labelEn: 'deepseek-v4-pro (DeepSeek-V4 Pro · Heavy Reasoning)',
      labelZh: 'deepseek-v4-pro（DeepSeek-V4 Pro 旗舰推理）',
    },
  ],
  'openai-compatible': [
    {
      value: '',
      labelEn: 'Server .env default model',
      labelZh: '跟随服务端 .env 默认模型',
    },
    {
      value: 'gpt-6.2-astra',
      labelEn: 'gpt-6.2-astra (OpenAI Frontier Scientific)',
      labelZh: 'gpt-6.2-astra（OpenAI 旗舰科学推理）',
    },
    {
      value: 'gpt-6.2-sol',
      labelEn: 'gpt-6.2-sol (OpenAI Balanced Workhorse)',
      labelZh: 'gpt-6.2-sol（OpenAI 均衡主力）',
    },
    {
      value: 'gpt-6.1-sol',
      labelEn: 'gpt-6.1-sol (OpenAI GPT-6.1 Sol)',
      labelZh: 'gpt-6.1-sol（OpenAI GPT-6.1 Sol）',
    },
    {
      value: 'gpt-6-luna',
      labelEn: 'gpt-6-luna (OpenAI Fast / High-Volume)',
      labelZh: 'gpt-6-luna（OpenAI 轻量高速）',
    },
    {
      value: 'deepseek-flash',
      labelEn: 'deepseek-flash (Relay / Proxy V4.1-Flash)',
      labelZh: 'deepseek-flash（中转 / 代理 DeepSeek-V4.1-Flash）',
    },
    {
      value: 'deepseek-v4-pro',
      labelEn: 'deepseek-v4-pro (Relay / Proxy V4 Pro)',
      labelZh: 'deepseek-v4-pro（中转 / 代理 DeepSeek-V4 Pro）',
    },
    {
      value: 'claude-opus-5-5',
      labelEn: 'claude-opus-5-5 (Relay / OpenRouter Opus 5.5)',
      labelZh: 'claude-opus-5-5（中转 / OpenRouter Opus 5.5）',
    },
    {
      value: 'claude-sonnet-5-5',
      labelEn: 'claude-sonnet-5-5 (Relay / OpenRouter Sonnet 5.5)',
      labelZh: 'claude-sonnet-5-5（中转 / OpenRouter Sonnet 5.5）',
    },
    {
      value: 'qwen-max',
      labelEn: 'qwen-max (Qwen Flagship)',
      labelZh: 'qwen-max（通义千问旗舰）',
    },
    {
      value: 'kimi-k2',
      labelEn: 'kimi-k2 (Moonshot Kimi K2)',
      labelZh: 'kimi-k2（Moonshot Kimi K2）',
    },
  ],
  'codex-cli': [
    {
      value: '',
      labelEn: 'Codex CLI subscription default',
      labelZh: '跟随 Codex CLI 订阅默认模型',
    },
    {
      value: 'gpt-6.2-astra',
      labelEn: 'gpt-6.2-astra (Flagship Scientific Reasoning)',
      labelZh: 'gpt-6.2-astra（GPT-6.2 旗舰科学推理）',
    },
    {
      value: 'gpt-6.2-sol',
      labelEn: 'gpt-6.2-sol (Balanced Workhorse)',
      labelZh: 'gpt-6.2-sol（GPT-6.2 均衡主力）',
    },
    {
      value: 'gpt-6.1-sol',
      labelEn: 'gpt-6.1-sol (Recommended Agentic)',
      labelZh: 'gpt-6.1-sol（GPT-6.1 Agent 推荐）',
    },
    {
      value: 'gpt-6.1-terra',
      labelEn: 'gpt-6.1-terra (Structured Synthesis)',
      labelZh: 'gpt-6.1-terra（GPT-6.1 结构化重推理）',
    },
    {
      value: 'gpt-6-luna',
      labelEn: 'gpt-6-luna (Fast / High-Volume)',
      labelZh: 'gpt-6-luna（GPT-6 轻量高速）',
    },
  ],
  'claude-code': [
    {
      value: '',
      labelEn: 'Claude Code subscription default',
      labelZh: '跟随 Claude Code 订阅默认模型',
    },
    {
      value: 'opus',
      labelEn: 'opus (Latest Opus · claude-opus-5-5)',
      labelZh: 'opus（最新 Opus 旗舰 · claude-opus-5-5）',
    },
    {
      value: 'sonnet',
      labelEn: 'sonnet (Latest Sonnet · claude-sonnet-5-5)',
      labelZh: 'sonnet（最新 Sonnet 主力 · claude-sonnet-5-5）',
    },
    {
      value: 'fable',
      labelEn: 'fable (Frontier Reasoning · claude-fable-5-2)',
      labelZh: 'fable（Fable 极限推理 · claude-fable-5-2）',
    },
    {
      value: 'haiku',
      labelEn: 'haiku (Fast · claude-haiku-5-5)',
      labelZh: 'haiku（最新 Haiku 高速 · claude-haiku-5-5）',
    },
    {
      value: 'claude-opus-5-5',
      labelEn: 'claude-opus-5-5 (Pinned Opus 5.5)',
      labelZh: 'claude-opus-5-5（指定 Opus 5.5）',
    },
    {
      value: 'claude-sonnet-5-5',
      labelEn: 'claude-sonnet-5-5 (Pinned Sonnet 5.5)',
      labelZh: 'claude-sonnet-5-5（指定 Sonnet 5.5）',
    },
    {
      value: 'claude-fable-5-2',
      labelEn: 'claude-fable-5-2 (Pinned Fable 5.2)',
      labelZh: 'claude-fable-5-2（指定 Fable 5.2）',
    },
  ],
  'antigravity-cli': [
    {
      value: '',
      labelEn: 'Antigravity / Gemini CLI default',
      labelZh: '跟随 Antigravity / Gemini CLI 默认模型',
    },
    {
      value: 'gemini-4-carbon',
      labelEn: 'gemini-4-carbon (Flagship Frontier Reasoning)',
      labelZh: 'gemini-4-carbon（旗舰前沿科学推理）',
    },
    {
      value: 'gemini-4-argon',
      labelEn: 'gemini-4-argon (Efficient Frontier Reasoning)',
      labelZh: 'gemini-4-argon（高效前沿推理）',
    },
    {
      value: 'gemini-4-neon',
      labelEn: 'gemini-4-neon (Balanced Agentic)',
      labelZh: 'gemini-4-neon（均衡全能推理）',
    },
    {
      value: 'gemini-4-hydrogen',
      labelEn: 'gemini-4-hydrogen (Fast Execution Engine)',
      labelZh: 'gemini-4-hydrogen（高速执行引擎）',
    },
  ],
};

export const TARGET_JOURNALS: TargetJournal[] = [
  'Physical Review D (PRD)',
  'JHEP',
  'Classical and Quantum Gravity (CQG)',
];

export const JOURNAL_NOTES: Record<
  TargetJournal,
  { short: string; citationStyle: string; proseStandard: string }
> = {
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
};

export const CONVENTION_PRESETS: Array<{ label: string; value: string }> = [
  {
    label: 'GR / Cosmology (Newtonian)',
    value: '(-,+,+,+), 8\\pi G = 1, Newtonian gauge, conformal time \\tau, dot = d/dt, prime = d/d\\tau',
  },
  {
    label: 'AdS/CFT (Poincaré / FG)',
    value: '(-,+,...,+), L_{\\text{AdS}} = 1, Fefferman-Graham radial coordinate z, d-dim boundary CFT',
  },
  {
    label: 'Black Hole Thermodynamics',
    value: '(-,+,+,+), c = \\hbar = k_B = 1, G_N explicit, Euclidean signature (+,+,+,+) via t = -i\\tau_E',
  },
  {
    label: 'QFT / Effective Field Theory',
    value: '(+,-,-,-), M_{\\text{Pl}}^{-2} = 8\\pi G_N, \\Box = \\nabla_\\mu \\nabla^\\mu',
  },
];

export const DEFAULT_STYLE_RULES: StyleRule[] = [
  {
    id: 'fluff-cliches',
    category: 'Anti-AI Fluff',
    label: 'Ban LLM academic clichés',
    description:
      'Remove phrases such as "delve into", "rich tapestry", "pivotal", "remarkable interplay", "sheds light on", "underscores", "testament to", and "paradigm shift".',
    enabled: true,
  },
  {
    id: 'fluff-throat-clearing',
    category: 'Anti-AI Fluff',
    label: 'Cut throat-clearing openers',
    description:
      'Eliminate filler lead-ins ("It is worth noting that", "In order to gain deeper insight", "Importantly, we can see that") and state the physical claim directly.',
    enabled: true,
  },
  {
    id: 'fluff-adverbs',
    category: 'Anti-AI Fluff',
    label: 'Strip promotional adverbs & adjectives',
    description:
      'Replace subjective qualifiers ("crucially", "profoundly", "elegant", "intriguing") with quantitative or structural physics statements.',
    enabled: true,
  },
  {
    id: 'fluff-triads',
    category: 'Anti-AI Fluff',
    label: 'Break synthetic rule-of-three padding',
    description:
      'Flag redundant three-item synonym lists commonly inserted by LLMs (e.g., "robust, consistent, and physically viable") where one precise term suffices.',
    enabled: true,
  },
  {
    id: 'fluff-negative-parallelism',
    category: 'Anti-AI Fluff',
    label: 'Eliminate "Not just X, but Y" negative parallelisms (Sepia)',
    description:
      'Replace formulaic contrastive constructions ("not merely a technical artifact, but a fundamental feature", "not just X—it is Y", "less about X and more about Y") with a direct affirmative statement of the physical mechanism.',
    enabled: true,
  },
  {
    id: 'fluff-participle-tails',
    category: 'Anti-AI Fluff',
    label: 'Cut superficial "-ing" participle tack-ons (Wikipedia / Humanizer)',
    description:
      'Remove dangling present-participle tails appended to equations or sentences to fake analytical depth (e.g., "...highlighting the intricate interplay...", "...paving the way for...", "...ensuring consistency across regimes").',
    enabled: true,
  },
  {
    id: 'fluff-copula-avoidance',
    category: 'Anti-AI Fluff',
    label: 'Fix copula avoidance ("serves as / acts as")',
    description:
      'Replace inflated copula substitutes ("serves as", "acts as", "stands as a testament to", "constitutes a key mechanism for") with direct verbs ("is", "yields", "determines", "enters as").',
    enabled: true,
  },
  {
    id: 'fluff-emdash-overuse',
    category: 'Anti-AI Fluff',
    label: 'Curb em-dash (---) & dramatic colon splices (Sepia)',
    description:
      'Flag AI overuse of LaTeX em-dashes (---) and theatrical colon reveals used for rhetorical pauses; rewrite into clean subordinate clauses, parentheticals, or separate sentences.',
    enabled: true,
  },
  {
    id: 'fluff-significance-inflation',
    category: 'Anti-AI Fluff',
    label: 'Strip significance inflation & vague attribution',
    description:
      'Remove grandstanding claims ("opens new avenues", "bridges the gap", "marks a major step") and unattributed appeals ("widely recognized", "extensive literature") unless tied to concrete \\cite{} references.',
    enabled: true,
  },
  {
    id: 'fluff-synonym-cycling',
    category: 'Anti-AI Fluff',
    label: 'Stop unnatural synonym cycling of technical terms',
    description:
      'Prevent LLM "elegant variation" that cycles one physical object across shifting aliases ("the horizon" -> "the null surface" -> "this causal boundary") within the same derivation; keep terminology locked.',
    enabled: true,
  },
  {
    id: 'logic-approximations',
    category: 'Physics Logic',
    label: 'State approximations before dropping terms',
    description:
      'Require explicit expansion parameters and validity regimes (slow-roll \\epsilon,\\eta \\ll 1, large-N, probe limit, small backreaction) before simplifying equations.',
    enabled: true,
  },
  {
    id: 'logic-boundary-terms',
    category: 'Physics Logic',
    label: 'Audit boundary & counterterm omissions',
    description:
      'Flag variational or on-shell action steps that omit Gibbons-Hawking-York terms, holographic counterterms, or regularity conditions at horizons/boundaries.',
    enabled: true,
  },
  {
    id: 'logic-equation-bridges',
    category: 'Physics Logic',
    label: 'Close logical leaps around equations',
    description:
      'Verify that prose claims following a displayed equation actually follow from it (e.g., differentiating, integrating by parts, or invoking Bianchi identities).',
    enabled: true,
  },
  {
    id: 'logic-gauge-invariance',
    category: 'Physics Logic',
    label: 'Distinguish coordinate vs. physical observables',
    description:
      'Flag gauge-dependent claims presented as physical observables without specifying the gauge fixing or gauge-invariant combination (e.g., Bardeen potentials, curvature perturbation \\mathcal{R}).',
    enabled: true,
  },
  {
    id: 'logic-scope-overclaim',
    category: 'Physics Logic',
    label: 'Lock claims to exact derivation regime (Academic Humanizer)',
    description:
      'Ensure prose never overstates an analytic or numerical result (e.g., claiming an "exact" or "non-perturbative" proof when the derivation uses saddle-point, linearized, or leading-order expansions).',
    enabled: true,
  },
  {
    id: 'flow-topic-sentences',
    category: 'Structure & Flow',
    label: 'Lead paragraphs with physical claims',
    description:
      'Ensure each paragraph opens with its main derivation goal or physical result rather than generic historical context.',
    enabled: true,
  },
  {
    id: 'flow-sentence-cadence',
    category: 'Structure & Flow',
    label: 'Break uniform sentence cadence & symmetrical templates (Sepia)',
    description:
      'Fix AI structural monotony where consecutive sentences share identical length or symmetrical "While X..., Y..." frames; vary rhythm naturally between concise results and full conditional derivations.',
    enabled: true,
  },
  {
    id: 'flow-anti-formulaic-wrapup',
    category: 'Structure & Flow',
    label: 'Cut formulaic wrap-up sentences & bulletized prose',
    description:
      'Remove mechanical closing summaries ("In summary, these findings demonstrate...", "Taken together, this highlights...") and fold unnecessary bold-lead-in lists back into continuous journal prose.',
    enabled: true,
  },
  {
    id: 'flow-hedging-calibration',
    category: 'Structure & Flow',
    label: 'Calibrate stacked hedges & unsupported absolutes (Academic Humanizer)',
    description:
      'Trim defensive hedge stacks ("might potentially suggest", "tends to indicate", "largely appears to") while calibrating sweeping claims ("universally proves") to precise mathematical scope.',
    enabled: true,
  },
  {
    id: 'flow-equation-punctuation',
    category: 'Structure & Flow',
    label: 'Integrate equations grammatically',
    description:
      'Treat displayed equations as grammatical parts of sentences with proper trailing commas/periods and clean "where..." symbol definitions immediately following.',
    enabled: true,
  },
  {
    id: 'flow-journal-voice',
    category: 'Structure & Flow',
    label: 'Enforce target journal house register',
    description:
      'Match spelling, cross-reference capitalization, and concise exposition standards of the selected target journal (PRD, JHEP, or CQG).',
    enabled: true,
  },
  {
    id: 'latex-macro-lock',
    category: 'LaTeX & Conventions',
    label: 'Preserve LaTeX macros, labels & citations',
    description:
      'Never alter \\label{}, \\eqref{}, \\ref{}, \\cite{}, or custom user macros unless explicitly instructed by a convention fix.',
    enabled: true,
  },
  {
    id: 'latex-sign-signature',
    category: 'LaTeX & Conventions',
    label: 'Audit metric signature & sign conventions',
    description:
      'Check kinetic term signs, Einstein equation signs, d\'Alembertian signs, and Friedmann/perturbation signs against the Conventions Note.',
    enabled: true,
  },
  {
    id: 'latex-units-normalization',
    category: 'LaTeX & Conventions',
    label: 'Check G_N, M_Pl & L_AdS normalizations',
    description:
      'Catch inconsistent factors of 8\\pi G_N, M_{\\text{Pl}}^2, or missing powers of L_{\\text{AdS}} relative to the Conventions Note.',
    enabled: true,
  },
  {
    id: 'latex-index-contraction',
    category: 'LaTeX & Conventions',
    label: 'Verify tensor index placement & summation',
    description:
      'Flag mismatched covariant/contravariant indices, repeated dummy indices, or undefined free indices across equations and prose.',
    enabled: true,
  },
];

export interface SampleManuscript {
  id: string;
  title: string;
  subfield: string;
  targetJournal: TargetJournal;
  conventionsNote: string;
  latex: string;
}

export const SAMPLE_MANUSCRIPTS: SampleManuscript[] = [
  {
    id: 'ads-cft-qes',
    title: 'Holographic Entanglement & Island Transition in AdS$_3$/CFT$_2$',
    subfield: 'AdS/CFT',
    targetJournal: 'JHEP',
    conventionsNote:
      '(-,+,+), L_{\\text{AdS}} = 1, Fefferman-Graham radial coordinate z, G_N explicit, c = 3/(2 G_N)',
    latex: `\\begin{abstract}
We present an exact, non-perturbative proof of unitarity for evaporating three-dimensional black holes coupled to a thermal bath in asymptotically $\\text{AdS}_3$ spacetime. By delving into the rich tapestry of quantum extremal surfaces, we show that the Page curve is universally restored for arbitrary finite $G_N$ without requiring any semiclassical approximation.
\\end{abstract}

\\section{Introduction}

In this pivotal paper, we delve into the rich tapestry of holographic entanglement entropy to shed light on the intricate interplay between bulk geometry and boundary quantum information \\cite{Ryu:2006bv,Engelhardt:2014gca}. It is worth noting that the generalized entropy plays a crucial, profound, and indispensable role in understanding the Page curve of evaporating black holes.

Our conventions throughout this work set the $\\text{AdS}_3$ curvature radius to $L_{\\text{AdS}} = 1$ with mostly-plus signature $(-,+,+)$ and Newton constant $G_N$ kept explicit. The remainder of the paper establishes the classical background in section 2, analyzes quantum extremal surfaces in section 3, and summarizes open questions in section 4.

\\section{Asymptotically $\\text{AdS}_3$ Setup and Classical Area}

We consider a three-dimensional asymptotically $\\text{AdS}_3$ spacetime in Poincaré coordinates,
\\begin{equation}
\\label{eq:poincare-metric}
ds^2 = \\frac{-dt^2 + dx^2 + dz^2}{z^2},
\\end{equation}
where $z > 0$ denotes the radial direction and the conformal boundary sits at $z = 0$. Remarkably, extremizing the area functional directly yields the CFT entanglement entropy for a single interval $A = [-\\ell/2, \\ell/2]$:
\\begin{equation}
\\label{eq:rt-entropy}
S_A = \\frac{\\text{Area}(\\gamma_A)}{4 G_N} = \\frac{c}{3} \\log\\left(\\frac{\\ell}{\\epsilon}\\right),
\\end{equation}
where we dropped the bulk matter entropy contribution and immediately used the Brown-Henneaux relation $c = 3 L_{\\text{AdS}} / (2 G_N)$ without further ado.

\\section{Quantum Extremal Surfaces and Island Transition}

To compute the fine-grained entropy beyond leading order in $1/G_N$, we evaluate the generalized entropy functional
\\begin{equation}
\\label{eq:sgen}
S_{\\text{gen}}(\\Sigma) = \\frac{\\text{Area}(\\partial \\Sigma)}{4 G} + S_{\\text{bulk}}(\\Sigma),
\\end{equation}
and vary it with respect to the endpoint location in the semiclassical limit $G_N \\to 0$ with $c_{\\text{matter}} G_N$ held small. Obviously, because the bulk fields are coupled to a thermal bath across the asymptotic boundary, a nontrivial quantum extremal surface immediately forms inside the horizon and restores unitarity. As shown in \\eqref{eq:sgen} and \\eqref{eq:rt-entropy}, this seamlessly resolves the information paradox.

\\section{Discussion}

In conclusion, our semiclassical island calculation confirms that the Page curve turns over at the Page time $t_P \\sim \\beta S_{\\text{BH}}$, though extending these results beyond the leading $G_N \\to 0$ saddle-point approximation remains an important open problem.`,
  },
  {
    id: 'cosmo-inflation',
    title: 'Scalar Perturbations in Single-Field Slow-Roll Inflation',
    subfield: 'Cosmology',
    targetJournal: 'Physical Review D (PRD)',
    conventionsNote:
      '(-,+,+,+), 8\\pi G = 1 (M_{\\text{Pl}} = 1), Newtonian gauge, cosmic time t with dot = d/dt, conformal time \\tau with prime = d/d\\tau',
    latex: `\\begin{abstract}
We investigate linear scalar metric perturbations during single-field inflation in longitudinal gauge. We demonstrate that the gravitational potential $\\Phi$ remains strictly constant on superhorizon scales throughout the entire cosmological evolution, guaranteeing an exactly scale-invariant primordial spectrum.
\\end{abstract}

\\section{Introduction}

Cosmic inflation represents a monumental paradigm shift in modern cosmology, offering an elegant and compelling framework to elucidate the primordial origin of large-scale structure \\cite{Mukhanov:1990me}. In this work, we embark on a comprehensive exploration of scalar metric perturbations driven by a minimally coupled inflaton field $\\phi(t, \\mathbf{x})$ with potential $V(\\phi)$.

\\section{Background Dynamics}

Starting from the Einstein-Hilbert action with a canonical scalar field,
\\begin{equation}
\\label{eq:inf-action}
S = \\int d^4x \\sqrt{-g} \\left[ \\frac{1}{2} R + \\frac{1}{2} g^{\\mu\\nu} \\partial_\\mu \\phi \\partial_\\nu \\phi - V(\\phi) \\right],
\\end{equation}
we immediately obtain the background Friedmann equation $3 H^2 = \\frac{1}{2} \\dot{\\phi}^2 + V(\\phi)$ and the Klein-Gordon equation $3 H \\dot{\\phi} + V_{,\\phi} = 0$. Clearly, the potential completely dominates the dynamics throughout the entire inflationary phase.

\\section{Linearized Perturbations in Newtonian Gauge}

Perturbing the spatially flat FLRW metric in longitudinal (Newtonian) gauge yields
\\begin{equation}
\\label{eq:newtonian-metric}
ds^2 = -(1 + 2\\Phi) dt^2 + a^2(t)(1 - 2\\Psi) \\delta_{ij} dx^i dx^j.
\\end{equation}
Since the inflaton is a single scalar field, we set $\\Phi = \\Psi$ directly from \\eqref{eq:newtonian-metric}. Crucially, the comoving curvature perturbation $\\mathcal{R}$ exhibits a slight red tilt $n_s - 1 = -6\\epsilon + 2\\eta$ determined by the slow-roll parameters defined from \\eqref{eq:inf-action}, which implies that $\\Phi$ shifts whenever the equation of state $w$ changes after inflation.`,
  },
  {
    id: 'gr-kerr-ads',
    title: 'Euclidean Action & Hawking-Page Transition in $\\text{AdS}_4$',
    subfield: 'General Relativity',
    targetJournal: 'Classical and Quantum Gravity (CQG)',
    conventionsNote:
      '(-,+,+,+), G_N explicit, \\Lambda = -3/\\ell^2, Euclidean signature (+,+,+,+) via t = -i\\tau_E',
    latex: `\\begin{abstract}
We review the Euclidean path-integral derivation of the Hawking-Page phase transition for Schwarzschild-$\\text{AdS}_4$ black holes and establish both local and global thermodynamic stability across all horizon radii $r_+ > \\ell$.
\\end{abstract}

\\section{Introduction}

Black hole thermodynamics unveils a fascinating bridge between classical general relativity and quantum statistical mechanics \\cite{Hawking:1982dh}. Here we delve deeply into the celebrated Hawking-Page phase transition for static, spherically symmetric black holes in four-dimensional anti-de Sitter space.

\\section{Geometry and Horizon Temperature}

The Schwarzschild-$\\text{AdS}_4$ line element takes the form
\\begin{equation}
\\label{eq:sads-metric}
ds^2 = -f(r) dt^2 + \\frac{dr^2}{f(r)} + r^2 d\\Omega_2^2, \\qquad f(r) = 1 - \\frac{2 G_N M}{r} + \\frac{r^2}{\\ell^2}.
\\end{equation}
Performing the Wick rotation $t = -i \\tau_E$, the Hawking temperature $T = \\beta^{-1}$ is trivially found to be $T = (3 r_+^2 + \\ell^2)/(4\\pi \\ell^2 r_+)$, where $r_+$ is the horizon radius.

\\section{On-Shell Action and Free Energy}

Substituting the solution \\eqref{eq:sads-metric} directly into the bulk Einstein-Hilbert action $I_E = -\\frac{1}{16\\pi G_N} \\int d^4x \\sqrt{g} (R - 2\\Lambda)$, we obtain the finite free energy
\\begin{equation}
\\label{eq:free-energy}
F = \\frac{I_E}{\\beta} = \\frac{r_+}{4 G_N} \\left(1 - \\frac{r_+^2}{\\ell^2}\\right).
\\end{equation}
It is immediately apparent from \\eqref{eq:free-energy} that $F$ changes sign at $r_+ = \\ell$, proving that all black holes with $r_+ > \\ell$ are dynamically and thermodynamically stable, whereas small black holes with $r_+ < \\ell/\\sqrt{3}$ have negative specific heat.`,
  },
];
