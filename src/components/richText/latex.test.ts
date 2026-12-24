import { expect, it } from 'vitest';
import { toLatex, drawMath } from './latex';

it('reads formulas as people type them', () => {
  const cases: [string, string][] = [
    ['O(n log n)', 'O(n \\log  n)'],
    ['2^n', '2^n'],
    ['2^10 + x_12', '2^{10} + x_{12}'],
    ['n^(k + 1)', 'n^{k + 1}'],
    ['O(sqrt(n^(2)))', 'O(\\sqrt{n^{2}})'],
    ['a <= b != c', 'a \\le  b \\ne  c'],
    ['2 * n', '2 \\cdot  n'],
    ['n**2', 'n^2'],
    ['floor(n/2)', '\\lfloor n/2\\rfloor '],
    ['Theta(n)', '\\Theta (n)'],
    ['nums + 1', '\\text{nums} + 1'],
    ['{a}', '\\{a\\}'],
    ['50%', '50\\%'],
    // Unfinished, while still typing.
    ['sqrt(n', '\\sqrt{n}'],
  ];
  for (const [typed, latex] of cases) expect(toLatex(typed), typed).toBe(latex);
});

it('leaves LaTeX alone', () => {
  expect(toLatex('\\frac{n(n+1)}{2}')).toBe('\\frac{n(n+1)}{2}');
});

it('draws a formula, or says it cannot', () => {
  const el = document.createElement('span');
  for (const typed of ['O(n log n)', 'sum_(i=1)^n i', '\\frac{1}{2}', '50% {a} # $ & ~', 'nums[i] <= target']) {
    expect(drawMath(el, typed), typed).toBe(true);
    expect(el.querySelector('math'), typed).toBeTruthy();
  }
  expect(drawMath(el, '\\frac{1')).toBe(false);
  expect(el.textContent).toBe('\\frac{1');
});

it('leaves a gap around names like log, but not before a bracket', () => {
  const el = document.createElement('span');
  const gaps = (typed: string) => {
    drawMath(el, typed);
    return el.querySelectorAll('mspace[width="0.17em"]').length;
  };
  expect(gaps('O(n log n)')).toBe(2);
  expect(gaps('n \\log_2 n')).toBe(2);
  expect(gaps('O(log n)')).toBe(1);
  expect(gaps('log(n)')).toBe(0);
});
