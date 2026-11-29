import JSZip from 'jszip';
import { diffArrays } from 'diff';
import type { LoadedLatexProject, RebuttalItem, TargetJournal } from '../types/audit';

function normalizeZipPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+/g, '/');
}

function dirnamePosix(p: string): string {
  const idx = p.lastIndexOf('/');
  return idx === -1 ? '' : p.slice(0, idx);
}

function joinPosix(baseDir: string, rel: string): string {
  const cleaned = rel.replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = (baseDir ? `${baseDir}/${cleaned}` : cleaned).split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function countBibEntries(bibContent: string): number {
  const matches = bibContent.match(/@[a-zA-Z]+\s*\{\s*[^,\s]+\s*,/g);
  return matches ? matches.length : 0;
}

/**
 * Unpacks an Overleaf / multi-file LaTeX .zip archive in-browser, detects the root .tex file,
 * recursively resolves \input{...} and \include{...}, and indexes any .bib files.
 */
export async function parseLatexZipArchive(file: File): Promise<{
  mergedLatex: string;
  mergedBibtex: string;
  projectMeta: LoadedLatexProject;
}> {
  const zip = await JSZip.loadAsync(file);
  const texFiles = new Map<string, string>();
  const bibFiles: string[] = [];
  const bibChunks: string[] = [];
  let bibKeyCount = 0;

  const entries = Object.values(zip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    const normPath = normalizeZipPath(entry.name);
    if (
      normPath.startsWith('__MACOSX/') ||
      normPath.includes('/__MACOSX/') ||
      normPath.endsWith('.DS_Store')
    ) {
      continue;
    }

    if (/\.tex$/i.test(normPath)) {
      const content = await entry.async('string');
      texFiles.set(normPath, content.replace(/\r\n/g, '\n'));
    } else if (/\.bib$/i.test(normPath)) {
      const content = await entry.async('string');
      bibFiles.push(normPath);
      bibChunks.push(`% Source: ${normPath}\n${content.replace(/\r\n/g, '\n').trim()}`);
      bibKeyCount += countBibEntries(content);
    }
  }

  if (texFiles.size === 0) {
    throw new Error('No .tex files were found inside the uploaded .zip archive.');
  }

  // Pick root .tex file: prioritize files containing \documentclass and \begin{document}
  const scored = Array.from(texFiles.entries()).map(([filePath, content]) => {
    let score = 0;
    const base = filePath.split('/').pop()?.toLowerCase() ?? '';
    if (/\\documentclass\b/.test(content)) score += 50;
    if (/\\begin\{document\}/.test(content)) score += 40;
    if (/^(main|paper|manuscript|draft|article)\.tex$/.test(base)) score += 20;
    if (!filePath.includes('/')) score += 10;
    return { filePath, content, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const rootPath = scored[0].filePath;

  const includedFiles: string[] = [];
  const unmatchedIncludes: string[] = [];

  const lookupTexFile = (currentFile: string, rawTarget: string): string | null => {
    const target = rawTarget.trim().replace(/^["']|["']$/g, '');
    if (!target) return null;
    const baseDir = dirnamePosix(currentFile);
    const candidates = [
      joinPosix(baseDir, target),
      joinPosix(baseDir, target.endsWith('.tex') ? target : `${target}.tex`),
      normalizeZipPath(target),
      normalizeZipPath(target.endsWith('.tex') ? target : `${target}.tex`),
    ];

    for (const cand of candidates) {
      if (texFiles.has(cand)) return cand;
    }

    // Fallback: match by basename if folder nesting differs in archive
    const targetBase = (target.endsWith('.tex') ? target : `${target}.tex`).split('/').pop();
    if (targetBase) {
      for (const key of texFiles.keys()) {
        if (key.endsWith(`/${targetBase}`) || key === targetBase) {
          return key;
        }
      }
    }
    return null;
  };

  const resolveRecursively = (filePath: string, stack: Set<string>): string => {
    const raw = texFiles.get(filePath) ?? '';
    const lines = raw.split('\n');
    const outputLines: string[] = [];

    for (const line of lines) {
      // Skip commented-out \input / \include lines
      const commentIdx = line.search(/(?<!\\)%/);
      const codePart = commentIdx === -1 ? line : line.slice(0, commentIdx);
      const match = codePart.match(/^[\t ]*\\(?:input|include)\{([^}]+)\}[\t ]*$/);

      if (!match) {
        outputLines.push(line);
        continue;
      }

      const rawTarget = match[1];
      const resolvedPath = lookupTexFile(filePath, rawTarget);
      if (!resolvedPath) {
        unmatchedIncludes.push(rawTarget);
        outputLines.push(line);
        continue;
      }

      if (stack.has(resolvedPath)) {
        outputLines.push(`% [PhysRefine] Skipped circular include: ${resolvedPath}`);
        continue;
      }

      if (!includedFiles.includes(resolvedPath)) {
        includedFiles.push(resolvedPath);
      }

      const nextStack = new Set(stack);
      nextStack.add(resolvedPath);
      const childContent = resolveRecursively(resolvedPath, nextStack);
      outputLines.push(
        `% >>> PhysRefine included: ${resolvedPath}\n${childContent.trim()}\n% <<< PhysRefine end: ${resolvedPath}`
      );
    }

    return outputLines.join('\n');
  };

  const mergedLatex = resolveRecursively(rootPath, new Set([rootPath]));
  const mergedBibtex = bibChunks.join('\n\n');

  return {
    mergedLatex,
    mergedBibtex,
    projectMeta: {
      archiveName: file.name,
      rootFile: rootPath,
      includedFiles,
      bibFiles,
      bibKeyCount,
      unmatchedIncludes,
    },
  };
}

const LATEXDIFF_PREAMBLE = `%DIF PREAMBLE EXTENSION ADDED BY PHYSREFINE (latexdiff-compatible)
\\RequirePackage[normalem]{ulem}
\\RequirePackage{color}
\\providecommand{\\DIFadd}[1]{{\\protect\\color{blue}\\uwave{#1}}}
\\providecommand{\\DIFdel}[1]{{\\protect\\color{red}\\sout{#1}}}
\\providecommand{\\DIFaddbegin}{}
\\providecommand{\\DIFaddend}{}
\\providecommand{\\DIFdelbegin}{}
\\providecommand{\\DIFdelend}{}
\\providecommand{\\DIFaddFL}[1]{\\DIFadd{#1}}
\\providecommand{\\DIFdelFL}[1]{\\DIFdel{#1}}
%DIF END PREAMBLE EXTENSION`;

/**
 * Splits a LaTeX body into atomic diffable tokens so \DIFadd / \DIFdel never slice inside
 * a LaTeX macro (\cite{...}, \eqref{...}, \label{...}), section heading, or math block.
 */
function tokenizeLatexForRedline(text: string): string[] {
  const pattern =
    /(\\begin\{(?:equation|align|gather|multline|eqnarray)\*?\}[\s\S]*?\\end\{(?:equation|align|gather|multline|eqnarray)\*?\}|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|(?<!\\)\$(?:\\.|[^$\\])+\$|\\(?:sub)*section\*?\{[^}]+\}|\\(?:begin|end)\{[^}]+\}|\\(?:cite|eqref|ref|label)(?:\[[^\]]*\])?\{[^}]+\}|\\[a-zA-Z@]+|\n\n+|\s+|[^\s\\$]+)/g;
  const tokens: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

function isStructuralOrMathToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return true;
  if (/^\\begin\{|^\\end\{|^\\(?:sub)*section\*?\{|^\\label\{/.test(trimmed)) return true;
  if (/^\\\[|^\$\$/.test(trimmed)) return true;
  return false;
}

function wrapDiffSegment(tokens: string[], kind: 'add' | 'del'): string {
  const out: string[] = [];
  let proseBuffer = '';

  const flushProse = () => {
    if (!proseBuffer) return;
    const leadMatch = proseBuffer.match(/^(\s*)/);
    const trailMatch = proseBuffer.match(/(\s*)$/);
    const leading = leadMatch ? leadMatch[1] : '';
    const trailing = trailMatch ? trailMatch[1] : '';
    const core = proseBuffer.slice(leading.length, proseBuffer.length - trailing.length);
    if (core.length === 0) {
      out.push(proseBuffer);
    } else if (kind === 'add') {
      out.push(`${leading}\\DIFaddbegin \\DIFadd{${core}}\\DIFaddend ${trailing}`);
    } else {
      out.push(`${leading}\\DIFdelbegin \\DIFdel{${core}}\\DIFdelend ${trailing}`);
    }
    proseBuffer = '';
  };

  for (const tok of tokens) {
    if (tok.includes('\n\n') || isStructuralOrMathToken(tok)) {
      flushProse();
      if (tok.trim().startsWith('\\begin{') && /equation|align|gather|multline/.test(tok)) {
        if (kind === 'add') {
          out.push(`\\DIFaddbegin\n${tok}\n\\DIFaddend`);
        } else {
          // Keep deleted display equations commented safely or wrapped in red color block
          out.push(`{\\color{red}\n${tok}\n}`);
        }
      } else if (kind === 'add') {
        out.push(tok);
      } else if (!tok.trim()) {
        out.push(tok);
      } else {
        out.push(`% [DIFdel structural] ${tok.replace(/\n/g, '\n% ')}`);
      }
    } else {
      proseBuffer += tok;
    }
  }
  flushProse();
  return out.join('');
}

/**
 * Generates an Overleaf / pdflatex-compilable latexdiff-style redline .tex document
 * comparing baselineLatex (before revisions) against revisedLatex (after revisions).
 */
export function generateLatexdiffTex(baselineLatex: string, revisedLatex: string): string {
  const normBase = baselineLatex.replace(/\r\n/g, '\n');
  const normRev = revisedLatex.replace(/\r\n/g, '\n');

  const docStartRegex = /\\begin\{document\}/;
  const docEndRegex = /\\end\{document\}/;

  const revStartMatch = docStartRegex.exec(normRev);
  const baseStartMatch = docStartRegex.exec(normBase);

  let preamble = '';
  let baseBody = normBase;
  let revBody = normRev;
  let suffix = '';

  if (revStartMatch) {
    preamble = normRev.slice(0, revStartMatch.index).trimEnd();
    const afterStartRev = normRev.slice(revStartMatch.index + revStartMatch[0].length);
    const revEndMatch = docEndRegex.exec(afterStartRev);
    if (revEndMatch) {
      revBody = afterStartRev.slice(0, revEndMatch.index);
      suffix = afterStartRev.slice(revEndMatch.index);
    } else {
      revBody = afterStartRev;
      suffix = '\n\\end{document}\n';
    }

    if (baseStartMatch) {
      const afterStartBase = normBase.slice(baseStartMatch.index + baseStartMatch[0].length);
      const baseEndMatch = docEndRegex.exec(afterStartBase);
      baseBody = baseEndMatch ? afterStartBase.slice(0, baseEndMatch.index) : afterStartBase;
    }
  } else {
    preamble = `\\documentclass[aps,prd,onecolumn,nofootinbib]{revtex4-2}\n\\usepackage{amsmath,amssymb}`;
    suffix = '\n\\end{document}\n';
  }

  const baseTokens = tokenizeLatexForRedline(baseBody);
  const revTokens = tokenizeLatexForRedline(revBody);
  const changes = diffArrays(baseTokens, revTokens);

  const diffedBody = changes
    .map((part) => {
      const vals = part.value;
      if (part.added) return wrapDiffSegment(vals, 'add');
      if (part.removed) return wrapDiffSegment(vals, 'del');
      return vals.join('');
    })
    .join('');

  return `${preamble}\n\n${LATEXDIFF_PREAMBLE}\n\n\\begin{document}${diffedBody}${suffix}`;
}

export function exportRebuttalLetterMarkdown(
  items: RebuttalItem[],
  targetJournal: TargetJournal
): string {
  const header = [
    `# Response to Referees (${targetJournal})`,
    '',
    'Dear Editor and Referees,',
    '',
    'We thank the referees for their careful reading of our manuscript and for their constructive comments. Below we address each point in detail and summarize the corresponding revisions made to the manuscript.',
    '',
  ].join('\n');

  const body = items
    .map((item, idx) => {
      const loc = item.patchedLocation
        ? `\n*Manuscript revision location:* ${item.patchedLocation}\n`
        : item.targetSectionTitle && item.targetSectionTitle !== 'General'
        ? `\n*Target section:* ${item.targetSectionTitle}\n`
        : '';
      return [
        `## ${idx + 1}. ${item.refereeLabel} — ${item.priority} (${item.id})`,
        '',
        `> ${item.originalComment.replace(/\n/g, '\n> ')}`,
        loc,
        `**Response:** ${item.draftResponse}`,
        '',
      ].join('\n');
    })
    .join('\n');

  const footer =
    'We hope that these clarifications and revisions satisfactorily address all points raised. We look forward to your favorable consideration.\n\nSincerely,\nThe Authors\n';

  return `${header}${body}${footer}`;
}

function escapeLatexText(text: string): string {
  // Keep inline math $...$ untouched while escaping bare special characters (#, %, &, _) in prose
  const parts = text.split(/((?<!\\)\$(?:\\.|[^$\\])+\$)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // Inside $...$ math span
      return part.replace(/(?<!\\)([#%&])/g, '\\$1').replace(/(?<!\\)_/g, '\\_');
    })
    .join('');
}

export function exportRebuttalLetterTex(
  items: RebuttalItem[],
  targetJournal: TargetJournal
): string {
  const blocks = items
    .map((item, idx) => {
      const locLine = item.patchedLocation
        ? `\\textit{Location of revision: ${escapeLatexText(item.patchedLocation)}.}\\\\[4pt]\n`
        : '';
      return `\\subsection*{Point ${idx + 1} (${escapeLatexText(item.refereeLabel)} --- ${item.priority})}
\\begin{quote}
\\textit{${escapeLatexText(item.originalComment)}}
\\end{quote}
${locLine}\\textbf{Response:} ${escapeLatexText(item.draftResponse)}
`;
    })
    .join('\n');

  return `\\documentclass[11pt]{article}
\\usepackage[margin=1in]{geometry}
\\usepackage{amsmath,amssymb}
\\usepackage{xcolor}

\\begin{document}

\\section*{Response to Referees --- ${escapeLatexText(targetJournal)}}

Dear Editor and Referees,

We thank the referees for their careful evaluation of our manuscript and for their insightful comments. Below we provide a point-by-point response detailing how each comment has been addressed in the revised manuscript.

${blocks}
\\vspace{1em}
We trust that these revisions address all concerns raised by the referees and look forward to the further evaluation of our manuscript.

\\medskip
\\noindent Sincerely,\\\\
The Authors

\\end{document}
`;
}
