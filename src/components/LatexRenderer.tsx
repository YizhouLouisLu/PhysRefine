import React, { useMemo } from 'react';
import {
  cleanProseLatex,
  parseLatexForPreview,
  renderKatexToHtml,
} from '../utils/latex';

interface LatexRendererProps {
  latex: string;
  className?: string;
}

function renderInlineLatexString(text: string): React.ReactNode[] {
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
    return <React.Fragment key={i}>{cleanProseLatex(seg.content)}</React.Fragment>;
  });
}

export const LatexRenderer: React.FC<LatexRendererProps> = React.memo(
  ({ latex, className = '' }) => {
    const segments = useMemo(() => parseLatexForPreview(latex), [latex]);

    if (segments.length === 1 && segments[0].type === 'section') {
      return (
        <h3
          className={`font-serif text-[19px] font-semibold text-[#37352F] tracking-tight ${className}`}
        >
          {renderInlineLatexString(segments[0].content)}
        </h3>
      );
    }

    if (segments.length === 1 && segments[0].type === 'subsection') {
      return (
        <h4 className={`font-serif text-[16.5px] font-semibold text-[#37352F] ${className}`}>
          {renderInlineLatexString(segments[0].content)}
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
                {renderInlineLatexString(seg.content)}
              </h3>
            );
          }

          if (seg.type === 'subsection') {
            return (
              <h4
                key={idx}
                className="font-serif text-[16.5px] font-semibold text-[#37352F] mb-1.5"
              >
                {renderInlineLatexString(seg.content)}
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

          return <React.Fragment key={idx}>{cleanProseLatex(seg.content)}</React.Fragment>;
        })}
      </div>
    );
  }
);

LatexRenderer.displayName = 'LatexRenderer';
