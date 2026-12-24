import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { LANGUAGE_SUPPORT, codeHighlighter } from '../../../lib/codeLanguages';
import type { Language } from '../logic/problem';
import type { CodeFieldProps } from './CodeField';

const parserFor = (language: Language): Extension => [
  LANGUAGE_SUPPORT[language](),
  indentUnit.of(language === 'javascript' || language === 'typescript' ? '  ' : '    '),
];

/** Marks text that came from outside, so it isn't reported back as an edit. */
const external = Annotation.define<boolean>();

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
          syntaxHighlighting(codeHighlighter),
          placeholder('Paste your code'),
          EditorState.tabSize.of(4),
          parser.current.of(parserFor(latest.current.language)),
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
    view.current?.dispatch({ effects: parser.current.reconfigure(parserFor(language)) });
  }, [language]);

  return <div ref={host} className="code-editor" />;
}
