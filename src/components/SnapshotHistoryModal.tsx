import React, { useEffect, useMemo, useState } from 'react';
import { diffWordsWithSpace } from 'diff';
import { Clock, FileDiff, History, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { PaperSnapshot } from '../types/audit';
import type { UiLanguage } from '../i18n/translations';

interface SnapshotHistoryModalProps {
  lang: UiLanguage;
  projectTitle: string;
  currentLatex: string;
  snapshots: PaperSnapshot[];
  onClose: () => void;
  onSaveManualSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: PaperSnapshot) => void;
  onSetSnapshotAsBaseline: (snapshot: PaperSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
}

function formatTime(iso: string, lang: UiLanguage): string {
  try {
    return new Date(iso).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SnapshotHistoryModal: React.FC<SnapshotHistoryModalProps> = ({
  lang,
  projectTitle,
  currentLatex,
  snapshots,
  onClose,
  onSaveManualSnapshot,
  onRestoreSnapshot,
  onSetSnapshotAsBaseline,
  onDeleteSnapshot,
}) => {
  const isZh = lang === 'zh';
  const [selectedId, setSelectedId] = useState<string | null>(snapshots[0]?.id ?? null);
  const [newLabel, setNewLabel] = useState('');

  const selectedSnapshot = useMemo(
    () => snapshots.find((s) => s.id === selectedId) ?? snapshots[0] ?? null,
    [snapshots, selectedId]
  );

  const DIFF_CHAR_CAP = 24_000;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isIdentical = Boolean(
    selectedSnapshot && selectedSnapshot.latex.trim() === currentLatex.trim()
  );
  const isTruncated = Boolean(
    selectedSnapshot &&
      (selectedSnapshot.latex.length > DIFF_CHAR_CAP || currentLatex.length > DIFF_CHAR_CAP)
  );

  const wordDiff = useMemo(() => {
    if (!selectedSnapshot || isIdentical) return [];
    const oldSlice = selectedSnapshot.latex.slice(0, DIFF_CHAR_CAP);
    const curSlice = currentLatex.slice(0, DIFF_CHAR_CAP);
    return diffWordsWithSpace(oldSlice, curSlice);
  }, [selectedSnapshot, currentLatex, isIdentical]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      newLabel.trim() ||
      (isZh ? `手动快照 #${snapshots.length + 1}` : `Manual Snapshot #${snapshots.length + 1}`);
    onSaveManualSnapshot(label);
    setNewLabel('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#EAEAE7] rounded-xl shadow-xl w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#EAEAE7] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-[#787774] shrink-0" />
            <h2 className="text-sm font-semibold text-[#37352F] truncate">
              {isZh ? `改稿版本快照 — ${projectTitle}` : `Version History — ${projectTitle}`}
            </h2>
            <span className="text-xs font-mono text-[#9B9A97] tabular-nums">
              · {snapshots.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] rounded"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save New Snapshot Strip */}
        <form
          onSubmit={handleCreate}
          className="px-5 py-3 bg-[#F7F7F5] border-b border-[#EAEAE7] flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder={
              isZh
                ? '输入快照备注（如：arXiv v1 投稿前 / 合并审稿意见 R1）...'
                : 'Snapshot label (e.g., Pre-arXiv v1 / After PRD R1 edits)...'
            }
            className="flex-1 min-w-[200px] rounded-[5px] border border-[#E3E3DF] bg-white px-3 py-1.5 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {isZh ? '保存当前版本快照' : 'Save Snapshot'}
          </button>
        </form>

        {/* Two-Column Notion History Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Timeline List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#EAEAE7] bg-[#FBFBFA] overflow-y-auto p-3 space-y-1">
            {snapshots.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#787774]">
                {isZh
                  ? '暂无快照。每次合并修订或微调段落会自动存档，也可以在上方手动保存。'
                  : 'No snapshots yet. Revisions auto-save here, or create a manual checkpoint above.'}
              </div>
            ) : (
              snapshots.map((snap) => {
                const active = selectedSnapshot?.id === snap.id;
                return (
                  <div
                    key={snap.id}
                    className={`rounded-[6px] p-2.5 transition-colors cursor-pointer group flex items-start justify-between gap-2 ${
                      active ? 'bg-[#EBEBEA]' : 'hover:bg-[#EFEFED]'
                    }`}
                    onClick={() => setSelectedId(snap.id)}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-medium text-[#37352F] truncate">
                        {snap.label}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#787774] font-mono tabular-nums">
                        <Clock className="w-3 h-3 shrink-0 text-[#9B9A97]" />
                        <span>{formatTime(snap.createdAt, lang)}</span>
                        <span>·</span>
                        <span>
                          {snap.wordCount} {isZh ? '词' : 'w'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSnapshot(snap.id);
                      }}
                      className="p-1 text-[#9B9A97] hover:text-[#D44C47] opacity-0 group-hover:opacity-100 rounded transition-opacity shrink-0"
                      aria-label="Delete snapshot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Diff Comparison Pane */}
          <div className="md:col-span-8 flex flex-col min-h-0 bg-white">
            {selectedSnapshot ? (
              <>
                <div className="px-5 py-3 border-b border-[#EFEFED] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[#787774]">
                    {isZh ? '对比：' : 'Comparing: '}
                    <span className="font-medium text-[#37352F]">{selectedSnapshot.label}</span>
                    <span> → </span>
                    <span className="font-medium text-[#37352F]">
                      {isZh ? '当前工作稿' : 'Current Draft'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSetSnapshotAsBaseline(selectedSnapshot)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#55534E] hover:text-[#37352F] hover:bg-[#EFEFED] rounded-[5px]"
                    >
                      <FileDiff className="w-3.5 h-3.5 text-[#2383E2]" />
                      {isZh ? '设为 latexdiff 基线' : 'Set as latexdiff Baseline'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreSnapshot(selectedSnapshot);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isZh ? '回滚到此版本' : 'Restore Version'}
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
                  {isIdentical && (
                    <div className="text-xs text-[#245337] bg-[#EDF3EC] border border-[#D8E7D6] rounded px-3 py-2">
                      {isZh
                        ? '当前工作稿与此快照内容完全一致，暂无词级变更。'
                        : 'Current draft is identical to this snapshot.'}
                    </div>
                  )}
                  {isTruncated && !isIdentical && (
                    <div className="text-xs text-[#787774] bg-[#F7F7F5] rounded px-3 py-1.5">
                      {isZh
                        ? '稿件较长，对比预览仅显示前 24,000 字符；回滚与设为基线均作用于完整全文。'
                        : 'Large manuscript: inline diff preview is capped at 24,000 chars; restore & baseline apply to the full document.'}
                    </div>
                  )}
                  <div className="rounded-md bg-[#F7F7F5] p-4 font-mono text-[12px] leading-[1.68] whitespace-pre-wrap break-words text-[#37352F]">
                    {isIdentical ? (
                      selectedSnapshot.latex.slice(0, DIFF_CHAR_CAP)
                    ) : (
                      wordDiff.map((part, idx) => {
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
                      })
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[#9B9A97] p-8">
                {isZh ? '选择一个历史快照查看与当前稿件的差异' : 'Select a snapshot to compare against your current draft'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
