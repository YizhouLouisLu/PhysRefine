import type { LatexSelection } from '../types/audit';
import { proseBoundary } from './latex';

export function makeLatexSelection(source: string, start: number, end: number): LatexSelection | null {
  if (start < 0 || end > source.length || start >= end) return null;
  const slice = source.slice(start, end);
  const latex = slice.trim();
  if (!latex) return null;
  const first = start + slice.length - slice.trimStart().length;
  return { start: first, end: first + latex.length, latex };
}

function previewBoundary(
  paragraph: string,
  fragment: HTMLElement,
  node: Node,
  offset: number,
  edge: 'start' | 'end'
): number | null {
  const from = Number(fragment.dataset.proseStart);
  const length = Number(fragment.dataset.proseLength);
  const preceding = document.createRange();
  preceding.selectNodeContents(fragment);
  preceding.setEnd(node, offset);
  const boundary = proseBoundary(paragraph.slice(from, from + length), preceding.toString().length, edge);
  return boundary === null ? null : from + boundary;
}

export function getPreviewSelection(paragraph: string, range: Range) {
  const findFragment = (node: Node) => {
    const element = node instanceof Element ? node : node.parentElement;
    return element?.closest<HTMLElement>('[data-prose-start]');
  };
  const first = findFragment(range.startContainer);
  const last = findFragment(range.endContainer);
  if (!first || !last || first.closest('h3,h4') !== last.closest('h3,h4')) return null;

  const start = previewBoundary(paragraph, first, range.startContainer, range.startOffset, 'start');
  const end = previewBoundary(paragraph, last, range.endContainer, range.endOffset, 'end');
  return start === null || end === null ? null : makeLatexSelection(paragraph, start, end);
}

export function getTextareaSelectionAnchor(textarea: HTMLTextAreaElement, selection: LatexSelection) {
  const bounds = textarea.getBoundingClientRect();
  const computed = getComputedStyle(textarea);
  const mirror = document.createElement('div');
  for (const property of [
    'font', 'font-kerning', 'letter-spacing', 'word-spacing', 'line-height',
    'padding', 'tab-size', 'direction', 'text-indent',
  ]) {
    mirror.style.setProperty(property, computed.getPropertyValue(property));
  }
  Object.assign(mirror.style, {
    position: 'fixed',
    visibility: 'hidden',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    width: `${textarea.clientWidth}px`,
    left: `${bounds.left + textarea.clientLeft - textarea.scrollLeft}px`,
    top: `${bounds.top + textarea.clientTop - textarea.scrollTop}px`,
  });
  const text = document.createTextNode(textarea.value);
  mirror.append(text);
  document.body.append(mirror);
  const range = document.createRange();
  range.setStart(text, selection.start);
  range.setEnd(text, selection.end);
  const rects = Array.from(range.getClientRects());
  mirror.remove();

  const line = rects.find((rect) => rect.bottom >= bounds.top && rect.top <= bounds.bottom);
  return line
    ? { left: line.left, top: Math.max(bounds.top, line.top), bottom: Math.min(bounds.bottom, line.bottom) }
    : { left: bounds.left, top: bounds.top, bottom: bounds.top + 24 };
}
