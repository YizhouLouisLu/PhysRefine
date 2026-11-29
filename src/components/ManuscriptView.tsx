import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { diffWordsWithSpace } from 'diff';
import {
  Upload,
  ArrowRight,
  FileText,
  Layers,
  Sparkles,
  Loader2,
  Check,
  X,
  ShieldCheck,
  ShieldAlert,
  FileDiff,
  FolderArchive,
  RotateCcw,
} from 'lucide-react';
import type {
  GlobalPaperContext,
  LatexSelection,
  LoadedLatexProject,
  ManuscriptSection,
  MicroEditResult,
  RefereeCritique,
} from '../types/audit';
import { SAMPLE_MANUSCRIPTS, type SampleManuscript } from '../data/presets';
import { SAMPLE_LABELS_ZH, UI_TEXT, type UiLanguage } from '../i18n/translations';
import { normalizeLatexNewlines, verifyMacroIntegrity } from '../utils/latex';
import { getPreviewSelection, getTextareaSelectionAnchor, makeLatexSelection } from '../utils/latexSelection';
import { parseLatexZipArchive } from '../utils/latexProject';
import { LatexRenderer } from './LatexRenderer';
import { SelectionMicroEdit, type SelectionAnchor } from './SelectionMicroEdit';

interface ManuscriptViewProps {
  lang: UiLanguage;
  activeScopeLatex: string;
  onActiveScopeLatexChange: (next: string) => void;
  activeSection: ManuscriptSection | null;
  onSwitchToFull: () => void;
  paragraphs: string[];
  critiques: RefereeCritique[];
  globalContext: GlobalPaperContext | null;
  loadedProject: LoadedLatexProject | null;
  hasBaselineDiff: boolean;
  onRunGlobalAudit: () => void;
  onOpenGlobalView: () => void;
  onLoadSample: (sample: SampleManuscript) => void;
  onImportFullTex: (
    fullText: string,
    projectMeta?: LoadedLatexProject | null,
    extractedBibtex?: string
  ) => void;
  onImportError: (message: string) => void;
  onDownloadRedlineTex: () => void;
  onResetBaseline: () => void;
  onRunParagraphMicroEdit: (
    paragraphIndex: number,
    instruction: string
  ) => Promise<MicroEditResult>;
  onApplyParagraphMicroEdit: (paragraphIndex: number, nextParagraphLatex: string) => void;
  onRunSelectionMicroEdit: (
    selection: LatexSelection,
    instruction: string,
    signal: AbortSignal
  ) => Promise<MicroEditResult>;
  onApplySelectionMicroEdit: (selection: LatexSelection, replacement: string) => boolean;
  onInspectParagraphCritiques: (paragraphIndex: number) => void;
  disabled: boolean;
}

export const ManuscriptView: React.FC<ManuscriptViewProps> = ({
  lang,
  activeScopeLatex,
  onActiveScopeLatexChange,
  activeSection,
  onSwitchToFull,
  paragraphs,
  critiques,
  globalContext,
  loadedProject,
  hasBaselineDiff,
  onRunGlobalAudit,
  onOpenGlobalView,
  onLoadSample,
  onImportFullTex,
  onImportError,
  onDownloadRedlineTex,
  onResetBaseline,
  onRunParagraphMicroEdit,
  onApplyParagraphMicroEdit,
  onRunSelectionMicroEdit,
  onApplySelectionMicroEdit,
  onInspectParagraphCritiques,
  disabled,
}) => {
  const t = UI_TEXT[lang].manuscript;
  const diffT = UI_TEXT[lang].diff;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectionEdit, setSelectionEdit] = useState<{
    range: LatexSelection;
    anchor: SelectionAnchor;
    source: string;
  } | null>(null);
  const [unsupportedPreviewSelection, setUnsupportedPreviewSelection] = useState(false);

  const closeSelectionEdit = useCallback(() => setSelectionEdit(null), []);
  useEffect(() => {
    closeSelectionEdit();
    setUnsupportedPreviewSelection(false);
  }, [activeScopeLatex, closeSelectionEdit]);

  // Paragraph micro-edit state
  const [activeMicroIdx, setActiveMicroIdx] = useState<number | null>(null);
  const [microInstruction, setMicroInstruction] = useState<string>('');
  const [microLoading, setMicroLoading] = useState(false);
  const [microPreview, setMicroPreview] = useState<{
    paragraphIndex: number;
    originalLatex: string;
    revisedLatex: string;
    rationale: string;
  } | null>(null);
  const [microError, setMicroError] = useState<string | null>(null);
  const [isUnpackingZip, setIsUnpackingZip] = useState(false);

  const wordCount = useMemo(() => {
    const trimmed = activeScopeLatex.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [activeScopeLatex]);

  const equationCount = useMemo(() => {
    const matches = activeScopeLatex.match(
      /\\begin\{(?:equation|align|gather|multline)\*?\}/g
    );
    return matches ? matches.length : 0;
  }, [activeScopeLatex]);

  const critiquesByParagraph = useMemo(() => {
    const map = new Map<number, RefereeCritique[]>();
    for (const c of critiques) {
      const list = map.get(c.paragraphIndex) ?? [];
      list.push(c);
      map.set(c.paragraphIndex, list);
    }
    return map;
  }, [critiques]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (/\.zip$/i.test(file.name)) {
      setIsUnpackingZip(true);
      try {
        const { mergedLatex, mergedBibtex, projectMeta } = await parseLatexZipArchive(file);
        onImportFullTex(mergedLatex, projectMeta, mergedBibtex);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to unpack LaTeX .zip archive.';
        onImportError(msg);
      } finally {
        setIsUnpackingZip(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportFullTex(reader.result, null);
      }
    };
    reader.readAsText(file);
  };

  const openMicroEditor = (idx: number) => {
    closeSelectionEdit();
    setActiveMicroIdx(idx);
    setMicroError(null);
    if (microPreview && microPreview.paragraphIndex !== idx) {
      setMicroPreview(null);
    }
  };

  const closeMicroEditor = () => {
    setActiveMicroIdx(null);
    setMicroInstruction('');
    setMicroPreview(null);
    setMicroError(null);
  };

  // Discard stale preview if the underlying paragraph was edited manually in the source textarea
  useEffect(() => {
    if (
      microPreview &&
      paragraphs[microPreview.paragraphIndex] !== microPreview.originalLatex
    ) {
      setMicroPreview(null);
    }
  }, [paragraphs, microPreview]);

  const handleSourceSelect = (event: React.SyntheticEvent<HTMLTextAreaElement>) => {
    if (disabled || microLoading) return;
    const editor = event.currentTarget;
    const range = makeLatexSelection(editor.value, editor.selectionStart, editor.selectionEnd);
    if (!range) return;
    closeMicroEditor();
    setUnsupportedPreviewSelection(false);
    setSelectionEdit({
      range,
      source: activeScopeLatex,
      anchor: getTextareaSelectionAnchor(editor, range),
    });
  };

  const handlePreviewSelection = (event: React.MouseEvent<HTMLDivElement>, paragraphIndex: number) => {
    if (disabled || microLoading) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      setUnsupportedPreviewSelection(false);
      return;
    }
    const domRange = selection.getRangeAt(0);
    const container = event.currentTarget;
    if (!container.contains(domRange.startContainer) && !container.contains(domRange.endContainer)) return;
    const offsets = container.contains(domRange.startContainer) && container.contains(domRange.endContainer)
      ? getPreviewSelection(paragraphs[paragraphIndex], domRange)
      : null;

    if (!offsets) {
      closeSelectionEdit();
      setUnsupportedPreviewSelection(true);
      return;
    }

    const scope = normalizeLatexNewlines(activeScopeLatex);
    let start = -1;
    let cursor = 0;
    // Locate paragraphs in order so repeated prose maps to the occurrence the user selected.
    for (let index = 0; index <= paragraphIndex; index++) {
      start = scope.indexOf(paragraphs[index], cursor);
      if (start === -1) return;
      cursor = start + paragraphs[index].length;
    }
    const range = {
      start: start + offsets.start,
      end: start + offsets.end,
      latex: offsets.latex,
    };
    closeMicroEditor();
    setUnsupportedPreviewSelection(false);
    setSelectionEdit({ range, source: activeScopeLatex, anchor: domRange.getBoundingClientRect() });
  };

  const executeMicroEdit = async (idx: number, promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || microLoading || disabled) return;
    const orig = paragraphs[idx];
    if (!orig) return;

    setMicroLoading(true);
    setMicroError(null);
    setMicroInstruction(trimmed);
    try {
      const result = await onRunParagraphMicroEdit(idx, trimmed);
      setMicroPreview({
        paragraphIndex: idx,
        originalLatex: orig,
        revisedLatex: result.revisedLatex,
        rationale: result.rationale,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Inline micro-edit failed.';
      setMicroError(msg);
    } finally {
      setMicroLoading(false);
    }
  };

  const handleAcceptMicroEdit = () => {
    if (!microPreview) return;
    onApplyParagraphMicroEdit(microPreview.paragraphIndex, microPreview.revisedLatex);
    closeMicroEditor();
  };

  return (
    <div className="px-6 py-7 lg:px-10 lg:py-8 flex flex-col gap-5 h-full">
      {/* Notion Editorial Page Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[24px] font-semibold text-[#37352F] tracking-tight leading-tight">
              {activeSection ? activeSection.title : t.title}
            </h1>
            {activeSection && (
              <button
                type="button"
                onClick={onSwitchToFull}
                className="text-xs font-medium text-[#787774] hover:text-[#37352F] hover:underline whitespace-nowrap transition-colors"
              >
                {t.switchToFull}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#787774]">
            <span>
              {activeSection
                ? t.editingScopeSection(activeSection.title)
                : t.editingScopeFull}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#55534E]">
              {paragraphs.length} {t.paragraphs}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {wordCount} {t.tokens}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {equationCount} {t.equations}
            </span>
          </div>
        </div>

        {/* Notion Ghost Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <label htmlFor="sample-manuscript-select" className="sr-only">
            {t.loadSample}
          </label>
          <select
            id="sample-manuscript-select"
            disabled={disabled}
            defaultValue=""
            onChange={(e) => {
              const found = SAMPLE_MANUSCRIPTS.find((s) => s.id === e.target.value);
              if (found) onLoadSample(found);
              e.target.value = '';
            }}
            className="rounded-[5px] border border-[#E8E8E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:bg-[#F7F7F5] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15 disabled:opacity-50"
          >
            <option value="" disabled>
              {t.loadSample}
            </option>
            {SAMPLE_MANUSCRIPTS.map((sample) => {
              const zhMeta = SAMPLE_LABELS_ZH[sample.id];
              const labelText =
                lang === 'zh' && zhMeta
                  ? `${zhMeta.subfield}：${zhMeta.title}`
                  : `${sample.subfield}: ${sample.title.replace(/\$/g, '')}`;
              return (
                <option key={sample.id} value={sample.id}>
                  {labelText}
                </option>
              );
            })}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".tex,.zip,.txt,.md"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled || isUnpackingZip}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {isUnpackingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2383E2]" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-[#787774]" />
            )}
            {t.importTex}
          </button>

          {hasBaselineDiff && (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={onDownloadRedlineTex}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#2383E2] hover:bg-[#EBF4FD] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
              >
                <FileDiff className="w-3.5 h-3.5" />
                {t.exportRedline}
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={onResetBaseline}
                title={t.resetBaseline}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
              >
                <RotateCcw className="w-3 h-3" />
                {t.resetBaseline}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={disabled || activeScopeLatex.length === 0}
            onClick={() => onActiveScopeLatexChange('')}
            className="px-2.5 py-1.5 text-xs font-medium text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            {t.clear}
          </button>
        </div>
      </div>

      {/* Multi-File .zip Project Banner (if unpacked from Overleaf / archive) */}
      {loadedProject && (
        <div className="px-4 py-2 rounded-md border border-[#E8E8E5] bg-[#FBFBFA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#55534E]">
          <div className="flex items-center gap-2 min-w-0">
            <FolderArchive className="w-3.5 h-3.5 text-[#2383E2] shrink-0" />
            <span className="truncate font-medium text-[#37352F]">
              {t.projectBanner(
                loadedProject.rootFile,
                loadedProject.includedFiles.length,
                loadedProject.bibKeyCount
              )}
            </span>
          </div>
          {loadedProject.includedFiles.length > 0 && (
            <span className="font-mono text-[11px] text-[#9B9A97] truncate max-w-md">
              {loadedProject.includedFiles.join(', ')}
            </span>
          )}
        </div>
      )}

      {/* Notion Soft Callout Strip for Whole-Paper Context */}
      <div className="px-4 py-2.5 rounded-md bg-[#F7F7F5] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#55534E]">
          <Layers
            className={`w-3.5 h-3.5 shrink-0 ${
              globalContext ? 'text-[#2B7A50]' : 'text-[#9B9A97]'
            }`}
          />
          <span className={globalContext ? 'text-[#245337] font-medium' : 'text-[#787774]'}>
            {globalContext ? t.contextBadgeActive : t.contextBadgeMissing}
          </span>
        </div>

        {globalContext ? (
          <button
            type="button"
            onClick={onOpenGlobalView}
            className="inline-flex items-center gap-1 font-medium text-[#2383E2] hover:underline whitespace-nowrap shrink-0"
          >
            {UI_TEXT[lang].nav.global}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled || activeScopeLatex.trim().length === 0}
            onClick={onRunGlobalAudit}
            className="inline-flex items-center gap-1 font-medium text-[#2383E2] hover:underline whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {t.runGlobalInline}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Split Pane: Raw LaTeX Source | Live KaTeX Typeset Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 flex-1 min-h-[560px]">
        {/* Source Editor */}
        <section className="flex flex-col border border-[#EAEAE7] rounded-lg bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#EFEFED] bg-[#FBFBFA] flex items-center justify-between">
            <span className="text-xs font-medium text-[#55534E]">{t.sourceHeader}</span>
            <span className="text-[11px] text-[#9B9A97]">{t.selectionHint}</span>
          </div>
          <textarea
            value={activeScopeLatex}
            onSelect={handleSourceSelect}
            disabled={disabled}
            onChange={(e) => onActiveScopeLatexChange(e.target.value)}
            spellCheck={false}
            placeholder={t.sourcePlaceholder}
            className="flex-1 w-full min-h-[480px] resize-none p-5 font-mono text-[13px] leading-[1.72] text-[#37352F] bg-white focus:outline-none placeholder:text-[#9B9A97] disabled:bg-[#FBFBFA]"
          />
        </section>

        {/* Live Academic Typeset Preview with Notion Inline Micro-Edit */}
        <section className="flex flex-col border border-[#EAEAE7] rounded-lg bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#EFEFED] bg-[#FBFBFA] flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#55534E]">{t.previewHeader}</span>
            <span className="text-[11px] text-[#9B9A97] truncate">{t.previewSub}</span>
          </div>

          {unsupportedPreviewSelection && (
            <p role="status" className="px-4 py-2 text-xs text-[#B56A14]">{t.selectionEditUnmapped}</p>
          )}
          <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6 max-h-[720px]">
            {paragraphs.length === 0 ? (
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center space-y-2 text-[#787774]">
                <FileText className="w-6 h-6 text-[#D3D3CE]" />
                <p className="text-sm font-medium text-[#37352F]">{t.emptyTitle}</p>
                <p className="text-xs max-w-xs leading-relaxed">{t.emptyBody}</p>
              </div>
            ) : (
              paragraphs.map((para, idx) => {
                const paraCritiques = critiquesByParagraph.get(idx) ?? [];
                const logicCount = paraCritiques.filter(
                  (c) => c.severity === 'Critical Logic'
                ).length;
                const isMicroOpen = activeMicroIdx === idx;
                const activeResult =
                  microPreview && microPreview.paragraphIndex === idx ? microPreview : null;
                const integrity = activeResult
                  ? verifyMacroIntegrity(activeResult.originalLatex, activeResult.revisedLatex)
                  : null;
                const wordDiff = activeResult
                  ? diffWordsWithSpace(activeResult.originalLatex, activeResult.revisedLatex)
                  : null;

                return (
                  <div
                    key={idx}
                    className={`space-y-1.5 group rounded-md transition-colors ${
                      isMicroOpen ? 'bg-[#FBFBFA] p-3 -mx-3 ring-1 ring-[#EAEAE7]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#9B9A97]">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums opacity-70 group-hover:opacity-100 transition-opacity">
                          P{idx + 1}
                        </span>
                        <button
                          type="button"
                          disabled={disabled || microLoading}
                          onClick={() =>
                            isMicroOpen ? closeMicroEditor() : openMicroEditor(idx)
                          }
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium transition-all ${
                            isMicroOpen
                              ? 'bg-[#EBF4FD] text-[#2383E2] opacity-100'
                              : 'text-[#787774] hover:text-[#2383E2] hover:bg-[#EFEFED] opacity-0 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          {t.microEditBtn}
                        </button>
                      </div>

                      {paraCritiques.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onInspectParagraphCritiques(idx)}
                          className={`inline-flex items-center gap-1 font-medium hover:underline ${
                            logicCount > 0 ? 'text-[#D44C47]' : 'text-[#B56A14]'
                          }`}
                        >
                          <span className="font-mono tabular-nums">
                            {paraCritiques.length}{' '}
                            {paraCritiques.length === 1
                              ? t.findingSingular
                              : t.findingPlural}
                          </span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div onMouseUp={(event) => handlePreviewSelection(event, idx)}>
                      <LatexRenderer latex={para} selectableProse />
                    </div>

                    {/* Notion Inline AI Command Bar */}
                    {isMicroOpen && (
                      <div className="mt-3 pt-3 border-t border-[#EAEAE7] space-y-2.5">
                        {/* Quick physics micro-edit presets */}
                        <div className="flex flex-wrap items-center gap-1">
                          {t.microEditPresets.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              disabled={microLoading || disabled}
                              onClick={() => void executeMicroEdit(idx, preset.prompt)}
                              className="px-2 py-1 text-[11px] font-medium text-[#55534E] bg-[#F7F7F5] hover:bg-[#EAEAE7] hover:text-[#37352F] rounded-[4px] transition-colors disabled:opacity-45"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        {/* Custom instruction input */}
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void executeMicroEdit(idx, microInstruction);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            disabled={microLoading || disabled}
                            value={microInstruction}
                            onChange={(e) => setMicroInstruction(e.target.value)}
                            placeholder={t.microEditPlaceholder}
                            className="flex-1 min-w-0 rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-1.5 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
                          />
                          <button
                            type="submit"
                            disabled={
                              microLoading || disabled || microInstruction.trim().length === 0
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                          >
                            {microLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            {microLoading ? t.microEditRunning : t.microEditRun}
                          </button>
                          <button
                            type="button"
                            onClick={closeMicroEditor}
                            className="p-1.5 text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px]"
                            aria-label={t.microEditDiscard}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>

                        {microError && (
                          <div className="text-xs text-[#D44C47] px-2.5 py-1.5 rounded bg-[#FBE4E4]/65">
                            {microError}
                          </div>
                        )}

                        {/* Instant Inline Word Diff Preview */}
                        {activeResult && wordDiff && (
                          <div className="space-y-2 pt-1">
                            <div className="rounded-md bg-[#F7F7F5] p-3 font-mono text-[12px] leading-[1.68] whitespace-pre-wrap break-words text-[#37352F]">
                              {wordDiff.map((part, pIdx) => {
                                if (part.added) {
                                  return (
                                    <ins
                                      key={pIdx}
                                      className="bg-[#DBEDDB] text-[#1C4D2B] no-underline rounded-[3px] px-0.5"
                                    >
                                      {part.value}
                                    </ins>
                                  );
                                }
                                if (part.removed) {
                                  return (
                                    <del
                                      key={pIdx}
                                      className="bg-[#FFE2DD] text-[#8B241E] line-through rounded-[3px] px-0.5"
                                    >
                                      {part.value}
                                    </del>
                                  );
                                }
                                return <React.Fragment key={pIdx}>{part.value}</React.Fragment>;
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="space-y-0.5 min-w-0 flex-1">
                                <p className="text-[#55534E] leading-relaxed">
                                  {activeResult.rationale}
                                </p>
                                {integrity && integrity.totalChecked > 0 && (
                                  <div className="text-[11px]">
                                    {integrity.preserved ? (
                                      <span className="inline-flex items-center gap-1 text-[#2B7A50] font-medium">
                                        <ShieldCheck className="w-3 h-3" />
                                        {diffT.macrosLocked(integrity.totalChecked)}
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[#D44C47] font-medium">
                                        <ShieldAlert className="w-3 h-3" />
                                        {diffT.macrosMissing}
                                        {integrity.missingTokens.join(', ')}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setMicroPreview(null)}
                                  className="px-2.5 py-1 text-xs font-medium text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px]"
                                >
                                  {t.microEditDiscard}
                                </button>
                                <button
                                  type="button"
                                  onClick={handleAcceptMicroEdit}
                                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px]"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  {t.microEditApply}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
      {selectionEdit?.source === activeScopeLatex && (
        <SelectionMicroEdit
          key={`${selectionEdit.range.start}:${selectionEdit.range.end}`}
          lang={lang}
          selection={selectionEdit.range}
          anchor={selectionEdit.anchor}
          disabled={disabled}
          onRun={onRunSelectionMicroEdit}
          onApply={onApplySelectionMicroEdit}
          onClose={closeSelectionEdit}
        />
      )}
    </div>
  );
};
