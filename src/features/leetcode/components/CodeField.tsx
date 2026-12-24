import { lazy, Suspense } from 'react';
import type { Language } from '../logic/problem';

export interface CodeFieldProps {
  /** Names it, for a search to jump here. */
  place: string;
  value: string;
  language: Language;
  onChange: (value: string) => void;
}

/** Stands in while the code editor downloads, and stays if it can't be loaded. */
function PlainCode({ value, onChange }: CodeFieldProps) {
  return (
    <textarea
      className="problem-editor__code"
      aria-label="Solution"
      rows={5}
      spellCheck={false}
      placeholder="Paste your code"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// Loaded on demand: the editor is bigger than the rest of the app put together.
const CodeEditor = lazy(() => import('./CodeEditor').catch(() => ({ default: PlainCode })));

export function CodeField(props: CodeFieldProps) {
  return (
    <Suspense fallback={<PlainCode {...props} />}>
      <CodeEditor {...props} />
    </Suspense>
  );
}
