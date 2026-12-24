import katex from 'katex';

const FUNCTIONS = new Set(['log', 'ln', 'lg', 'min', 'max', 'gcd', 'exp', 'sin', 'cos', 'tan']);
const SYMBOLS = new Set(
  'alpha beta gamma delta epsilon lambda mu pi sigma theta omega phi Gamma Delta Lambda Pi Sigma Theta Omega Phi sum prod'.split(' '),
);
const OPERATORS: Record<string, string> = { '<=': '\\le ', '>=': '\\ge ', '!=': '\\ne ', '->': '\\to ' };
/** Written like functions, drawn around what's inside. */
const WRAPPERS: Record<string, [string, string]> = {
  sqrt: ['\\sqrt{', '}'],
  floor: ['\\lfloor ', '\\rfloor '],
  ceil: ['\\lceil ', '\\rceil '],
};

/** What is inside the bracket opening at `start`, and where to go on. A missing end is the end of the text. */
function bracket(text: string, start: number): { inner: string; end: number } {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return { inner: text.slice(start + 1, i), end: i + 1 };
  }
  return { inner: text.slice(start + 1), end: text.length };
}

/** Turns a formula as people type it, such as "n^2" or "sqrt(n) <= log n", into LaTeX. LaTeX stays as it is. */
export function toLatex(source: string): string {
  if (source.includes('\\')) return source;
  let out = '';
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    const word = /^[A-Za-z]+/.exec(rest)?.[0];
    if (word) {
      const end = i + word.length;
      i = end;
      if (Object.hasOwn(WRAPPERS, word) && source[end] === '(') {
        const { inner, end: next } = bracket(source, end);
        out += WRAPPERS[word][0] + toLatex(inner) + WRAPPERS[word][1];
        i = next;
      } else if (FUNCTIONS.has(word) || SYMBOLS.has(word)) out += `\\${word} `;
      else if (word === 'inf' || word === 'infinity') out += '\\infty ';
      else if (word.length > 2) {
        // A name such as "nums", not n times u times m times s. LaTeX drops spaces, so keep those between words.
        const before = /[\w)] $/.test(source.slice(0, end - word.length)) ? ' ' : '';
        const after = /^ [\w(]/.test(source.slice(end)) ? ' ' : '';
        out += `\\text{${before}${word}${after}}`;
      } else out += word;
      continue;
    }
    const power = /^(\*\*|\^|_)/.exec(rest)?.[0];
    if (power) {
      out += power === '_' ? '_' : '^';
      i += power.length;
      const many = /^[A-Za-z0-9]{2,}/.exec(source.slice(i))?.[0];
      if (source[i] === '(') {
        const { inner, end } = bracket(source, i);
        out += `{${toLatex(inner)}}`;
        i = end;
      } else if (many) {
        out += `{${toLatex(many)}}`;
        i += many.length;
      }
      continue;
    }
    const operator = OPERATORS[rest.slice(0, 2)];
    if (operator) {
      out += operator;
      i += 2;
      continue;
    }
    const c = source[i++];
    if (c === '*') out += '\\cdot ';
    else if (c === '~') out += '\\sim ';
    else out += '{}%#&$'.includes(c) ? `\\${c}` : c;
  }
  return out;
}

/** Browsers leave no gap around names such as log, so "n log n" would read "nlogn". KaTeX marks them with U+2061. */
function spaceNames(el: HTMLElement) {
  const gap = () => {
    const space = document.createElementNS('http://www.w3.org/1998/Math/MathML', 'mspace');
    space.setAttribute('width', '0.17em');
    return space;
  };
  for (const mark of el.querySelectorAll('mo')) {
    if (mark.textContent !== '\u2061') continue;
    // With a subscript or power, as in log₂, the name is wrapped together with it.
    const wrapper = mark.parentElement?.parentElement;
    const wrapped = wrapper && /^(msub|msup|msubsup|munder|mover|munderover)$/.test(wrapper.localName);
    const first = wrapped ? wrapper : mark.previousElementSibling;
    const last = wrapped ? wrapper : mark;
    // Operators and brackets bring their own spacing.
    if (last.nextElementSibling && last.nextElementSibling.localName !== 'mo') last.after(gap());
    if (first?.previousElementSibling && first.previousElementSibling.localName !== 'mo') first.before(gap());
  }
}

/** Draws a formula into `el`. False, with the text as typed, when it can't be read. */
export function drawMath(el: HTMLElement, source: string): boolean {
  try {
    // MathML is drawn by the browser itself, so no extra fonts are needed.
    katex.render(toLatex(source), el, { output: 'mathml', throwOnError: true, strict: 'ignore' });
    spaceNames(el);
    return true;
  } catch {
    el.textContent = source;
    return false;
  }
}
