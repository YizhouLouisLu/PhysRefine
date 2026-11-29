import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { diffWordsWithSpace } from 'diff';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { UI_TEXT, type UiLanguage } from '../i18n/translations';
import type { LatexSelection, MicroEditResult } from '../types/audit';
import { verifyMacroIntegrity } from '../utils/latex';

export interface SelectionAnchor {
  left: number;
  top: number;
  bottom: number;
}

interface SelectionMicroEditProps {
  lang: UiLanguage;
  selection: LatexSelection;
  anchor: SelectionAnchor;
  disabled: boolean;
  onRun: (selection: LatexSelection, instruction: string, signal: AbortSignal) => Promise<MicroEditResult>;
  onApply: (selection: LatexSelection, replacement: string) => boolean;
  onClose: () => void;
}

export function SelectionMicroEdit({ lang, selection, anchor, disabled, onRun, onApply, onClose }: SelectionMicroEditProps) {
  const t = UI_TEXT[lang].manuscript;
  const dialog = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MicroEditResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const diff = useMemo(
    () => result ? diffWordsWithSpace(selection.latex, result.revisedLatex) : [],
    [selection.latex, result]
  );
  const integrity = result && verifyMacroIntegrity(selection.latex, result.revisedLatex);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const { width, height } = element.getBoundingClientRect();
    const margin = 8;
    const below = anchor.bottom + margin;
    const above = anchor.top - height - margin;
    const top = below + height <= window.innerHeight || above < margin ? below : above;
    element.style.left = `${Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin))}px`;
    element.style.top = `${Math.max(margin, Math.min(top, window.innerHeight - height - margin))}px`;
  }, [anchor, result, error, loading]);

  useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !dialog.current?.contains(event.target)) onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'Tab' && !event.shiftKey && event.target instanceof Node && !dialog.current?.contains(event.target)) {
        const first = dialog.current?.querySelector<HTMLButtonElement>('button:not([disabled])');
        if (first) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  useEffect(() => () => request.current?.abort(), []);

  const run = async (prompt: string) => {
    if (!prompt.trim() || disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const suggestion = await onRun(selection, prompt.trim(), controller.signal);
      if (!controller.signal.aborted) setResult(suggestion);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : t.microEditFailed);
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-label={t.selectionEditTitle}
      className="fixed z-[70] w-[360px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-auto overscroll-contain rounded-lg border border-[#E3E3DF] bg-white p-3 text-[#37352F] shadow-xl"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold">
          <Sparkles className="size-3.5 text-[#2383E2]" />
          {t.selectionEditTitle}
        </span>
        <button type="button" aria-label={t.microEditDiscard} onClick={onClose}
          className="rounded p-1 text-[#787774] hover:bg-[#EFEFED] hover:text-[#37352F]">
          <X className="size-3.5" />
        </button>
      </div>
      <div className="mt-2 max-h-24 overflow-auto rounded bg-[#F7F7F5] p-2 font-mono text-xs whitespace-pre-wrap break-words">
        {selection.latex}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {t.selectionEditPresets.map(({ label, prompt }) => (
          <button key={label} type="button" disabled={disabled || loading} onClick={() => void run(prompt)}
            className="rounded bg-[#F7F7F5] px-2 py-1 text-xs font-medium hover:bg-[#EAEAE7] disabled:opacity-45">
            {label}
          </button>
        ))}
      </div>
      <form className="mt-2 flex gap-1.5" onSubmit={(event) => {
        event.preventDefault();
        void run(instruction);
      }}>
        <input
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          aria-label={t.selectionEditPlaceholder}
          placeholder={t.selectionEditPlaceholder}
          disabled={disabled || loading}
          className="min-w-0 flex-1 rounded border border-[#E3E3DF] px-2 py-1.5 text-xs focus:border-[#2383E2] focus:outline-none"
        />
        <button type="submit" disabled={disabled || loading || !instruction.trim()}
          className="rounded bg-[#2383E2] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1B74CE] disabled:opacity-45">
          {t.microEditRun}
        </button>
      </form>
      {loading && (
        <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-[#55534E]">
          <Loader2 className="size-3.5 animate-spin" /> {t.microEditRunning}
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-[#D44C47]">{error}</p>}
      {result && (
        <div className="mt-3 space-y-2 border-t border-[#EFEFED] pt-2.5">
          <h3 className="text-xs font-medium">{t.selectionEditChanges}</h3>
          <div className="max-h-40 overflow-auto rounded bg-[#F7F7F5] p-2 font-mono text-xs whitespace-pre-wrap break-words">
            {diff.map((part, i) =>
              part.added ? <ins key={i} className="bg-[#DBEDDB] text-[#1C4D2B] no-underline">{part.value}</ins>
              : part.removed ? <del key={i} className="bg-[#FFE2DD] text-[#8B241E]">{part.value}</del>
              : <span key={i}>{part.value}</span>
            )}
          </div>
          {result.rationale && <p className="text-xs text-[#55534E]">{result.rationale}</p>}
          {integrity && !integrity.preserved && (
            <p role="alert" className="text-xs text-[#D44C47]">
              {UI_TEXT[lang].diff.macrosMissing} {integrity.missingTokens.join(', ')}
            </p>
          )}
          <div className="flex justify-end">
            <button type="button" disabled={disabled || result.revisedLatex === selection.latex || integrity?.preserved === false}
              onClick={() => {
                if (onApply(selection, result.revisedLatex)) onClose();
                else setError(t.microEditStale);
              }}
              className="inline-flex items-center gap-1 rounded bg-[#2383E2] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1B74CE] disabled:opacity-45">
              <Check className="size-3.5" /> {t.selectionEditApply}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
