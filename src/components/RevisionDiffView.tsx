import React, { useMemo, useState } from 'react';
import { diffWordsWithSpace } from 'diff';
import {
  Check,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FileDiff,
  ShieldAlert,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import type { RevisionBlock, StyleRule } from '../types/audit';
import { verifyMacroIntegrity } from '../utils/latex';
import {
  DEFAULT_RULE_ZH,
  formatParagraphLabel,
  UI_TEXT,
  type UiLanguage,
} from '../i18n/translations';
import { LatexRenderer } from './LatexRenderer';

type DiffMode = 'inline' | 'side-by-side' | 'typeset';

interface RevisionDiffViewProps {
  lang: UiLanguage;
  activeScopeTitle: string;
  revisions: RevisionBlock[];
  rules: StyleRule[];
  acceptedIndices: Set<number>;
  onToggleAccept: (paragraphIndex: number) => void;
  onAcceptAll: (accept: boolean) => void;
  onUpdateRevisedLatex: (paragraphIndex: number, nextLatex: string) => void;
  onApplyToManuscript: () => void;
  onDownloadFullTex: () => void;
  onDownloadRedlineTex: () => void;
  onRunFullAudit: () => void;
  status: 'idle' | 'refereeing' | 'rewriting' | 'done';
  isBusy: boolean;
  focusedParagraph: number | null;
}

export const RevisionDiffView: React.FC<RevisionDiffViewProps> = ({
  lang,
  activeScopeTitle,
  revisions,
  rules,
  acceptedIndices,
  onToggleAccept,
  onAcceptAll,
  onUpdateRevisedLatex,
  onApplyToManuscript,
  onDownloadFullTex,
  onDownloadRedlineTex,
  onRunFullAudit,
  status,
  isBusy,
  focusedParagraph,
}) => {
  const t = UI_TEXT[lang].diff;
  const [diffMode, setDiffMode] = useState<DiffMode>('inline');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const ruleMap = useMemo(() => {
    const map = new Map<string, StyleRule>();
    for (const r of rules) map.set(r.id, r);
    return map;
  }, [rules]);

  const assembledScopeLatex = useMemo(() => {
    return revisions
      .map((rev) =>
        acceptedIndices.has(rev.paragraphIndex) ? rev.revisedLatex : rev.originalLatex
      )
      .join('\n\n');
  }, [revisions, acceptedIndices]);

  const stats = useMemo(() => {
    const modified = revisions.filter(
      (r) => r.originalLatex.trim() !== r.revisedLatex.trim()
    ).length;
    const accepted = acceptedIndices.size;
    return { total: revisions.length, modified, accepted };
  }, [revisions, acceptedIndices]);

  const wordDiffsByIndex = useMemo(() => {
    if (diffMode !== 'inline') return null;
    const map = new Map<number, ReturnType<typeof diffWordsWithSpace>>();
    for (const block of revisions) {
      map.set(
        block.paragraphIndex,
        diffWordsWithSpace(block.originalLatex, block.revisedLatex)
      );
    }
    return map;
  }, [revisions, diffMode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(assembledScopeLatex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (status === 'rewriting') {
    return (
      <div className="px-6 py-8 lg:px-12 max-w-4xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-[24px] font-semibold text-[#37352F] tracking-tight">
            {t.loadingTitle}
          </h1>
          <p className="text-sm text-[#787774]">{t.loadingDesc}</p>
        </div>

        <div className="border-t border-[#EAEAE7] divide-y divide-[#EAEAE7]">
          {[0, 1, 2].map((row) => (
            <div key={row} className="py-5 space-y-3 animate-pulse">
              <div className="h-3.5 w-48 bg-[#EFEFED] rounded" />
              <div className="h-20 w-full bg-[#F7F7F5] rounded" />
              <div className="h-4 w-3/4 bg-[#EFEFED] rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (revisions.length === 0) {
    return (
      <div className="px-6 py-12 lg:px-12 max-w-3xl mx-auto">
        <div className="rounded-lg bg-[#F7F7F5] p-10 text-center space-y-4">
          <FileCheck2 className="w-6 h-6 text-[#9B9A97] mx-auto" />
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
              disabled={isBusy}
              className="px-4 py-2 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
            >
              {t.runPipelineBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-6">
      {/* Header & Global Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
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
              {t.revisedCount(stats.modified, stats.total)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {t.acceptedCount(stats.accepted, stats.total)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onAcceptAll(stats.accepted < stats.total)}
            className="px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
          >
            {stats.accepted < stats.total ? t.acceptAll : t.revertAll}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#2B7A50]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#787774]" />
            )}
            {copied ? t.copied : t.copyLatex}
          </button>
          <button
            type="button"
            onClick={onDownloadFullTex}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#787774]" />
            {t.downloadTex}
          </button>
          <button
            type="button"
            onClick={onDownloadRedlineTex}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2383E2] bg-white border border-[#CFE2F7] hover:bg-[#F0F7FF] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
          >
            <FileDiff className="w-3.5 h-3.5" />
            {t.downloadRedlineTex}
          </button>
          <button
            type="button"
            onClick={onApplyToManuscript}
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
          >
            {t.applyToManuscript}
          </button>
        </div>
      </div>

      {/* Diff Display Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-0.5 p-0.5 bg-[#F7F7F5] rounded-[6px] border border-[#EAEAE7]"
          role="tablist"
        >
          {(
            [
              { id: 'inline', label: t.modeInline },
              { id: 'side-by-side', label: t.modeSideBySide },
              { id: 'typeset', label: t.modeTypeset },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={diffMode === tab.id}
              onClick={() => setDiffMode(tab.id)}
              className={`px-3 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                diffMode === tab.id
                  ? 'bg-white text-[#37352F] shadow-2xs'
                  : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#9B9A97]">{t.legend}</span>
      </div>

      {/* Paragraph Revision Blocks */}
      <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EAEAE7]">
        {revisions.map((block) => {
          const isAccepted = acceptedIndices.has(block.paragraphIndex);
          const isModified = block.originalLatex.trim() !== block.revisedLatex.trim();
          const integrity = verifyMacroIntegrity(block.originalLatex, block.revisedLatex);
          const isEditing = editingIndex === block.paragraphIndex;
          const isFocused = focusedParagraph === block.paragraphIndex;

          const wordDiff =
            !isEditing && diffMode === 'inline'
              ? wordDiffsByIndex?.get(block.paragraphIndex) ?? []
              : null;

          return (
            <section
              key={block.paragraphIndex}
              id={`revision-paragraph-${block.paragraphIndex}`}
              className={`py-6 space-y-4 transition-colors rounded-md ${
                isFocused ? 'bg-[#F0F7FF]/60 px-4 -mx-4' : ''
              }`}
            >
              {/* Block Metadata & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774]">
                  <span className="font-mono tabular-nums font-semibold text-[#37352F]">
                    {formatParagraphLabel(lang, block.paragraphIndex + 1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={isModified ? 'text-[#2383E2] font-medium' : 'text-[#9B9A97]'}>
                    {isModified ? t.revised : t.unchanged}
                  </span>
                  {integrity.totalChecked > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      {integrity.preserved ? (
                        <span className="inline-flex items-center gap-1 text-[#2B7A50] font-medium">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {t.macrosLocked(integrity.totalChecked)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#D44C47] font-semibold">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {t.macrosMissing}
                          {integrity.missingTokens.join(', ')}
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingIndex(isEditing ? null : block.paragraphIndex)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#787774]" />
                    {isEditing ? t.closeEditor : t.editLatex}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleAccept(block.paragraphIndex)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[5px] border transition-colors whitespace-nowrap ${
                      isAccepted
                        ? 'bg-[#EDF3EC] border-[#CFE2CC] text-[#245337] hover:bg-[#E1ECE0]'
                        : 'bg-white border-[#E3E3DF] text-[#55534E] hover:bg-[#F7F7F5]'
                    }`}
                  >
                    {isAccepted ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        {t.accepted}
                      </>
                    ) : (
                      <>
                        <Undo2 className="w-3.5 h-3.5" />
                        {t.keepingOriginal}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Direct Revised LaTeX Editor Override */}
              {isEditing ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#55534E]">
                    {t.directOverride(block.paragraphIndex + 1)}
                  </label>
                  <textarea
                    rows={6}
                    value={block.revisedLatex}
                    onChange={(e) =>
                      onUpdateRevisedLatex(block.paragraphIndex, e.target.value)
                    }
                    className="w-full rounded-md border border-[#E3E3DF] bg-[#FBFBFA] p-3.5 font-mono text-xs leading-relaxed text-[#37352F] focus:border-[#2383E2] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
                  />
                </div>
              ) : diffMode === 'inline' && wordDiff ? (
                <div className="rounded-md bg-[#F7F7F5] p-4 font-mono text-[12.5px] leading-[1.72] whitespace-pre-wrap break-words text-[#37352F]">
                  {wordDiff.map((part, idx) => {
                    if (part.added) {
                      return (
                        <ins
                          key={idx}
                          className="bg-[#DBEDDB] text-[#1C4D2B] no-underline rounded-[3px] px-0.5"
                        >
                          {part.value}
                        </ins>
                      );
                    }
                    if (part.removed) {
                      return (
                        <del
                          key={idx}
                          className="bg-[#FFE2DD] text-[#8B241E] line-through rounded-[3px] px-0.5"
                        >
                          {part.value}
                        </del>
                      );
                    }
                    return <React.Fragment key={idx}>{part.value}</React.Fragment>;
                  })}
                </div>
              ) : diffMode === 'side-by-side' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[#787774]">
                      {t.originalLatex}
                    </div>
                    <pre className="rounded-md bg-[#F7F7F5] p-3.5 font-mono text-xs leading-relaxed text-[#55534E] whitespace-pre-wrap break-words overflow-x-auto">
                      {block.originalLatex}
                    </pre>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-[#37352F]">
                      {t.revisedLatex}
                    </div>
                    <pre className="rounded-md border border-[#EAEAE7] bg-white p-3.5 font-mono text-xs leading-relaxed text-[#37352F] whitespace-pre-wrap break-words overflow-x-auto">
                      {block.revisedLatex}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-[#787774]">
                      {t.originalTypeset}
                    </div>
                    <div className="rounded-md bg-[#F7F7F5] p-4">
                      <LatexRenderer latex={block.originalLatex} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-[#37352F]">
                      {t.revisedTypeset}
                    </div>
                    <div className="rounded-md border border-[#EAEAE7] bg-white p-4">
                      <LatexRenderer latex={block.revisedLatex} />
                    </div>
                  </div>
                </div>
              )}

              {/* Rationale & Applied Rules (unboxed Notion metadata) */}
              <div className="space-y-1.5 pt-0.5">
                <p className="text-[13px] leading-relaxed text-[#55534E]">
                  <span className="font-medium text-[#37352F]">{t.rationaleLabel}</span>
                  {block.rationale}
                </p>
                {block.appliedRuleIds.length > 0 && (
                  <p className="text-xs text-[#787774]">
                    <span className="font-medium text-[#55534E]">
                      {t.appliedRulesLabel}
                    </span>
                    {block.appliedRuleIds
                      .map((id) => {
                        const r = ruleMap.get(id);
                        if (!r) return id;
                        if (lang === 'zh' && !r.isCustom) {
                          return DEFAULT_RULE_ZH[r.id]?.label ?? r.label;
                        }
                        return r.label;
                      })
                      .join(' · ')}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
