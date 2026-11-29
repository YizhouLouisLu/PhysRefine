import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Sigma,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  InspirePaperResult,
  PhysicsCheckCategory,
  PhysicsCheckSeverity,
  PhysicsEquationIssue,
  TargetJournal,
} from '../types/audit';
import { analyzeJournalPreFlight, auditBibtexCitations } from '../utils/physicsChecks';
import { formatParagraphLabel, type UiLanguage } from '../i18n/translations';
import { LatexRenderer } from './LatexRenderer';

type LabSubTab = 'preflight' | 'math' | 'bibtex';

interface PhysicsLabViewProps {
  lang: UiLanguage;
  fullLatex: string;
  targetJournal: TargetJournal;
  conventionsNote: string;
  bibtexContent: string;
  onBibtexContentChange: (next: string) => void;
  mathIssues: PhysicsEquationIssue[];
  isRunningMathAudit: boolean;
  fixingMathIssueId: string | null;
  onRunMathAudit: () => void;
  onFixMathIssue: (issue: PhysicsEquationIssue) => void;
  isBusy: boolean;
}

const CATEGORY_ZH: Record<PhysicsCheckCategory, string> = {
  'Dimensional Analysis': '量纲一致性',
  'Tensor Index & Contraction': '张量指标与缩并',
  'Metric Signature & Signs': '度规号差与正负号',
  'Units & Normalization': '自然单位与归一化因子',
};

function getMathSeverityClass(sev: PhysicsCheckSeverity): string {
  switch (sev) {
    case 'Error':
      return 'text-[#D44C47] font-semibold';
    case 'Warning':
      return 'text-[#B56A14] font-semibold';
    case 'Info':
      return 'text-[#2383E2] font-medium';
  }
}

export const PhysicsLabView: React.FC<PhysicsLabViewProps> = ({
  lang,
  fullLatex,
  targetJournal,
  conventionsNote,
  bibtexContent,
  onBibtexContentChange,
  mathIssues,
  isRunningMathAudit,
  fixingMathIssueId,
  onRunMathAudit,
  onFixMathIssue,
  isBusy,
}) => {
  const isZh = lang === 'zh';
  const [subTab, setSubTab] = useState<LabSubTab>('preflight');

  // INSPIRE-HEP Search State
  const [inspireQuery, setInspireQuery] = useState('');
  const [targetMissingKey, setTargetMissingKey] = useState<string | null>(null);
  const [inspireResults, setInspireResults] = useState<InspirePaperResult[]>([]);
  const [isSearchingInspire, setIsSearchingInspire] = useState(false);
  const [inspireError, setInspireError] = useState<string | null>(null);
  const [copiedBib, setCopiedBib] = useState(false);
  const bibFileInputRef = useRef<HTMLInputElement | null>(null);

  const preflight = useMemo(() => analyzeJournalPreFlight(fullLatex), [fullLatex]);
  const bibAudit = useMemo(
    () => auditBibtexCitations(fullLatex, bibtexContent),
    [fullLatex, bibtexContent]
  );

  const existingBibKeySet = useMemo(
    () => new Set(bibAudit.bibEntries.map((e) => e.key)),
    [bibAudit.bibEntries]
  );

  const runInspireSearch = async (queryStr: string, forMissingKey: string | null = null) => {
    const q = queryStr.trim();
    if (!q || isSearchingInspire) return;
    setInspireQuery(q);
    setTargetMissingKey(forMissingKey);
    setIsSearchingInspire(true);
    setInspireError(null);

    try {
      const res = await fetch(`/api/inspire/search?q=${encodeURIComponent(q)}`);
      const rawText = await res.text();
      let data: { results?: InspirePaperResult[]; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { results?: InspirePaperResult[]; error?: string };
      } catch {
        throw new Error(`INSPIRE-HEP proxy returned unexpected response (${res.status}).`);
      }
      if (!res.ok || !Array.isArray(data.results)) {
        throw new Error(data.error || 'INSPIRE-HEP search failed.');
      }
      setInspireResults(data.results);
      if (data.results.length === 0) {
        setInspireError(
          isZh
            ? 'INSPIRE-HEP 未找到匹配文献，可尝试输入 arXiv 编号（如 2006.11761）或作者姓氏+年份。'
            : 'No records found on INSPIRE-HEP. Try an arXiv ID (e.g. 2006.11761) or author + year.'
        );
      }
    } catch (err: unknown) {
      setInspireError(err instanceof Error ? err.message : 'INSPIRE-HEP request failed.');
    } finally {
      setIsSearchingInspire(false);
    }
  };

  const formatMissingKeyQuery = (key: string): string => {
    // Preserve standard INSPIRE texkeys (e.g., Ryu:2006bv, Maldacena:1997re) intact
    if (/^[A-Za-z-]+:\d{4}[a-z]{1,4}$/.test(key)) return key;
    return key.replace(/[_-]+/g, ' ');
  };

  const handleAppendBibtex = (paper: InspirePaperResult, overrideKey?: string) => {
    const finalKey = overrideKey || paper.citationKey;
    if (existingBibKeySet.has(finalKey)) return;
    let entry = paper.bibtex.trim();
    if (overrideKey && overrideKey !== paper.citationKey) {
      entry = entry.replace(
        /^(@[a-zA-Z]+\s*\{\s*)([^,\s]+)(\s*,)/,
        `$1${overrideKey}$3`
      );
    }
    const next = bibtexContent.trim()
      ? `${bibtexContent.trim()}\n\n${entry}\n`
      : `${entry}\n`;
    onBibtexContentChange(next);
    if (overrideKey && overrideKey === targetMissingKey) {
      setTargetMissingKey(null);
    }
  };

  const handleUploadBibFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onBibtexContentChange(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyBib = async () => {
    if (!bibtexContent.trim()) return;
    try {
      await navigator.clipboard.writeText(bibtexContent);
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    } catch {
      setCopiedBib(false);
    }
  };

  const handleDownloadBib = () => {
    const blob = new Blob([bibtexContent], { type: 'application/x-bibtex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'physrefine-references.bib';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const prlOverBudget = preflight.prlTotalEquivalentWords > preflight.prlLimit;
  const abstractOverPrlChars = preflight.abstractCharCount > 600;

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-7">
      {/* Notion Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold text-[#37352F] tracking-tight leading-tight">
            {isZh ? '理论物理深度核查与投稿合规' : 'Physics Verification & Submission Checks'}
          </h1>
          <p className="text-sm text-[#787774]">
            {isZh
              ? '涵盖投稿前 PRL/PRD/arXiv 合规扫描、公式量纲与张量指标只读校验，以及 BibTeX / INSPIRE-HEP 实时文献检索。'
              : 'Deterministic PRL/PRD/arXiv pre-flight hygiene, read-only tensor/dimensional equation checks, and live INSPIRE-HEP BibTeX auditing.'}
          </p>
        </div>

        {/* Sub-tab Segmented Bar */}
        <div
          className="inline-flex items-center gap-0.5 p-0.5 bg-[#F7F7F5] rounded-[6px] border border-[#EAEAE7] shrink-0"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'preflight'}
            onClick={() => setSubTab('preflight')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
              subTab === 'preflight'
                ? 'bg-white text-[#37352F] shadow-2xs'
                : 'text-[#787774] hover:text-[#37352F]'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            {isZh ? '投稿前合规' : 'Pre-Flight'}
            {preflight.brokenRefs.length + preflight.hygieneIssues.length > 0 && (
              <span className="font-mono text-[11px] text-[#D44C47]">
                ({preflight.brokenRefs.length + preflight.hygieneIssues.length})
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'math'}
            onClick={() => setSubTab('math')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
              subTab === 'math'
                ? 'bg-white text-[#37352F] shadow-2xs'
                : 'text-[#787774] hover:text-[#37352F]'
            }`}
          >
            <Sigma className="w-3.5 h-3.5" />
            {isZh ? '公式量纲与指标' : 'Math Audit'}
            {mathIssues.length > 0 && (
              <span className="font-mono text-[11px] text-[#B56A14]">
                ({mathIssues.length})
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'bibtex'}
            onClick={() => setSubTab('bibtex')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
              subTab === 'bibtex'
                ? 'bg-white text-[#37352F] shadow-2xs'
                : 'text-[#787774] hover:text-[#37352F]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {isZh ? 'BibTeX / INSPIRE' : 'BibTeX & INSPIRE'}
            {bibAudit.missingKeys.length > 0 && (
              <span className="font-mono text-[11px] text-[#D44C47]">
                ({bibAudit.missingKeys.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: JOURNAL PRE-FLIGHT CHECK */}
      {subTab === 'preflight' && (
        <div className="space-y-8">
          {/* Clean Notion Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg bg-[#F7F7F5] p-4 space-y-1">
              <div className="text-[11px] font-medium text-[#787774]">
                {isZh ? 'PRL 等效字数折算' : 'PRL Word Equivalent'}
              </div>
              <div
                className={`text-xl font-semibold font-mono tabular-nums ${
                  prlOverBudget ? 'text-[#D44C47]' : 'text-[#37352F]'
                }`}
              >
                {preflight.prlTotalEquivalentWords}
                <span className="text-xs font-normal text-[#9B9A97]"> / {preflight.prlLimit}</span>
              </div>
              <div className="text-[11px] text-[#787774]">
                {isZh
                  ? `正文 ${preflight.proseWordCount} + 公式折算 ${preflight.equationWordEquivalent} + 图表 ${preflight.figureTableWordEquivalent}`
                  : `${preflight.proseWordCount} prose + ${preflight.equationWordEquivalent} eqs + ${preflight.figureTableWordEquivalent} figs`}
              </div>
            </div>

            <div className="rounded-lg bg-[#F7F7F5] p-4 space-y-1">
              <div className="text-[11px] font-medium text-[#787774]">
                {isZh ? '摘要长度（APS 建议 ≤ 600 字符）' : 'Abstract (APS ≤ 600 chars)'}
              </div>
              <div
                className={`text-xl font-semibold font-mono tabular-nums ${
                  !preflight.hasAbstract
                    ? 'text-[#B56A14]'
                    : abstractOverPrlChars
                    ? 'text-[#B56A14]'
                    : 'text-[#2B7A50]'
                }`}
              >
                {preflight.hasAbstract ? `${preflight.abstractCharCount}` : '—'}
                {preflight.hasAbstract && (
                  <span className="text-xs font-normal text-[#9B9A97]">
                    {' '}
                    {isZh ? '字符' : 'chars'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#787774]">
                {preflight.hasAbstract
                  ? isZh
                    ? `约 ${preflight.abstractWordCount} 词`
                    : `~${preflight.abstractWordCount} words`
                  : isZh
                  ? '未检测到 \\begin{abstract}'
                  : 'No \\begin{abstract} found'}
              </div>
            </div>

            <div className="rounded-lg bg-[#F7F7F5] p-4 space-y-1">
              <div className="text-[11px] font-medium text-[#787774]">
                {isZh ? '交叉引用断链 (\\eqref / \\ref)' : 'Broken Cross-Refs'}
              </div>
              <div
                className={`text-xl font-semibold font-mono tabular-nums ${
                  preflight.brokenRefs.length > 0 ? 'text-[#D44C47]' : 'text-[#2B7A50]'
                }`}
              >
                {preflight.brokenRefs.length}
              </div>
              <div className="text-[11px] text-[#787774]">
                {isZh
                  ? `全篇共 ${preflight.totalLabels} 个 \\label · ${preflight.unusedLabels.length} 个未引用`
                  : `${preflight.totalLabels} labels · ${preflight.unusedLabels.length} unreferenced`}
              </div>
            </div>

            <div className="rounded-lg bg-[#F7F7F5] p-4 space-y-1">
              <div className="text-[11px] font-medium text-[#787774]">
                {isZh ? 'arXiv / 投稿草稿残留检查' : 'Draft & arXiv Hygiene'}
              </div>
              <div
                className={`text-xl font-semibold font-mono tabular-nums ${
                  preflight.hygieneIssues.length > 0 ? 'text-[#D44C47]' : 'text-[#2B7A50]'
                }`}
              >
                {preflight.hygieneIssues.length}
              </div>
              <div className="text-[11px] text-[#787774]">
                {preflight.hygieneIssues.length === 0
                  ? isZh
                    ? '无 TODO / 红字 / 括号失配'
                    : 'Clean — no draft markers'
                  : isZh
                  ? '发现待清理草稿痕迹或环境闭合错误'
                  : 'Action needed before submission'}
              </div>
            </div>
          </div>

          {/* Flat Hairline Diagnostic Checklist */}
          <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EFEFED]">
            {/* Row 1: Target Journal & Length */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[#37352F]">
                  {prlOverBudget ? (
                    <AlertTriangle className="w-4 h-4 text-[#B56A14] shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#2B7A50] shrink-0" />
                  )}
                  <span>
                    {isZh
                      ? `篇幅与公式体量（当前目标：${targetJournal}）`
                      : `Manuscript Length & Equation Budget (${targetJournal})`}
                  </span>
                </div>
                <p className="text-xs text-[#787774] pl-6 leading-relaxed">
                  {isZh
                    ? `共检测到 ${preflight.displayEquationCount} 个独立公式块（${preflight.displayEquationLines} 行，按 APS 标准每行折合 16 词）与 ${preflight.figureTableCount} 个图表环境。若改投 PRL，总等效词数为 ${preflight.prlTotalEquivalentWords} / 3750。`
                    : `Detected ${preflight.displayEquationCount} display equation blocks (${preflight.displayEquationLines} lines × 16 words) and ${preflight.figureTableCount} figure/table environments. PRL equivalent total: ${preflight.prlTotalEquivalentWords} / 3750 words.`}
                </p>
              </div>
            </div>

            {/* Row 2: Broken References */}
            <div className="py-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-[#37352F]">
                {preflight.brokenRefs.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[#D44C47] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#2B7A50] shrink-0" />
                )}
                <span>
                  {isZh ? '公式与章节交叉引用完整性' : 'Cross-Reference Integrity (\\eqref / \\ref)'}
                </span>
              </div>
              {preflight.brokenRefs.length > 0 ? (
                <div className="pl-6 space-y-1 text-xs text-[#7D2622]">
                  <p>
                    {isZh
                      ? '以下引用在正文中出现，但未找到对应的 \\label{...} 定义：'
                      : 'Referenced keys missing a matching \\label{...}:'}
                  </p>
                  <div className="font-mono text-[12px] bg-[#FBE4E4]/60 px-3 py-2 rounded">
                    {preflight.brokenRefs.join(', ')}
                  </div>
                </div>
              ) : (
                <p className="pl-6 text-xs text-[#787774]">
                  {isZh
                    ? '所有 \\eqref 与 \\ref 均能匹配到已定义的 \\label。'
                    : 'Every \\eqref and \\ref resolves to a defined \\label.'}
                </p>
              )}
              {preflight.unusedLabels.length > 0 && (
                <p className="pl-6 text-xs text-[#9B9A97]">
                  {isZh ? '提示 — 以下标签尚未在正文被引用：' : 'Note — unreferenced labels: '}
                  <span className="font-mono text-[#787774]">
                    {preflight.unusedLabels.join(', ')}
                  </span>
                </p>
              )}
            </div>

            {/* Row 3: Draft Markers & Environment Balance */}
            <div className="py-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-[#37352F]">
                {preflight.hygieneIssues.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-[#D44C47] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#2B7A50] shrink-0" />
                )}
                <span>
                  {isZh
                    ? '投稿草稿痕迹（TODO / 红字 / 红线残留）与 LaTeX 环境配对'
                    : 'Draft Hygiene (TODO / red text / redline leftovers) & Environment Matching'}
                </span>
              </div>
              {preflight.hygieneIssues.length === 0 ? (
                <p className="pl-6 text-xs text-[#787774]">
                  {isZh
                    ? '未检测到遗留的 TODO、FIXME、\\color{red}、\\DIFadd 标记，所有 \\begin / \\end 环境均正确闭合。'
                    : 'No leftover TODO, FIXME, \\color{red}, or \\DIFadd tokens found; all \\begin / \\end environments are balanced.'}
                </p>
              ) : (
                <div className="pl-6 space-y-1.5">
                  {preflight.hygieneIssues.map((h, i) => (
                    <div
                      key={`${h.line}-${i}`}
                      className="px-3 py-2 rounded bg-[#F7F7F5] text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[#D44C47] font-semibold">
                          L{h.line} · {h.token}
                        </span>
                        <span className="text-[#55534E] truncate">{h.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: READ-ONLY EQUATION DIMENSIONAL, TENSOR & SIGN AUDITOR */}
      {subTab === 'math' && (
        <div className="space-y-6">
          <div className="rounded-lg bg-[#F7F7F5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#37352F]">
                {isZh
                  ? '只读公式量纲、爱因斯坦指标缩并与度规号差核查'
                  : 'Read-Only Dimensional, Tensor Index & Metric Signature Verifier'}
              </h2>
              <p className="text-xs text-[#787774] leading-relaxed max-w-2xl">
                {isZh
                  ? `对照当前约定「${conventionsNote || '未填写'}」，逐式核验全篇 ${preflight.displayEquationCount} 个独立公式的自由/哑指标配对、自然单位制因子（8πG_N、M_Pl、L_AdS）与左右量纲。默认只读诊断，绝不擅自改动锁定公式。`
                  : `Checks all ${preflight.displayEquationCount} display equations against "${conventionsNote || 'default conventions'}" for Einstein index balance, dimensional consistency, metric signature signs, and 8πG_N / M_Pl / L_AdS factors. Strictly read-only unless you trigger a fix.`}
              </p>
            </div>
            <button
              type="button"
              disabled={isBusy || fullLatex.trim().length === 0}
              onClick={onRunMathAudit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              {isRunningMathAudit ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sigma className="w-3.5 h-3.5" />
              )}
              {isRunningMathAudit
                ? isZh
                  ? '正在核查公式...'
                  : 'Verifying Equations...'
                : isZh
                ? '运行公式与指标只读核查'
                : 'Run Equation Sanity Check'}
            </button>
          </div>

          {mathIssues.length === 0 ? (
            <div className="rounded-lg border border-[#EAEAE7] p-10 text-center space-y-2">
              <Sigma className="w-6 h-6 text-[#9B9A97] mx-auto" />
              <p className="text-sm font-medium text-[#37352F]">
                {isZh ? '尚未发现公式异常（或尚未运行核查）' : 'No Equation Issues Flagged Yet'}
              </p>
              <p className="text-xs text-[#787774] max-w-md mx-auto leading-relaxed">
                {isZh
                  ? '点击上方按钮对整篇手稿执行深度公式校验，排查可能遗漏的 8πG_N、度规正负号漂移或张量指标缩并失误。'
                  : 'Click above to run a read-only mathematical physics verification across all equations in the manuscript.'}
              </p>
            </div>
          ) : (
            <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
              {mathIssues.map((issue) => {
                const isFixing = fixingMathIssueId === issue.id;
                return (
                  <article key={issue.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#787774]">
                        <span className={getMathSeverityClass(issue.severity)}>
                          {issue.severity}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#37352F]">
                          {isZh ? CATEGORY_ZH[issue.category] : issue.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#55534E]">{issue.equationLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#9B9A97]">
                          {formatParagraphLabel(lang, issue.paragraphIndex + 1)}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onFixMathIssue(issue)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                      >
                        {isFixing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        {isFixing
                          ? isZh
                            ? '修复中...'
                            : 'Fixing...'
                          : isZh
                          ? '确认有误并让 Agent 修复'
                          : 'Send Confirmed Fix to Agent 2'}
                      </button>
                    </div>

                    {issue.equationSnippet && (
                      <div className="px-4 py-2.5 rounded-md bg-[#F7F7F5] overflow-x-auto">
                        <LatexRenderer
                          latex={
                            issue.equationSnippet.includes('$') ||
                            issue.equationSnippet.includes('\\begin{')
                              ? issue.equationSnippet
                              : `$$${issue.equationSnippet}$$`
                          }
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-0.5">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-[#787774]">
                          {isZh ? '物理 / 数学诊断' : 'Mathematical Diagnosis'}
                        </div>
                        <p className="text-[13.5px] text-[#37352F] leading-relaxed">
                          {issue.diagnosis}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-[#787774]">
                          {isZh ? '核正建议' : 'Suggested Correction'}
                        </div>
                        <p className="text-[13.5px] text-[#37352F] leading-relaxed">
                          {issue.suggestedFix}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: BIBTEX AUDITOR & LIVE INSPIRE-HEP SEARCH */}
      {subTab === 'bibtex' && (
        <div className="space-y-7">
          {/* BibTeX Audit Metric Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-lg bg-[#F7F7F5] p-3.5 space-y-0.5">
              <div className="text-[11px] text-[#787774]">
                {isZh ? '正文 \\cite 引用键' : 'Cited Keys in .tex'}
              </div>
              <div className="text-lg font-semibold font-mono tabular-nums text-[#37352F]">
                {bibAudit.citedKeys.length}
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F7F5] p-3.5 space-y-0.5">
              <div className="text-[11px] text-[#787774]">
                {isZh ? '已载入 .bib 条目' : 'Loaded .bib Entries'}
              </div>
              <div className="text-lg font-semibold font-mono tabular-nums text-[#37352F]">
                {bibAudit.bibEntries.length}
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F7F5] p-3.5 space-y-0.5">
              <div className="text-[11px] text-[#787774]">
                {isZh ? '缺失引用键（需补全）' : 'Missing in .bib'}
              </div>
              <div
                className={`text-lg font-semibold font-mono tabular-nums ${
                  bibAudit.missingKeys.length > 0 ? 'text-[#D44C47]' : 'text-[#2B7A50]'
                }`}
              >
                {bibAudit.missingKeys.length}
              </div>
            </div>
            <div className="rounded-lg bg-[#F7F7F5] p-3.5 space-y-0.5">
              <div className="text-[11px] text-[#787774]">
                {isZh ? '未被引用的冗余条目' : 'Unused .bib Entries'}
              </div>
              <div className="text-lg font-semibold font-mono tabular-nums text-[#787774]">
                {bibAudit.unusedKeys.length}
              </div>
            </div>
          </div>

          {/* Missing Keys Quick-Lookup Strip */}
          {bibAudit.missingKeys.length > 0 && (
            <div className="rounded-lg border border-[#F3D1D1] bg-[#FBE4E4]/40 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#7D2622]">
                {isZh
                  ? '以下正文 \\cite{} 键在当前 .bib 中缺失 — 点击任意引用键直接去 INSPIRE-HEP 检索补全：'
                  : 'Missing \\cite{} keys not found in your .bib — click any key to search INSPIRE-HEP:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bibAudit.missingKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void runInspireSearch(formatMissingKeyQuery(key), key)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] bg-white border font-mono text-xs text-[#37352F] transition-colors ${
                      targetMissingKey === key
                        ? 'border-[#2383E2] ring-2 ring-[#2383E2]/15'
                        : 'border-[#E8C5C5] hover:border-[#2383E2]'
                    }`}
                  >
                    <Search className="w-3 h-3 text-[#2383E2]" />
                    {key}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Duplicate BibTeX Keys Warning */}
          {bibAudit.duplicateKeys.length > 0 && (
            <div className="rounded-lg border border-[#F0D9B5] bg-[#FDF6EB] px-4 py-3 text-xs text-[#7C4B0C] flex flex-wrap items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-[#B56A14] shrink-0" />
              <span className="font-medium">
                {isZh ? '检测到重复的 .bib 引用键：' : 'Duplicate BibTeX keys detected:'}
              </span>
              <span className="font-mono">{bibAudit.duplicateKeys.join(', ')}</span>
            </div>
          )}

          {/* Live INSPIRE-HEP Search Box */}
          <section className="rounded-lg bg-[#F7F7F5] p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-[#37352F]">
                {isZh ? 'INSPIRE-HEP 实时文献检索与标准 BibTeX 一键补全' : 'Live INSPIRE-HEP Literature & BibTeX Search'}
              </h2>
              <p className="text-xs text-[#787774]">
                {isZh
                  ? '支持按 arXiv 编号（如 2006.11761、hep-th/9711200）、作者姓氏+年份（如 maldacena 1997）或标题关键词直连 INSPIRE-HEP 官方库。'
                  : 'Search INSPIRE-HEP directly by arXiv ID (e.g., 2006.11761, hep-th/9711200), author + year (e.g., maldacena 1997), or title.'}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runInspireSearch(inspireQuery, null);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#9B9A97] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={inspireQuery}
                  onChange={(e) => setInspireQuery(e.target.value)}
                  placeholder={
                    isZh
                      ? '输入 arXiv 编号、作者年份或关键词（例如：ryu takayanagi 2006 或 1905.08762）...'
                      : 'Enter arXiv ID, author + year, or keywords (e.g., ryu takayanagi 2006 or 1905.08762)...'
                  }
                  className="w-full rounded-[5px] border border-[#E3E3DF] bg-white pl-8 pr-3 py-2 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
                />
              </div>
              <button
                type="submit"
                disabled={isSearchingInspire || !inspireQuery.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
              >
                {isSearchingInspire ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                {isZh ? '检索 INSPIRE-HEP' : 'Search INSPIRE'}
              </button>
            </form>

            {inspireError && (
              <p className="text-xs text-[#D44C47]">{inspireError}</p>
            )}

            {inspireResults.length > 0 && (
              <div className="border-t border-[#E6E6E2] divide-y divide-[#E6E6E2]">
                {inspireResults.map((paper) => {
                  const hasCanonicalKey = existingBibKeySet.has(paper.citationKey);
                  const canBindMissingKey =
                    Boolean(targetMissingKey) &&
                    targetMissingKey !== paper.citationKey &&
                    !existingBibKeySet.has(targetMissingKey!);
                  return (
                    <div key={paper.inspireId} className="py-3.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-[13.5px] font-medium text-[#37352F] leading-snug">
                            {paper.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#787774]">
                            <span>{paper.authors.slice(0, 4).join(', ')}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{paper.year}</span>
                            {paper.arxivId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[#2383E2]">
                                  arXiv:{paper.arxivId}
                                </span>
                              </>
                            )}
                            {paper.journal && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{paper.journal}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {paper.citationCount} {isZh ? '引用' : 'cites'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <a
                            href={`https://inspirehep.net/literature/${paper.inspireId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EAEAE7] rounded-[4px]"
                          >
                            INSPIRE
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {canBindMissingKey && targetMissingKey && (
                            <button
                              type="button"
                              onClick={() => handleAppendBibtex(paper, targetMissingKey)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[5px] bg-[#2383E2] text-white hover:bg-[#1B74CE] transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {isZh
                                ? `按缺失键追加 (${targetMissingKey})`
                                : `Add as ${targetMissingKey}`}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={hasCanonicalKey}
                            onClick={() => handleAppendBibtex(paper)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap ${
                              hasCanonicalKey
                                ? 'bg-[#EDF3EC] text-[#245337] cursor-default'
                                : 'bg-white border border-[#E3E3DF] text-[#37352F] hover:bg-[#EFEFED]'
                            }`}
                          >
                            {hasCanonicalKey ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                            {hasCanonicalKey
                              ? isZh
                                ? '已在 .bib 中'
                                : 'In .bib'
                              : isZh
                              ? `追加 (${paper.citationKey})`
                              : `Add (${paper.citationKey})`}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* .bib Database Editor */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#37352F]">
                {isZh ? '当前项目 BibTeX (.bib) 文献库' : 'Project BibTeX (.bib) Database'}
              </h2>
              <div className="flex items-center gap-1.5">
                <input
                  ref={bibFileInputRef}
                  type="file"
                  accept=".bib,.txt"
                  onChange={handleUploadBibFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bibFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#787774]" />
                  {isZh ? '导入 .bib' : 'Import .bib'}
                </button>
                <button
                  type="button"
                  disabled={!bibtexContent.trim()}
                  onClick={handleCopyBib}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] disabled:opacity-45"
                >
                  {copiedBib ? (
                    <Check className="w-3.5 h-3.5 text-[#2B7A50]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#787774]" />
                  )}
                  {copiedBib ? (isZh ? '已复制' : 'Copied') : isZh ? '复制 .bib' : 'Copy .bib'}
                </button>
                <button
                  type="button"
                  disabled={!bibtexContent.trim()}
                  onClick={handleDownloadBib}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] disabled:opacity-45"
                >
                  <Download className="w-3.5 h-3.5 text-[#787774]" />
                  {isZh ? '下载 .bib' : 'Download .bib'}
                </button>
              </div>
            </div>

            <textarea
              rows={10}
              value={bibtexContent}
              onChange={(e) => onBibtexContentChange(e.target.value)}
              spellCheck={false}
              placeholder={
                isZh
                  ? '在此粘贴或导入 .bib 文件（上传 Overleaf .zip 时会自动提取），系统将实时比对正文 \\cite{} 与 .bib 条目...'
                  : 'Paste or import your .bib file here (automatically extracted from Overleaf .zip uploads) to cross-check \\cite{} keys...'
              }
              className="w-full rounded-lg border border-[#EAEAE7] bg-[#FBFBFA] p-4 font-mono text-xs leading-relaxed text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
            />
          </section>
        </div>
      )}
    </div>
  );
};
