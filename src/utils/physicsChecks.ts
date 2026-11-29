import type {
  BibAuditReport,
  BibEntrySummary,
  PreFlightHygieneItem,
  PreFlightReport,
} from '../types/audit';

function stripLatexComments(raw: string): string {
  return raw
    .split('\n')
    .map((line) => line.replace(/(?<!\\)%.*$/, ''))
    .join('\n');
}

function extractDocumentBody(raw: string): string {
  const start = raw.indexOf('\\begin{document}');
  const end = raw.lastIndexOf('\\end{document}');
  if (start !== -1) {
    const bodyStart = start + '\\begin{document}'.length;
    return end > bodyStart ? raw.slice(bodyStart, end) : raw.slice(bodyStart);
  }
  return raw;
}

/**
 * Deterministic journal submission Pre-Flight checker for PRL (3750-word equivalent),
 * PRD, JHEP, CQG, and arXiv submissions.
 */
export function analyzeJournalPreFlight(rawLatex: string): PreFlightReport {
  const normalized = rawLatex.replace(/\r\n/g, '\n');
  const uncommented = stripLatexComments(normalized);
  const body = extractDocumentBody(uncommented);

  // 1. Abstract metrics
  const absMatch = body.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/);
  const hasAbstract = Boolean(absMatch);
  const abstractRaw = absMatch ? absMatch[1].trim() : '';
  const abstractClean = abstractRaw
    .replace(/\\[a-zA-Z]+\*?\{([^}]*)\}/g, '$1')
    .replace(/\$[^$]*\$/g, 'MATH')
    .replace(/\s+/g, ' ')
    .trim();
  const abstractCharCount = abstractClean.length;
  const abstractWordCount = abstractClean ? abstractClean.split(/\s+/).length : 0;

  // 2. Display equations & PRL 16-words-per-line equivalent (including \[...\] and $$...$$)
  const eqRegex =
    /\\begin\{(equation|align|gather|multline|eqnarray|flalign|alignat)\*?\}([\s\S]*?)\\end\{\1\*?\}/g;
  let displayEquationCount = 0;
  let displayEquationLines = 0;
  let match: RegExpExecArray | null;
  while ((match = eqRegex.exec(body)) !== null) {
    displayEquationCount++;
    const eqBody = match[2] ?? '';
    const explicitBreaks = (eqBody.match(/\\\\/g) || []).length;
    displayEquationLines += Math.max(1, explicitBreaks + 1);
  }
  const bracketEqRegex = /\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g;
  while ((match = bracketEqRegex.exec(body)) !== null) {
    displayEquationCount++;
    const eqBody = match[1] ?? match[2] ?? '';
    const explicitBreaks = (eqBody.match(/\\\\/g) || []).length;
    displayEquationLines += Math.max(1, explicitBreaks + 1);
  }
  const equationWordEquivalent = displayEquationLines * 16;

  // 3. Figures & tables (APS PRL standard ~150 word equivalent per single-column figure/table)
  const figTabMatches = body.match(/\\begin\{(?:figure|table)\*?\}/g) || [];
  const figureTableCount = figTabMatches.length;
  const figureTableWordEquivalent = figureTableCount * 150;

  // 4. Prose word count (excluding abstract, display math, and LaTeX macro names)
  const proseOnly = body
    .replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, ' ')
    .replace(eqRegex, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\\\[[\s\S]*?\\\]/g, ' ')
    .replace(
      /\\(?:label|eqref|ref|cref|Cref|autoref|pageref|cite[a-zA-Z]*|bibliographystyle|bibliography|usepackage)(?:\[[^\]]*\])?\{[^}]*\}/g,
      ' '
    )
    .replace(/\\(?:begin|end)\{[^}]+\}/g, ' ')
    .replace(/\\[a-zA-Z]+\*?/g, ' ')
    .replace(/[{}[\]$~^_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const proseWordCount = proseOnly ? proseOnly.split(/\s+/).length : 0;
  const prlTotalEquivalentWords =
    proseWordCount + equationWordEquivalent + figureTableWordEquivalent;

  // 5. Cross-reference integrity (\label vs \ref, \eqref, \cref, \Cref, \autoref, \pageref)
  const labelSet = new Set<string>();
  const labelRegex = /\\label\{([^}]+)\}/g;
  while ((match = labelRegex.exec(body)) !== null) {
    labelSet.add(match[1].trim());
  }

  const referencedSet = new Set<string>();
  const refRegex = /\\(?:eq|page|auto|c|C)?ref\{([^}]+)\}/g;
  while ((match = refRegex.exec(body)) !== null) {
    for (const part of match[1].split(',')) {
      const k = part.trim();
      if (k) referencedSet.add(k);
    }
  }

  const brokenRefs = Array.from(referencedSet).filter((k) => !labelSet.has(k));
  const unusedLabels = Array.from(labelSet).filter((k) => !referencedSet.has(k));

  // 6. Draft & arXiv submission hygiene checks
  const hygieneIssues: PreFlightHygieneItem[] = [];
  const lines = normalized.split('\n');
  const draftMarkerRegex = /\b(TODO|FIXME|XXX|TBD)\b|\?\?\?|\\(?:text)?color\{red\}/;
  const redlineRegex = /\\DIF(?:add|del)\b|\\sout\{/;

  lines.forEach((line, i) => {
    const lineNum = i + 1;
    const dm = line.match(draftMarkerRegex);
    if (dm) {
      hygieneIssues.push({
        kind: 'draft-marker',
        token: dm[0],
        line: lineNum,
        detail: line.trim().slice(0, 90),
      });
    }
    const rm = line.match(redlineRegex);
    if (rm) {
      hygieneIssues.push({
        kind: 'redline-leftover',
        token: rm[0],
        line: lineNum,
        detail: line.trim().slice(0, 90),
      });
    }
  });

  // 7. Environment balance check (\begin{X} vs \end{X})
  const envStack: Array<{ name: string; line: number }> = [];
  const envLineRegex = /\\(begin|end)\{([^}]+)\}/g;
  lines.forEach((line, i) => {
    const clean = line.replace(/(?<!\\)%.*$/, '');
    envLineRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = envLineRegex.exec(clean)) !== null) {
      const kind = m[1];
      const name = m[2].trim();
      if (kind === 'begin') {
        envStack.push({ name, line: i + 1 });
      } else {
        const last = envStack[envStack.length - 1];
        if (last && last.name === name) {
          envStack.pop();
        } else {
          hygieneIssues.push({
            kind: 'unmatched-env',
            token: `\\end{${name}}`,
            line: i + 1,
            detail: last
              ? `Expected \\end{${last.name}} (opened on line ${last.line})`
              : `Unexpected \\end{${name}} without matching \\begin`,
          });
        }
      }
    }
  });
  for (const unclosed of envStack) {
    hygieneIssues.push({
      kind: 'unmatched-env',
      token: `\\begin{${unclosed.name}}`,
      line: unclosed.line,
      detail: `Unclosed environment \\begin{${unclosed.name}}`,
    });
  }

  return {
    proseWordCount,
    displayEquationCount,
    displayEquationLines,
    equationWordEquivalent,
    figureTableCount,
    figureTableWordEquivalent,
    prlTotalEquivalentWords,
    prlLimit: 3750,
    abstractWordCount,
    abstractCharCount,
    hasAbstract,
    totalLabels: labelSet.size,
    brokenRefs,
    unusedLabels,
    hygieneIssues,
  };
}

function extractBalancedBibField(block: string, fieldName: string): string {
  const re = new RegExp(`(?:^|[,\\s])${fieldName}\\s*=\\s*`, 'i');
  const m = re.exec(block);
  if (!m) return '';
  let pos = m.index + m[0].length;
  const opener = block[pos];

  if (opener === '{') {
    let depth = 0;
    const start = pos + 1;
    for (let i = pos; i < block.length; i++) {
      const ch = block[i];
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          return block.slice(start, i).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
        }
      }
    }
    return '';
  }

  if (opener === '"') {
    const start = pos + 1;
    let braceDepth = 0;
    for (let i = start; i < block.length; i++) {
      const ch = block[i];
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '{') braceDepth++;
      else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === '"' && braceDepth === 0) {
        return block.slice(start, i).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
      }
    }
    return '';
  }

  // Bare numeric or macro value (e.g., year = 2006)
  const bare = block.slice(pos).match(/^([a-zA-Z0-9_-]+)/);
  return bare ? bare[1].trim() : '';
}

/**
 * Parses a BibTeX string into structured entry summaries and cross-checks against all
 * \cite{...} keys found in the manuscript.
 */
export function auditBibtexCitations(rawLatex: string, bibtexContent: string): BibAuditReport {
  const uncommented = stripLatexComments(rawLatex);
  const citedSet = new Set<string>();
  const citeRegex = /\\cite[a-zA-Z]*(?:\[[^\]]*\])*\{([^}]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = citeRegex.exec(uncommented)) !== null) {
    for (const rawKey of match[1].split(',')) {
      const key = rawKey.trim();
      if (key) citedSet.add(key);
    }
  }
  const citedKeys = Array.from(citedSet);

  // Parse BibTeX entries cleanly
  const bibEntries: BibEntrySummary[] = [];
  const seenBibKeys = new Set<string>();
  const duplicateKeys: string[] = [];

  const entryHeaderRegex = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/g;
  const starts: Array<{ entryType: string; key: string; index: number }> = [];
  while ((match = entryHeaderRegex.exec(bibtexContent)) !== null) {
    const entryType = match[1].toLowerCase();
    if (entryType === 'string' || entryType === 'preamble' || entryType === 'comment') continue;
    starts.push({ entryType, key: match[2].trim(), index: match.index });
  }

  for (let i = 0; i < starts.length; i++) {
    const cur = starts[i];
    const nextIdx = i + 1 < starts.length ? starts[i + 1].index : bibtexContent.length;
    const block = bibtexContent.slice(cur.index, nextIdx);

    if (seenBibKeys.has(cur.key)) {
      if (!duplicateKeys.includes(cur.key)) duplicateKeys.push(cur.key);
    } else {
      seenBibKeys.add(cur.key);
    }

    bibEntries.push({
      key: cur.key,
      entryType: cur.entryType,
      title: extractBalancedBibField(block, 'title'),
      author: extractBalancedBibField(block, 'author'),
      year: extractBalancedBibField(block, 'year'),
    });
  }

  const missingKeys = citedKeys.filter((k) => !seenBibKeys.has(k));
  const unusedKeys = Array.from(seenBibKeys).filter((k) => !citedSet.has(k));

  return {
    citedKeys,
    bibEntries,
    missingKeys,
    unusedKeys,
    duplicateKeys,
  };
}
