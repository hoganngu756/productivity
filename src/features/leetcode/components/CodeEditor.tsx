import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import type { Language } from '../logic/problem';
import type { CodeFieldProps } from './CodeField';

const PARSERS: Record<Language, () => Extension> = {
  python: () => [python(), indentUnit.of('    ')],
  java: () => [java(), indentUnit.of('    ')],
  cpp: () => [cpp(), indentUnit.of('    ')],
  javascript: () => [javascript(), indentUnit.of('  ')],
  typescript: () => [javascript({ typescript: true }), indentUnit.of('  ')],
};

/** Marks text that came from outside, so it isn't reported back as an edit. */
const external = Annotation.define<boolean>();

/** Colors are design tokens, so they follow the light and dark themes by themselves. */
const highlighting = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.self], color: 'var(--code-keyword)' },
  { tag: [t.string, t.special(t.string), t.regexp, t.character], color: 'var(--code-string)' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--code-number)' },
  { tag: [t.comment, t.meta], color: 'var(--code-comment)', fontStyle: 'italic' },
  {
    tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)],
    color: 'var(--code-function)',
  },
  { tag: [t.typeName, t.className, t.standard(t.typeName), t.namespace], color: 'var(--code-type)' },
]);

/**
 * CodeMirror, wired to React. It owns its text; `value` only replaces it when it was changed elsewhere, such
 * as in another tab. Give it a key per solution, so each has its own undo history. Escape, then Tab, leaves the editor; Tab alone indents.
 */
export default function CodeEditor({ value, language, onChange }: CodeFieldProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const parser = useRef(new Compartment());
  const latest = useRef({ value, language, onChange });
  latest.current = { value, language, onChange };

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: latest.current.value,
        extensions: [
          lineNumbers(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          syntaxHighlighting(highlighting),
          placeholder('Paste your code'),
          EditorState.tabSize.of(4),
          parser.current.of(PARSERS[latest.current.language]()),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ 'aria-label': 'Solution' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.annotation(external))) latest.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value }, annotations: external.of(true) });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: parser.current.reconfigure(PARSERS[language]()) });
  }, [language]);

  return <div ref={host} className="code-editor" />;
}
