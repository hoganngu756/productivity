import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, placeholder } from '@codemirror/view';
import { useId, useEffect, useRef } from 'react';
import { LANGUAGE_SUPPORT, codeHighlighter } from '../../../lib/codeLanguages';
import { findWords, finishJump, untilNextAction, useJump, whenShown } from '../../../lib/jump';
import { bestLine } from '../../../lib/search';
import type { Language } from '../logic/problem';
import type { CodeFieldProps } from './CodeField';

const parserFor = (language: Language): Extension => [
  LANGUAGE_SUPPORT[language](),
  indentUnit.of(language === 'javascript' || language === 'typescript' ? '  ' : '    '),
];

/** Marks text that came from outside, so it isn't reported back as an edit. */
const external = Annotation.define<boolean>();

/** Marks what a search found. */
const setFound = StateEffect.define<{ from: number; to: number }[]>();
const found = StateField.define({
  create: () => Decoration.none,
  update(marks, tr) {
    const effect = tr.effects.find((e) => e.is(setFound));
    if (!effect) return marks.map(tr.changes);
    return Decoration.set(effect.value.map(({ from, to }) => Decoration.mark({ class: 'found' }).range(from, to)), true);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** Scrolls to the line with the most of `words`, and marks them there until you do something. */
function showFound(editor: EditorView, words: string[]) {
  const { doc } = editor.state;
  const lines = doc.toString().split('\n');
  const at = bestLine(lines, words);
  if (at < 0) return;
  const { from: start, text } = doc.line(at + 1);
  const marks = findWords(text, words).map(({ from, to }) => ({ from: start + from, to: start + to }));
  const first = Math.min(...marks.map(({ from }) => from), doc.line(at + 1).to);
  editor.dispatch({
    selection: { anchor: first },
    effects: [setFound.of(marks), EditorView.scrollIntoView(first, { y: 'center' })],
  });
  untilNextAction(() => editor.dispatch({ effects: setFound.of([]) }));
}

/**
 * CodeMirror, wired to React. It owns its text; `value` only replaces it when it was changed elsewhere, such
 * as in another tab. Give it a key per solution, so each has its own undo history. Escape, then Tab, leaves the editor; Tab alone indents.
 */
export default function CodeEditor({ place, value, language, onChange }: CodeFieldProps) {
  const hintId = useId();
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
          found,
          placeholder('Paste your code'),
          EditorState.tabSize.of(4),
          parser.current.of(parserFor(latest.current.language)),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ 'aria-label': 'Solution', 'aria-describedby': hintId }),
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
  }, [hintId]);

  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value }, annotations: external.of(true) });
  }, [value]);

  useJump(place, (jump) =>
    whenShown(
      () => view.current?.dom,
      () => {
        finishJump(jump);
        showFound(view.current!, jump.words);
      },
    ),
  );

  useEffect(() => {
    view.current?.dispatch({ effects: parser.current.reconfigure(parserFor(language)) });
  }, [language]);

  return (
    <div className="code-field">
      <p id={hintId} className="field__hint">
        Tab indents. Press Esc, then Tab, to leave.
      </p>
      <div ref={host} className="code-editor" />
    </div>
  );
}
