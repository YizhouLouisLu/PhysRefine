import React, { useMemo } from 'react';
import {
  cleanProseLatex,
  parseLatexForPreview,
  renderKatexToHtml,
  type LatexRenderSegment,
} from '../utils/latex';

interface LatexRendererProps {
  latex: string;
  className?: string;
  selectableProse?: boolean;
}

function renderProse(segment: LatexRenderSegment, key: number, baseOffset?: number) {
  const text = cleanProseLatex(segment.content);
  if (baseOffset === undefined || segment.sourceStart === undefined || !text) {
    return <React.Fragment key={key}>{text}</React.Fragment>;
  }
  return (
    <span
      key={key}
      data-prose-start={baseOffset + segment.sourceStart}
      data-prose-length={segment.content.length}
    >
      {text}
    </span>
  );
}

function renderInlineLatexString(text: string, baseOffset?: number): React.ReactNode[] {
  const segments = parseLatexForPreview(text);
  return segments.map((seg, i) => {
    if (seg.type === 'inline-math') {
      const html = renderKatexToHtml(seg.content, false);
      return (
        <span
          key={i}
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return renderProse(seg, i, baseOffset);
  });
}

export const LatexRenderer: React.FC<LatexRendererProps> = React.memo(
  ({ latex, className = '', selectableProse = false }) => {
    const segments = useMemo(() => parseLatexForPreview(latex), [latex]);

    if (segments.length === 1 && segments[0].type === 'section') {
      return (
        <h3
          className={`font-serif text-[19px] font-semibold text-[#37352F] tracking-tight ${className}`}
        >
          {renderInlineLatexString(segments[0].content, selectableProse ? segments[0].sourceStart : undefined)}
        </h3>
      );
    }

    if (segments.length === 1 && segments[0].type === 'subsection') {
      return (
        <h4 className={`font-serif text-[16.5px] font-semibold text-[#37352F] ${className}`}>
          {renderInlineLatexString(segments[0].content, selectableProse ? segments[0].sourceStart : undefined)}
        </h4>
      );
    }

    return (
      <div className={`font-serif text-[15.5px] leading-[1.78] text-[#37352F] ${className}`}>
        {segments.map((seg, idx) => {
          if (seg.type === 'section') {
            return (
              <h3
                key={idx}
                className="font-serif text-[19px] font-semibold text-[#37352F] tracking-tight mb-2"
              >
                {renderInlineLatexString(seg.content, selectableProse ? seg.sourceStart : undefined)}
              </h3>
            );
          }

          if (seg.type === 'subsection') {
            return (
              <h4
                key={idx}
                className="font-serif text-[16.5px] font-semibold text-[#37352F] mb-1.5"
              >
                {renderInlineLatexString(seg.content, selectableProse ? seg.sourceStart : undefined)}
              </h4>
            );
          }

          if (seg.type === 'display-math') {
            const html = renderKatexToHtml(seg.content, true);
            return (
              <div
                key={idx}
                className="my-3.5 flex items-center justify-between gap-4 overflow-x-auto py-1"
              >
                <div
                  className="flex-1 text-center"
                  dangerouslySetInnerHTML={{ __html: html }}
                />
                {seg.label && (
                  <span className="shrink-0 font-mono text-xs text-[#9B9A97] tabular-nums">
                    ({seg.label})
                  </span>
                )}
              </div>
            );
          }

          if (seg.type === 'inline-math') {
            const html = renderKatexToHtml(seg.content, false);
            return (
              <span
                key={idx}
                className="inline-block align-baseline"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }

          return renderProse(seg, idx, selectableProse ? 0 : undefined);
        })}
      </div>
    );
  }
);

LatexRenderer.displayName = 'LatexRenderer';
