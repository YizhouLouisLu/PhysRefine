import React from 'react';
import { ArrowRight, BookMarked, Layers, Loader2, Play, RefreshCw, Wand2 } from 'lucide-react';
import type {
  GlobalIssue,
  GlobalIssueCategory,
  GlobalPaperContext,
  ManuscriptSection,
} from '../types/audit';
import {
  GLOBAL_ISSUE_CATEGORY_LABELS,
  UI_TEXT,
  type UiLanguage,
} from '../i18n/translations';

interface GlobalContextViewProps {
  lang: UiLanguage;
  globalContext: GlobalPaperContext | null;
  sections: ManuscriptSection[];
  isAnalyzingGlobal: boolean;
  isBusy: boolean;
  fixingMacroId: string | null;
  onRunGlobalAudit: () => void;
  onFixMacroIssue: (issue: GlobalIssue, targetSectionId: string) => void;
  onFixAllMacroIssues: () => void;
  onOpenSection: (sectionId: string) => void;
  onAuditSection: (sectionId: string) => void;
}

function getIssueCategoryStyle(category: GlobalIssueCategory): string {
  switch (category) {
    case 'Cross-Section Logic':
      return 'text-[#D44C47] font-semibold';
    case 'Narrative Coherence':
      return 'text-[#B56A14] font-semibold';
    case 'Symbol / Convention Drift':
      return 'text-[#2383E2] font-semibold';
    case 'Structure / Redundancy':
      return 'text-[#55534E] font-semibold';
  }
}

export const GlobalContextView: React.FC<GlobalContextViewProps> = ({
  lang,
  globalContext,
  sections,
  isAnalyzingGlobal,
  isBusy,
  fixingMacroId,
  onRunGlobalAudit,
  onFixMacroIssue,
  onFixAllMacroIssues,
  onOpenSection,
  onAuditSection,
}) => {
  const t = UI_TEXT[lang].global;

  const findSectionIdByTitle = (name: string): string | null => {
    const lower = name.toLowerCase();
    const match = sections.find(
      (s) =>
        s.title.toLowerCase() === lower ||
        s.title.toLowerCase().includes(lower) ||
        lower.includes(s.title.toLowerCase()) ||
        (s.kind === 'abstract' && (lower.includes('abstract') || lower.includes('摘要')))
    );
    return match ? match.id : null;
  };

  if (isAnalyzingGlobal) {
    return (
      <div className="px-6 py-8 lg:px-12 max-w-4xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-[24px] font-semibold text-[#37352F] tracking-tight">
            {t.loadingTitle}
          </h1>
          <p className="text-sm text-[#787774]">{t.loadingDesc(sections.length)}</p>
        </div>

        <div className="border-t border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="py-5 space-y-3 animate-pulse">
              <div className="h-4 w-44 bg-[#EFEFED] rounded" />
              <div className="h-4 w-full bg-[#F7F7F5] rounded" />
              <div className="h-4 w-4/5 bg-[#F7F7F5] rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!globalContext) {
    return (
      <div className="px-6 py-12 lg:px-12 max-w-3xl mx-auto">
        <div className="rounded-lg bg-[#F7F7F5] p-10 text-center space-y-4">
          <Layers className="w-6 h-6 text-[#9B9A97] mx-auto" />
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-base font-semibold text-[#37352F]">{t.emptyTitle}</h2>
            <p className="text-sm text-[#787774] leading-relaxed">{t.emptyDesc}</p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              disabled={isBusy || sections.length === 0}
              onClick={onRunGlobalAudit}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
            >
              {t.runBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-10">
      {/* Notion Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold text-[#37352F] tracking-tight leading-tight">
            {t.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774] font-mono tabular-nums">
            <span>{globalContext.sectionSummaries.length} sections</span>
            <span aria-hidden="true">·</span>
            <span>{globalContext.symbolGlossary.length} symbols</span>
            <span aria-hidden="true">·</span>
            <span>{globalContext.equationIndex.length} labeled equations</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                globalContext.macroIssues.length > 0
                  ? 'text-[#D44C47] font-semibold'
                  : 'text-[#2B7A50]'
              }
            >
              {globalContext.macroIssues.length} macro issues
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={onRunGlobalAudit}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#787774]" />
          {t.rerunBtn}
        </button>
      </div>

      {/* Thesis & Global Assumptions (Notion Callout Block) */}
      <section className="rounded-lg bg-[#F7F7F5] divide-y divide-[#EAEAE7]">
        <div className="p-5 space-y-1.5">
          <h2 className="text-xs font-semibold text-[#787774]">{t.thesisTitle}</h2>
          <p className="text-[14.5px] text-[#37352F] leading-[1.72]">
            {globalContext.thesisSummary}
          </p>
        </div>

        {globalContext.globalAssumptions.length > 0 && (
          <div className="p-5 space-y-2">
            <h2 className="text-xs font-semibold text-[#787774]">{t.assumptionsTitle}</h2>
            <ul className="space-y-1.5 text-[14px] text-[#37352F] list-disc pl-5">
              {globalContext.globalAssumptions.map((item, idx) => (
                <li key={idx} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Cross-Section Macro Issues */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-[#37352F]">{t.macroIssuesTitle}</h2>
            <span className="text-xs font-mono tabular-nums text-[#9B9A97]">
              · {globalContext.macroIssues.length}
            </span>
          </div>

          {globalContext.macroIssues.length > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onFixAllMacroIssues}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              {fixingMacroId === 'all' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              {fixingMacroId === 'all' ? t.fixingMacroBtn : t.fixAllMacroBtn}
            </button>
          )}
        </div>

        <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {globalContext.macroIssues.length === 0 ? (
            <div className="py-6 text-sm text-[#787774]">{t.noMacroIssues}</div>
          ) : (
            globalContext.macroIssues.map((issue) => {
              const firstMatchedId =
                issue.affectedSections
                  .map(findSectionIdByTitle)
                  .find((id): id is string => id !== null) ??
                sections[0]?.id ??
                null;
              const isFixingThis = fixingMacroId === issue.id;

              return (
                <article key={issue.id} className="py-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774]">
                      <span className={getIssueCategoryStyle(issue.category)}>
                        {GLOBAL_ISSUE_CATEGORY_LABELS[lang][issue.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.affectedLabel}
                        <span className="text-[#37352F] font-medium">
                          {issue.affectedSections.join(', ')}
                        </span>
                      </span>
                    </div>

                    {firstMatchedId && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenSection(firstMatchedId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
                        >
                          {t.jumpSection}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onFixMacroIssue(issue, firstMatchedId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                        >
                          {isFixingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5" />
                          )}
                          {isFixingThis ? t.fixingMacroBtn : t.fixMacroBtn}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-[#787774]">{t.diagnosis}</div>
                      <p className="text-[14px] text-[#37352F] leading-relaxed">
                        {issue.diagnosis}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-[#787774]">{t.suggestedFix}</div>
                      <p className="text-[14px] text-[#37352F] leading-relaxed">
                        {issue.suggestedFix}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* Section-by-Section Narrative Map */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold text-[#37352F]">{t.outlineTitle}</h2>
        <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {globalContext.sectionSummaries.map((item) => {
            const matchedSection =
              sections.find((s) => s.index === item.sectionIndex) ??
              sections.find((s) => s.title.toLowerCase() === item.title.toLowerCase());

            return (
              <div
                key={`${item.sectionIndex}-${item.title}`}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FBFBFA] px-2 -mx-2 rounded transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <BookMarked className="w-3.5 h-3.5 text-[#9B9A97] shrink-0" />
                    <span className="font-semibold text-[#37352F]">{item.title}</span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#55534E]">{item.summary}</p>
                </div>

                {matchedSection && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSection(matchedSection.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap"
                    >
                      {t.jumpSection}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onAuditSection(matchedSection.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#37352F] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
                    >
                      <Play className="w-3 h-3" />
                      {t.auditSectionBtn}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Notion Database-Style Tables: Symbol Glossary & Equation Index */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <section className="space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[#37352F]">{t.symbolsTitle}</h2>
          <div className="border-t border-b border-[#EAEAE7] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAEAE7] text-[#787774]">
                  <th className="py-2 pr-3 font-medium">{t.colSymbol}</th>
                  <th className="py-2 px-3 font-medium">{t.colMeaning}</th>
                  <th className="py-2 pl-3 font-medium">{t.colFirstSeen}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFED]">
                {globalContext.symbolGlossary.map((sym, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="py-2.5 pr-3 font-mono text-[#37352F] whitespace-nowrap">
                      {sym.symbol}
                    </td>
                    <td className="py-2.5 px-3 text-[#55534E] leading-relaxed">
                      {sym.meaning}
                    </td>
                    <td className="py-2.5 pl-3 text-[#9B9A97] whitespace-nowrap">
                      {sym.firstDefinedIn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[#37352F]">{t.equationsTitle}</h2>
          <div className="border-t border-b border-[#EAEAE7] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAEAE7] text-[#787774]">
                  <th className="py-2 pr-3 font-medium">{t.colEqLabel}</th>
                  <th className="py-2 px-3 font-medium">{t.colEqSection}</th>
                  <th className="py-2 pl-3 font-medium">{t.colEqRole}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFED]">
                {globalContext.equationIndex.map((eq, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="py-2.5 pr-3 font-mono text-[#37352F] whitespace-nowrap">
                      {eq.label}
                    </td>
                    <td className="py-2.5 px-3 text-[#9B9A97] whitespace-nowrap">
                      {eq.sectionTitle}
                    </td>
                    <td className="py-2.5 pl-3 text-[#55534E] leading-relaxed">{eq.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
