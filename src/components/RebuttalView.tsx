import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  MessageSquareReply,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ManuscriptSection,
  RebuttalItem,
  RebuttalPriority,
  TargetJournal,
} from '../types/audit';
import { UI_TEXT, type UiLanguage } from '../i18n/translations';
import {
  exportRebuttalLetterMarkdown,
  exportRebuttalLetterTex,
} from '../utils/latexProject';

interface RebuttalViewProps {
  lang: UiLanguage;
  targetJournal: TargetJournal;
  sections: ManuscriptSection[];
  rawReportText: string;
  onRawReportTextChange: (next: string) => void;
  items: RebuttalItem[];
  onParseReport: () => void;
  onPatchItem: (item: RebuttalItem, targetSectionId: string) => void;
  onUpdateItemResponse: (id: string, nextResponse: string) => void;
  onToggleResolveItem: (id: string) => void;
  onClearItems: () => void;
  onJumpToSectionDiff: (sectionId: string) => void;
  isParsing: boolean;
  patchingItemId: string | null;
  isBusy: boolean;
}

const SAMPLE_REFEREE_REPORT = `Referee Report (First Round):

The manuscript investigates holographic entanglement entropy and the island phase transition in an AdS3/CFT2 setup coupled to a thermal bath. While the overall calculation is interesting and potentially suitable for publication, several important issues must be addressed before I can recommend acceptance:

1. [Major] In the derivation of the generalized entropy and the island saddle point, the authors drop backreaction of the bulk quantum matter fields and invoke the semiclassical limit, yet the Abstract and Discussion read as though the Page-curve transition is established non-perturbatively. Please state the exact regime of validity (c G_N << 1, large-N / probe approximation) explicitly in the derivation and align the claims in the Abstract/Conclusion accordingly.

2. [Minor] There appears to be a notation inconsistency in Newton's constant and the AdS radius across sections (bare G vs. G_N, and setting L = 1 implicitly in one section while keeping it explicit elsewhere). Please unify the normalization and clarify the Gibbons-Hawking-York boundary term conventions.

3. [Typo] Several paragraphs contain overly promotional phrasing ("remarkable interplay", "delves into") that does not fit the journal's concise technical style. Please tighten the prose and ensure punctuation after displayed equations is consistent.`;

function getPriorityTextClass(priority: RebuttalPriority): string {
  switch (priority) {
    case 'Major':
      return 'text-[#D44C47] font-semibold';
    case 'Minor':
      return 'text-[#B56A14] font-semibold';
    case 'Typo':
      return 'text-[#787774] font-medium';
  }
}

function resolveBestSectionId(
  sections: ManuscriptSection[],
  targetTitle: string
): string {
  if (sections.length === 0) return 'full';
  const lower = targetTitle.toLowerCase();
  if (!lower || lower === 'general') {
    const firstContent = sections.find((s) => s.kind !== 'preamble');
    return firstContent ? firstContent.id : sections[0].id;
  }
  const exact = sections.find((s) => s.title.toLowerCase() === lower);
  if (exact) return exact.id;
  const partial = sections.find(
    (s) =>
      s.title.toLowerCase().includes(lower) ||
      lower.includes(s.title.toLowerCase()) ||
      (s.kind === 'abstract' && (lower.includes('abstract') || lower.includes('摘要')))
  );
  if (partial) return partial.id;
  const firstContent = sections.find((s) => s.kind !== 'preamble');
  return firstContent ? firstContent.id : sections[0].id;
}

export const RebuttalView: React.FC<RebuttalViewProps> = ({
  lang,
  targetJournal,
  sections,
  rawReportText,
  onRawReportTextChange,
  items,
  onParseReport,
  onPatchItem,
  onUpdateItemResponse,
  onToggleResolveItem,
  onClearItems,
  onJumpToSectionDiff,
  isParsing,
  patchingItemId,
  isBusy,
}) => {
  const t = UI_TEXT[lang].rebuttal;
  const [sectionOverrides, setSectionOverrides] = useState<Record<string, string>>({});
  const [copiedLetter, setCopiedLetter] = useState(false);

  const stats = useMemo(() => {
    const major = items.filter((i) => i.priority === 'Major').length;
    const handled = items.filter((i) => i.status === 'patched' || i.status === 'resolved').length;
    return { total: items.length, major, handled };
  }, [items]);

  const handleCopyMarkdown = async () => {
    if (items.length === 0) return;
    try {
      const md = exportRebuttalLetterMarkdown(items, targetJournal);
      await navigator.clipboard.writeText(md);
      setCopiedLetter(true);
      setTimeout(() => setCopiedLetter(false), 1800);
    } catch {
      setCopiedLetter(false);
    }
  };

  const handleExportTex = () => {
    if (items.length === 0) return;
    const tex = exportRebuttalLetterTex(items, targetJournal);
    const blob = new Blob([tex], { type: 'application/x-tex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'physrefine-response-to-referees.tex';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-8">
      {/* Notion Editorial Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold text-[#37352F] tracking-tight leading-tight">
            {t.title}
          </h1>
          <p className="text-sm text-[#787774] max-w-2xl leading-relaxed">
            {items.length > 0
              ? t.summaryTotal(stats.total, stats.major, stats.handled)
              : t.subtitle}
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedLetter ? (
                <Check className="w-3.5 h-3.5 text-[#2B7A50]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#787774]" />
              )}
              {copiedLetter ? t.copied : t.copyMarkdown}
            </button>
            <button
              type="button"
              onClick={handleExportTex}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportTex}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={onClearItems}
              className="px-2.5 py-1.5 text-xs font-medium text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              {t.clearItems}
            </button>
          </div>
        )}
      </div>

      {/* Paste Raw Referee Report Callout */}
      <section className="rounded-lg bg-[#F7F7F5] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="raw-referee-report-input"
            className="text-xs font-semibold text-[#37352F]"
          >
            {t.inputLabel}
          </label>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRawReportTextChange(SAMPLE_REFEREE_REPORT)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EAEAE7] rounded-[4px] transition-colors whitespace-nowrap"
          >
            <FileText className="w-3 h-3 text-[#787774]" />
            {t.loadSampleReport}
          </button>
        </div>

        <textarea
          id="raw-referee-report-input"
          rows={items.length > 0 ? 4 : 6}
          disabled={isBusy}
          value={rawReportText}
          onChange={(e) => onRawReportTextChange(e.target.value)}
          placeholder={t.inputPlaceholder}
          className="w-full rounded-[6px] border border-[#E3E3DF] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 resize-y"
        />

        <div className="flex items-center justify-end">
          <button
            type="button"
            disabled={isBusy || rawReportText.trim().length === 0}
            onClick={onParseReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
          >
            {isParsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isParsing ? t.parsingBtn : t.parseBtn}
          </button>
        </div>
      </section>

      {/* Decomposed Point-by-Point Rebuttal Items */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-[#EAEAE7] p-10 text-center space-y-3">
          <MessageSquareReply className="w-6 h-6 text-[#9B9A97] mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-sm font-semibold text-[#37352F]">{t.emptyTitle}</h2>
            <p className="text-xs text-[#787774] leading-relaxed">{t.emptyDesc}</p>
          </div>
        </div>
      ) : (
        <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {items.map((item, idx) => {
            const selectedSecId =
              sectionOverrides[item.id] ??
              item.patchedSectionId ??
              resolveBestSectionId(sections, item.targetSectionTitle);
            const isPatchingThis = patchingItemId === item.id;
            const isResolved = item.status === 'resolved';

            return (
              <article
                key={item.id}
                className={`py-6 space-y-4 transition-opacity ${
                  isResolved ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {/* Row Header: Meta + Target Section + Patch / Resolve Controls */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774]">
                    <span className="font-mono tabular-nums font-semibold text-[#37352F]">
                      #{idx + 1} · {item.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#55534E] font-medium">{item.refereeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={getPriorityTextClass(item.priority)}>
                      {t.priorityLabels[item.priority]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.status === 'resolved'
                          ? 'text-[#2B7A50] font-medium'
                          : item.status === 'patched'
                          ? 'text-[#2383E2] font-medium'
                          : 'text-[#9B9A97]'
                      }
                    >
                      {item.status === 'resolved'
                        ? t.markedResolved
                        : item.status === 'patched'
                        ? `${t.patchedTag}${item.patchedLocation ? ` (${item.patchedLocation})` : ''}`
                        : t.openTag}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {sections.length > 0 && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#787774]">
                        <span className="hidden sm:inline">{t.targetSectionLabel}</span>
                        <select
                          aria-label={t.targetSectionLabel}
                          disabled={isBusy}
                          value={selectedSecId}
                          onChange={(e) =>
                            setSectionOverrides((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="max-w-[180px] rounded-[5px] border border-[#E3E3DF] bg-white px-2 py-1 text-xs text-[#37352F] focus:border-[#2383E2] focus:outline-none"
                        >
                          {sections.map((sec) => (
                            <option key={sec.id} value={sec.id}>
                              {sec.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isBusy || sections.length === 0}
                      onClick={() => onPatchItem(item, selectedSecId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                    >
                      {isPatchingThis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      {isPatchingThis ? t.patchingBtn : t.patchBtn}
                    </button>

                    {item.patchedSectionId && (
                      <button
                        type="button"
                        onClick={() => onJumpToSectionDiff(item.patchedSectionId!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.viewDiffBtn}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleResolveItem(item.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-[5px] border transition-colors whitespace-nowrap shrink-0 ${
                        isResolved
                          ? 'bg-[#EDF3EC] border-[#CFE2CC] text-[#245337]'
                          : 'bg-white border-[#E3E3DF] text-[#55534E] hover:bg-[#F7F7F5]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isResolved ? t.markedResolved : t.markResolved}
                    </button>
                  </div>
                </div>

                {/* Referee Comment Blockquote */}
                <div className="px-4 py-3 rounded-md bg-[#F7F7F5] text-[13px] text-[#37352F] leading-relaxed">
                  &ldquo;{item.originalComment}&rdquo;
                </div>

                {/* Action Plan + Editable Point-by-Point English Response */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 space-y-1.5">
                    <div className="text-xs font-medium text-[#787774]">{t.actionPlanLabel}</div>
                    <p className="text-[13px] text-[#37352F] leading-relaxed">
                      {item.actionPlan}
                    </p>
                  </div>

                  <div className="lg:col-span-7 space-y-1.5">
                    <label
                      htmlFor={`rebuttal-draft-${item.id}`}
                      className="block text-xs font-medium text-[#787774]"
                    >
                      {t.responseDraftLabel}
                    </label>
                    <textarea
                      id={`rebuttal-draft-${item.id}`}
                      rows={4}
                      value={item.draftResponse}
                      onChange={(e) => onUpdateItemResponse(item.id, e.target.value)}
                      className="w-full rounded-md border border-[#E8E8E5] bg-[#FBFBFA] px-3 py-2 text-[13px] leading-relaxed text-[#37352F] focus:border-[#2383E2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 resize-y"
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
