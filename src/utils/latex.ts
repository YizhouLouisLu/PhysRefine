import katex from 'katex';
import type {
  MacroIntegrityReport,
  MacroInventory,
  ManuscriptSection,
  SectionKind,
} from '../types/audit';

export function normalizeLatexNewlines(latex: string): string {
  return latex.replace(/\r\n?/g, '\n');
}

/** Converts a normalized LaTeX offset back to an offset in the original document. */
export function originalLatexOffset(latex: string, normalizedOffset: number): number {
  let offset = normalizedOffset;
  for (const match of latex.matchAll(/\r\n/g)) {
    if (match.index >= offset) break;
    offset++;
  }
  return offset;
}

const COMMON_PHYSICS_MACROS: Record<string, string> = {
  '\\dd': '\\mathrm{d}',
  '\\Tr': '\\operatorname{Tr}',
  '\\tr': '\\operatorname{tr}',
  '\\mpl': 'M_{\\text{Pl}}',
  '\\Mpl': 'M_{\\text{Pl}}',
  '\\ads': '\\text{AdS}',
  '\\cft': '\\text{CFT}',
  '\\order': '\\mathcal{O}',
  '\\vev': '\\langle #1 \\rangle',
  '\\pdv': '\\frac{\\partial #1}{\\partial #2}',
  '\\dv': '\\frac{\\mathrm{d} #1}{\\mathrm{d} #2}',
};

/**
 * Splits raw LaTeX manuscript into indexed logical paragraphs while keeping
 * display environments (equation, align, gather) attached to their parent block
 * unless separated by double newlines outside environments.
 */
export function splitLatexParagraphs(raw: string): string[] {
  const normalized = normalizeLatexNewlines(raw).trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const paragraphs: string[] = [];
  let current: string[] = [];
  let envDepth = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    const beginMatches = line.match(/\\begin\{(?:equation|align|gather|multline|eqnarray)\*?\}/g);
    const endMatches = line.match(/\\end\{(?:equation|align|gather|multline|eqnarray)\*?\}/g);
    if (beginMatches) envDepth += beginMatches.length;

    if (trimmed === '' && envDepth <= 0) {
      if (current.length > 0) {
        paragraphs.push(current.join('\n').trim());
        current = [];
      }
    } else {
      current.push(line);
    }

    if (endMatches) envDepth = Math.max(0, envDepth - endMatches.length);
  }

  if (current.length > 0) {
    paragraphs.push(current.join('\n').trim());
  }

  return paragraphs.filter((p) => p.length > 0);
}

function countDisplayEquations(latex: string): number {
  const matches = latex.match(/\\begin\{(?:equation|align|gather|multline|eqnarray)\*?\}/g);
  return matches ? matches.length : 0;
}

function extractBracedContent(
  text: string,
  openBraceIndex: number
): { content: string; endIndex: number } | null {
  if (text[openBraceIndex] !== '{') return null;
  let depth = 0;
  for (let i = openBraceIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++; // Skip escaped character
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: text.slice(openBraceIndex + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

function cleanSectionTitle(rawTitle: string): string {
  return rawTitle
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    .replace(/\\label\{[^}]+\}/g, '')
    .replace(/\$/g, '')
    .trim();
}

/**
 * Parses a full LaTeX paper into structured sections (preamble, abstract, \section, \appendix)
 * while preserving exact raw slices so individual sections can be edited and reassembled cleanly.
 */
export function parseLatexDocumentSections(fullLatex: string): ManuscriptSection[] {
  const normalized = normalizeLatexNewlines(fullLatex);
  if (!normalized.trim()) return [];

  interface Boundary {
    offset: number;
    kind: SectionKind;
    title: string;
  }

  const boundaries: Boundary[] = [];
  let inAppendix = false;

  // Match \begin{abstract}, \appendix, \section{...}, \section*{...}, or \section[short]{...}
  const regex =
    /^[\t ]*(\\begin\{abstract\}|\\appendix\b|\\section\*?(?:\[[^\]]*\])?\{)/gm;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    const token = match[1];
    if (token.startsWith('\\appendix')) {
      inAppendix = true;
      continue;
    }
    if (token.startsWith('\\begin{abstract}')) {
      boundaries.push({
        offset: match.index,
        kind: 'abstract',
        title: 'Abstract',
      });
    } else if (token.startsWith('\\section')) {
      const openBraceIdx = match.index + match[0].length - 1;
      const extracted = extractBracedContent(normalized, openBraceIdx);
      const rawTitle = extracted ? extracted.content : 'Untitled Section';
      const title = cleanSectionTitle(rawTitle) || 'Untitled Section';
      boundaries.push({
        offset: match.index,
        kind: inAppendix ? 'appendix' : 'section',
        title,
      });
    }
  }

  if (boundaries.length === 0) {
    const trimmed = normalized.trim();
    const inv = extractMacroInventory(trimmed);
    return [
      {
        id: 'sec-0',
        index: 0,
        kind: 'section',
        title: 'Draft Section',
        rawLatex: trimmed,
        sourceStart: normalized.length - normalized.trimStart().length,
        paragraphCount: splitLatexParagraphs(trimmed).length,
        equationCount: countDisplayEquations(trimmed),
        labels: inv.labels,
      },
    ];
  }

  const sections: ManuscriptSection[] = [];
  let idx = 0;

  // Capture any preamble / title block before the first boundary
  const leading = normalized.slice(0, boundaries[0].offset).trim();
  if (leading.length > 0) {
    const inv = extractMacroInventory(leading);
    sections.push({
      id: `sec-${idx}`,
      index: idx,
      kind: 'preamble',
      title: 'Preamble & Metadata',
      rawLatex: leading,
      sourceStart: normalized.length - normalized.trimStart().length,
      paragraphCount: splitLatexParagraphs(leading).length,
      equationCount: countDisplayEquations(leading),
      labels: inv.labels,
    });
    idx++;
  }

  for (let i = 0; i < boundaries.length; i++) {
    const start = boundaries[i].offset;
    const end = i + 1 < boundaries.length ? boundaries[i + 1].offset : normalized.length;
    const source = normalized.slice(start, end);
    const slice = source.trim();
    if (!slice) continue;
    const inv = extractMacroInventory(slice);
    sections.push({
      id: `sec-${idx}`,
      index: idx,
      kind: boundaries[i].kind,
      title: boundaries[i].title,
      rawLatex: slice,
      sourceStart: start + source.length - source.trimStart().length,
      paragraphCount: splitLatexParagraphs(slice).length,
      equationCount: countDisplayEquations(slice),
      labels: inv.labels,
    });
    idx++;
  }

  return sections;
}

/**
 * Surgically replaces one section's LaTeX inside the full manuscript and reassembles
 * the complete .tex string without disturbing other sections or the preamble.
 */
export function replaceSectionInDocument(
  sections: ManuscriptSection[],
  targetSectionId: string,
  nextSectionLatex: string
): string {
  return sections
    .map((sec) =>
      sec.id === targetSectionId ? nextSectionLatex.trim() : sec.rawLatex.trim()
    )
    .filter((s) => s.length > 0)
    .join('\n\n');
}

/**
 * Extracts deterministic LaTeX structural tokens (\label, \eqref, \ref, \cite,
 * environments, and custom macro commands) for preservation tracking.
 */
export function extractMacroInventory(latex: string): MacroInventory {
  const collectUnique = (regex: RegExp): string[] => {
    const found = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = regex.exec(latex)) !== null) {
      if (match[0]) found.add(match[0]);
    }
    return Array.from(found);
  };

  const labels = collectUnique(/\\label\{[^}]+\}/g);
  const eqrefs = collectUnique(/\\eqref\{[^}]+\}/g);
  const refs = collectUnique(/\\(?:ref|cref|Cref|autoref)\{[^}]+\}/g);
  const cites = collectUnique(/\\cite[a-zA-Z]*(?:\[[^\]]*\])*\{[^}]+\}/g);
  const environments = collectUnique(/\\begin\{(?:equation|align|gather|multline|eqnarray)\*?\}/g);

  const standardCommands = new Set([
    '\\documentclass',
    '\\usepackage',
    '\\title',
    '\\author',
    '\\appendix',
    '\\section',
    '\\subsection',
    '\\subsubsection',
    '\\paragraph',
    '\\begin',
    '\\end',
    '\\label',
    '\\ref',
    '\\cref',
    '\\Cref',
    '\\autoref',
    '\\eqref',
    '\\cite',
    '\\citep',
    '\\citet',
    '\\text',
    '\\mathrm',
    '\\mathbf',
    '\\mathcal',
    '\\mathbb',
    '\\textbf',
    '\\textit',
    '\\emph',
    '\\frac',
    '\\left',
    '\\right',
    '\\sqrt',
    '\\int',
    '\\sum',
    '\\prod',
    '\\partial',
    '\\nabla',
    '\\log',
    '\\ln',
    '\\exp',
    '\\sin',
    '\\cos',
    '\\tan',
    '\\quad',
    '\\qquad',
    '\\delta',
    '\\Delta',
    '\\phi',
    '\\Phi',
    '\\psi',
    '\\Psi',
    '\\theta',
    '\\Theta',
    '\\lambda',
    '\\Lambda',
    '\\mu',
    '\\nu',
    '\\rho',
    '\\sigma',
    '\\Sigma',
    '\\tau',
    '\\omega',
    '\\Omega',
    '\\epsilon',
    '\\varepsilon',
    '\\eta',
    '\\gamma',
    '\\Gamma',
    '\\alpha',
    '\\beta',
    '\\pi',
    '\\Pi',
    '\\ell',
    '\\dot',
    '\\ddot',
    '\\bar',
    '\\tilde',
    '\\hat',
    '\\vec',
    '\\ll',
    '\\gg',
    '\\leq',
    '\\geq',
    '\\approx',
    '\\equiv',
    '\\sim',
    '\\propto',
    '\\infty',
    '\\cdot',
    '\\times',
    '\\pm',
    '\\mp',
    '\\to',
    '\\rightarrow',
    '\\Rightarrow',
    '\\langle',
    '\\rangle',
    '\\noindent',
    '\\nonumber',
    '\\notag',
  ]);

  const allCmds = collectUnique(/\\[a-zA-Z]{2,}/g);
  const customMacros = allCmds.filter((cmd) => !standardCommands.has(cmd)).slice(0, 12);

  return { labels, eqrefs, refs, cites, environments, customMacros };
}

export function getLockedTokens(latex: string): string[] {
  const inv = extractMacroInventory(latex);
  return [...inv.labels, ...inv.eqrefs, ...inv.refs, ...inv.cites, ...inv.environments];
}

/**
 * Verifies deterministically that every \label, \eqref, \ref, and \cite present
 * in originalLatex is preserved in revisedLatex.
 */
export function verifyMacroIntegrity(
  originalLatex: string,
  revisedLatex: string
): MacroIntegrityReport {
  const orig = extractMacroInventory(originalLatex);
  const criticalTokens = [...orig.labels, ...orig.eqrefs, ...orig.refs, ...orig.cites];
  const missingTokens = criticalTokens.filter((token) => !revisedLatex.includes(token));
  return {
    preserved: missingTokens.length === 0,
    missingTokens,
    totalChecked: criticalTokens.length,
  };
}

export interface LatexRenderSegment {
  type: 'text' | 'inline-math' | 'display-math' | 'section' | 'subsection';
  content: string;
  label?: string;
  sourceStart?: number;
}

/**
 * Tokenizes a LaTeX paragraph into prose, section headers, inline math, and display math
 * so it can be rendered cleanly with KaTeX in the manuscript preview.
 */
export function parseLatexForPreview(paragraph: string): LatexRenderSegment[] {
  const segments: LatexRenderSegment[] = [];
  const trimmed = paragraph.trim();
  if (!trimmed) return segments;

  // Handle leading \section{...} or \subsection{...} even if followed by \label{...} or prose
  const leadingHeadingMatch = trimmed.match(/^\\(sub)?section\*?(?:\[[^\]]*\])?\{/);
  let workingText = trimmed;
  let workingStart = paragraph.length - paragraph.trimStart().length;
  if (leadingHeadingMatch) {
    const openBraceIdx = leadingHeadingMatch[0].length - 1;
    const extracted = extractBracedContent(trimmed, openBraceIdx);
    if (extracted) {
      const afterHeading = trimmed.slice(extracted.endIndex);
      let remainder = afterHeading.trimStart();
      let remainderStart = workingStart + extracted.endIndex + afterHeading.length - remainder.length;
      let secLabel: string | undefined;
      const labelMatch = remainder.match(/^\\label\{([^}]+)\}\s*/);
      if (labelMatch) {
        secLabel = labelMatch[1].trim();
        remainder = remainder.slice(labelMatch[0].length);
        remainderStart += labelMatch[0].length;
      }
      segments.push({
        type: leadingHeadingMatch[1] ? 'subsection' : 'section',
        content: extracted.content.trim(),
        sourceStart: workingStart + openBraceIdx + 1 + extracted.content.length - extracted.content.trimStart().length,
        label: secLabel,
      });
      if (!remainder) return segments;
      workingText = remainder;
      workingStart = remainderStart;
    }
  }

  // Strip outer \begin{abstract} / \end{abstract} wrappers cleanly for readable preview
  const abstractOpening = workingText.match(/^\\begin\{abstract\}\s*/i)?.[0].length ?? 0;
  const unwrapped = workingText
    .slice(abstractOpening)
    .replace(/\s*\\end\{abstract\}$/i, '');
  const unwrappedStart = workingStart + abstractOpening;

  const tokenRegex =
    /(\\begin\{(equation|align|gather|multline|eqnarray)\*?\}([\s\S]*?)\\end\{\2\*?\}|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|(?<!\\)\$(?:\\.|[^$\\])+\$|\\\([\s\S]*?\\\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(unwrapped)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: unwrapped.slice(lastIndex, match.index),
        sourceStart: unwrappedStart + lastIndex,
      });
    }

    const token = match[0];
    if (token.startsWith('\\begin{')) {
      const envName = match[2];
      let body = match[3] ?? '';
      const labelMatch = body.match(/\\label\{([^}]+)\}/);
      body = body
        .replace(/\\label\{[^}]+\}/g, '')
        .replace(/\\(?:nonumber|notag)\b/g, '')
        .trim();
      const mathSource =
        envName === 'align' || envName === 'gather' || envName === 'eqnarray'
          ? `\\begin{aligned}${body}\\end{aligned}`
          : body;
      segments.push({
        type: 'display-math',
        content: mathSource,
        label: labelMatch?.[1],
      });
    } else if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'display-math',
        content: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({
        type: 'display-math',
        content: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({
        type: 'inline-math',
        content: token.slice(1, -1).trim(),
      });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({
        type: 'inline-math',
        content: token.slice(2, -2).trim(),
      });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < unwrapped.length) {
    segments.push({
      type: 'text',
      content: unwrapped.slice(lastIndex),
      sourceStart: unwrappedStart + lastIndex,
    });
  }

  return segments;
}

const KATEX_CACHE_LIMIT = 400;
const katexHtmlCache = new Map<string, string>();

export function renderKatexToHtml(math: string, displayMode: boolean): string {
  const cacheKey = `${displayMode ? 'D' : 'I'}:${math}`;
  const cached = katexHtmlCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let rendered: string;
  try {
    rendered = katex.renderToString(math, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      macros: COMMON_PHYSICS_MACROS,
    });
  } catch {
    rendered = math;
  }

  if (katexHtmlCache.size >= KATEX_CACHE_LIMIT) {
    const oldestKey = katexHtmlCache.keys().next().value;
    if (oldestKey !== undefined) katexHtmlCache.delete(oldestKey);
  }
  katexHtmlCache.set(cacheKey, rendered);
  return rendered;
}

type ProseReplacement = string | ((match: string[]) => string);

const proseReplacements: [RegExp, ProseReplacement][] = [
  [/(?<!\\)%.*$/gm, ''],
  [/\\label\{[^}]+\}/g, ''],
  [/\\cite[a-zA-Z]*(?:\[([^\]]*)\])?\{([^}]+)\}/g, ([, note, keys]) =>
    note ? `[${keys}, ${note}]` : `[${keys}]`],
  [/\\eqref\{([^}]+)\}/g, ([, key]) => `(${key})`],
  [/\\(?:ref|cref|Cref|autoref)\{([^}]+)\}/g, ([, key]) => `[${key}]`],
  [/\\(?:emph|textit|textbf|textrm|texttt)\{([^}]+)\}/g, ([, content]) => content],
  [/\\noindent\b\s*/g, ''],
  [/\\%/g, '%'],
  [/\\&/g, '&'],
  [/\\_/g, '_'],
  [/~/g, ' '],
  [/``/g, '\u201C'],
  [/''/g, '\u201D'],
  [/---/g, '\u2014'],
  [/--/g, '\u2013'],
];

interface SourceSpan {
  start: number;
  end: number;
}

function formatProseLatex(latex: string, spans?: SourceSpan[]): string {
  let text = latex;
  for (const [pattern, replacement] of proseReplacements) {
    if (!spans) {
      text = typeof replacement === 'string'
        ? text.replace(pattern, replacement)
        : text.replace(pattern, (...parts: string[]) => replacement(parts));
      continue;
    }

    // Keep generated display text (e.g. a citation or a formatted word) atomic.
    // Only its outer boundaries correspond to safe positions in the LaTeX.
    let cursor = 0;
    let rendered = '';
    const mapped: SourceSpan[] = [];
    for (const match of text.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      const value = typeof replacement === 'string' ? replacement : replacement(match);
      rendered += text.slice(cursor, start) + value;
      for (let i = cursor; i < start; i++) mapped.push(spans[i]);
      const span = { start: spans[start].start, end: spans[end - 1].end };
      for (let i = 0; i < value.length; i++) mapped.push(span);
      cursor = end;
    }
    rendered += text.slice(cursor);
    for (let i = cursor; i < spans.length; i++) mapped.push(spans[i]);
    // Reassign entries without spreading a potentially large paragraph into a call.
    spans.length = mapped.length;
    for (let i = 0; i < mapped.length; i++) spans[i] = mapped[i];
    text = rendered;
  }
  return text;
}

export function cleanProseLatex(text: string): string {
  return formatProseLatex(text);
}

/** Get a safe source boundary for a character offset in rendered prose. */
export function proseBoundary(latex: string, offset: number, edge: 'start' | 'end'): number | null {
  const spans = Array.from({ length: latex.length }, (_, index) => ({
    start: index,
    end: index + 1,
  }));
  formatProseLatex(latex, spans);
  const before = spans[offset - 1];
  const after = spans[offset];
  if (before && after && before.end > after.start) return null;
  return (edge === 'start' ? after?.start : before?.end) ?? null;
}
