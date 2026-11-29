import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Square,
  ArrowRight,
  Wand2,
  Loader2,
} from 'lucide-react';
import type { CritiqueSeverity, RefereeCritique } from '../types/audit';
import {
  formatParagraphLabel,
  SEVERITY_LABELS,
  UI_TEXT,
  type UiLanguage,
} from '../i18n/translations';

interface RefereeViewProps {
  lang: UiLanguage;
  activeScopeTitle: string;
  critiques: RefereeCritique[];
  paragraphs: string[];
  selectedCritiqueIds: Set<string>;
  fixingCritiqueId: string | null;
  onToggleCritique: (id: string) => void;
  onSelectAllCritiques: (selectAll: boolean) => void;
  onRunRewriterOnly: () => void;
  onFixSingleCritique: (critique: RefereeCritique) => void;
  onRunFullAudit: () => void;
  status: 'idle' | 'refereeing' | 'rewriting' | 'done';
  isBusy: boolean;
  onJumpToParagraph: (paragraphIndex: number) => void;
}

const SEVERITY_FILTERS: Array<'All' | CritiqueSeverity> = [
  'All',
  'Critical Logic',
  'Style / Fluff',
  'Notation / Convention',
];

function getSeverityTextStyle(severity: CritiqueSeverity): string {
  switch (severity) {
    case 'Critical Logic':
      return 'text-[#D44C47] font-semibold';
    case 'Style / Fluff':
      return 'text-[#B56A14] font-semibold';
    case 'Notation / Convention':
      return 'text-[#2383E2] font-semibold';
  }
}

export const RefereeView: React.FC<RefereeViewProps> = ({
  lang,
  activeScopeTitle,
  critiques,
  paragraphs,
  selectedCritiqueIds,
  fixingCritiqueId,
  onToggleCritique,
  onSelectAllCritiques,
  onRunRewriterOnly,
  onFixSingleCritique,
  onRunFullAudit,
  status,
  isBusy,
  onJumpToParagraph,
}) => {
  const t = UI_TEXT[lang].referee;
  const [severityFilter, setSeverityFilter] = useState<'All' | CritiqueSeverity>('All');

  const counts = useMemo(() => {
    return {
      total: critiques.length,
      logic: critiques.filter((c) => c.severity === 'Critical Logic').length,
      style: critiques.filter((c) => c.severity === 'Style / Fluff').length,
      notation: critiques.filter((c) => c.severity === 'Notation / Convention').length,
    };
  }, [critiques]);

  const filteredCritiques = useMemo(() => {
    if (severityFilter === 'All') return critiques;
    return critiques.filter((c) => c.severity === severityFilter);
  }, [critiques, severityFilter]);

  if (status === 'refereeing') {
    return (
      <div className="px-6 py-8 lg:px-12 max-w-4xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-[24px] font-semibold text-[#37352F] tracking-tight">
            {t.loadingTitle}
          </h1>
          <p className="text-sm text-[#787774]">
            {t.loadingDesc(paragraphs.length, activeScopeTitle)}
          </p>
        </div>

        <div className="border-t border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="py-5 space-y-3 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-3.5 w-24 bg-[#EFEFED] rounded" />
                <div className="h-3.5 w-28 bg-[#EFEFED] rounded" />
              </div>
              <div className="h-10 w-full bg-[#F7F7F5] rounded" />
              <div className="h-4 w-5/6 bg-[#EFEFED] rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (critiques.length === 0) {
    return (
      <div className="px-6 py-12 lg:px-12 max-w-3xl mx-auto">
        <div className="rounded-lg bg-[#F7F7F5] p-10 text-center space-y-4">
          <AlertTriangle className="w-6 h-6 text-[#9B9A97] mx-auto" />
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-[#37352F]">{t.emptyTitle}</h2>
            <p className="text-xs font-medium text-[#787774]">
              {t.scopePrefix}
              {activeScopeTitle}
            </p>
            <p className="text-sm text-[#787774] leading-relaxed">{t.emptyDesc}</p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onRunFullAudit}
              disabled={paragraphs.length === 0 || isBusy}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
            >
              {t.runRefereeBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-6">
      {/* Header & Summary Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold text-[#37352F] tracking-tight leading-tight">
            {t.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774]">
            <span className="font-medium text-[#37352F]">
              {t.scopePrefix}
              {activeScopeTitle}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-[#37352F]">
              {counts.total} {t.findings}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D44C47] font-mono tabular-nums">
              {counts.logic} {SEVERITY_LABELS[lang]['Critical Logic']}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B56A14] font-mono tabular-nums">
              {counts.style} {SEVERITY_LABELS[lang]['Style / Fluff']}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#2383E2] font-mono tabular-nums">
              {counts.notation} {SEVERITY_LABELS[lang]['Notation / Convention']}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              onSelectAllCritiques(selectedCritiqueIds.size < critiques.length)
            }
            className="px-3 py-1.5 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {selectedCritiqueIds.size < critiques.length ? t.selectAll : t.deselectAll}
          </button>
          <button
            type="button"
            disabled={isBusy || selectedCritiqueIds.size === 0}
            onClick={onRunRewriterOnly}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <Wand2 className="w-3.5 h-3.5" />
            {t.rewriteSelected(selectedCritiqueIds.size)}
          </button>
        </div>
      </div>

      {/* Interactive Severity Filter Segmented Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-0.5 p-0.5 bg-[#F7F7F5] rounded-[6px] border border-[#EAEAE7]"
          role="tablist"
        >
          {SEVERITY_FILTERS.map((sev) => {
            const active = severityFilter === sev;
            const label = sev === 'All' ? t.allFilter : SEVERITY_LABELS[lang][sev];
            return (
              <button
                key={sev}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#37352F] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#9B9A97]">{t.toggleHint}</span>
      </div>

      {/* Notion Flat Hairline Critique List */}
      <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
        {filteredCritiques.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#787774]">{t.noFilterMatch}</div>
        ) : (
          filteredCritiques.map((critique) => {
            const checked = selectedCritiqueIds.has(critique.id);
            const isFixingThis = fixingCritiqueId === critique.id;
            return (
              <article
                key={critique.id}
                className={`py-5 transition-opacity ${checked ? 'opacity-100' : 'opacity-55'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#787774] flex-wrap">
                    <button
                      type="button"
                      onClick={() => onToggleCritique(critique.id)}
                      className="inline-flex items-center gap-1.5 text-[#37352F] hover:opacity-80 font-medium"
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#2383E2]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#C7C6C2]" />
                      )}
                      <span className="font-mono tabular-nums">
                        {formatParagraphLabel(lang, critique.paragraphIndex + 1)}
                      </span>
                    </button>
                    <span aria-hidden="true">·</span>
                    <span className={getSeverityTextStyle(critique.severity)}>
                      {SEVERITY_LABELS[lang][critique.severity]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#9B9A97]">{critique.id}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onJumpToParagraph(critique.paragraphIndex)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
                    >
                      {t.inspectDiff}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onFixSingleCritique(critique)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                    >
                      {isFixingThis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      {isFixingThis ? t.fixingThisItem : t.fixThisItem}
                    </button>
                  </div>
                </div>

                {critique.quote && (
                  <div className="mt-3 px-3.5 py-2.5 rounded-md bg-[#F7F7F5] font-mono text-xs text-[#55534E] leading-relaxed overflow-x-auto">
                    &ldquo;{critique.quote}&rdquo;
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#787774]">{t.diagnosis}</div>
                    <p className="text-[14px] text-[#37352F] leading-relaxed">
                      {critique.diagnosis}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#787774]">{t.suggestedFix}</div>
                    <p className="text-[14px] text-[#37352F] leading-relaxed">
                      {critique.suggestedFix}
                    </p>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
