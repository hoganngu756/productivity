/**
 * Whether a place in a text field is on the first and on the last line that shows, counting lines that wrap. The
 * browser doesn't tell, so this lays out a copy of the text.
 */
export function linesAt(field: HTMLTextAreaElement, at: number): { first: boolean; last: boolean } {
  const { value } = field;
  const style = getComputedStyle(field);
  const copy = document.createElement('div');
  Object.assign(copy.style, {
    position: 'absolute',
    visibility: 'hidden',
    boxSizing: 'border-box',
    width: `${field.offsetWidth}px`,
    padding: style.padding,
    font: style.font,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  });
  const mark = () => document.createElement('span');
  const [start, here, end] = [mark(), mark(), mark()];
  copy.append(start, value.slice(0, at), here, value.slice(at), end);
  // Something to stand on after a line break.
  end.textContent = '\u200b';
  document.body.append(copy);
  const [top, middle, bottom] = [start, here, end].map((el) => el.offsetTop);
  copy.remove();
  return {
    first: middle === top && !value.slice(0, at).includes('\n'),
    last: middle === bottom && !value.slice(at).includes('\n'),
  };
}

/** Up or down to another text, at about the same distance from the start of the line. */
export function enterFrom(from: HTMLTextAreaElement | HTMLInputElement, to: HTMLTextAreaElement, direction: 1 | -1) {
  const before = from.value.slice(0, from.selectionStart ?? 0);
  const column = before.length - (before.lastIndexOf('\n') + 1);
  const { value } = to;
  let at: number;
  if (direction === 1) {
    const end = value.indexOf('\n');
    at = Math.min(column, end < 0 ? value.length : end);
    if (!linesAt(to, at).first) at = 0;
  } else {
    at = Math.min(value.lastIndexOf('\n') + 1 + column, value.length);
    if (!linesAt(to, at).last) at = value.length;
  }
  to.focus();
  to.setSelectionRange(at, at);
}
