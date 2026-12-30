import { useId, useState, type FormEvent } from 'react';
import { useFilePicker } from '../components/useFilePicker';
import { useModal } from '../components/useModal';
import { SUBJECTS, type Subject } from '../features/notes';
import type { Setup } from './setup';

interface Props {
  /** Null for the welcome. */
  setup: Setup | null;
  onSave: (setup: Setup) => void;
  /** Says how it went. */
  onImport: (text: string) => Promise<{ message: string; imported: boolean }>;
  onClose: () => void;
}

/** Asks which fields someone is in: as a welcome the first time, and from Settings after that. */
export function SetupDialog({ setup, onSave, onImport, onClose }: Props) {
  const titleId = useId();
  const [subjects, setSubjects] = useState<Subject[]>(setup?.subjects ?? []);
  const [leetcode, setLeetcode] = useState(true);
  const [result, setResult] = useState({ message: '', imported: false });
  const { input, open } = useFilePicker('Backup file', (text) => void onImport(text).then(setResult));
  // After that, Settings itself has it.
  const askLeetcode = !setup && subjects.includes('computer-science');
  const skip = () => onSave({ subjects: ['other'], leetcode: false });
  const cancel = setup || result.imported ? onClose : skip;
  const checkbox = (label: string, checked: boolean, onChange: () => void) => (
    <label key={label} className="setup__option">
      <input type="checkbox" checked={checked} onChange={onChange} />
      {label}
    </label>
  );

  return (
    <dialog {...useModal(cancel)} className="dialog setup" aria-labelledby={titleId}>
      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (result.imported) onClose();
          else onSave({ subjects: setup || subjects.length > 0 ? subjects : ['other'], leetcode: setup ? setup.leetcode : askLeetcode && leetcode });
        }}
      >
        <h2 id={titleId} className="dialog__title">
          {setup ? 'Fields' : 'Welcome to Study Desk'}
        </h2>
        {result.imported ? (
          <p role="status">{result.message}</p>
        ) : (
          <>
            <fieldset className="setup__subjects">
              <legend>What do you study or work in? Pick any that fit.</legend>
              {SUBJECTS.map(({ id, name }) =>
                checkbox(name, subjects.includes(id), () =>
                  setSubjects((old) => (old.includes(id) ? old.filter((s) => s !== id) : [...old, id])),
                ),
              )}
            </fieldset>
            {askLeetcode && checkbox('Show the LeetCode tab, for coding interview practice', leetcode, () => setLeetcode(!leetcode))}
            <p className="settings__text">
              {setup
                ? 'A field you add brings its topics and templates to Notes. Removing one deletes nothing.'
                : 'Notes starts with topics and templates that fit. You can change this later in Settings.'}
            </p>
            {!setup && (
              <p className="settings__text">
                Everything you write stays in this browser, where nobody else can see it. Clearing the browser’s data
                erases it, so turn on automatic backups in Settings, at the top right.
              </p>
            )}
            <p className="settings__text" role="alert">
              {result.message}
            </p>
          </>
        )}
        <div className="dialog__buttons">
          {!setup && !result.imported && (
            <>
              <button type="button" className="button setup__import" onClick={open}>
                Import a backup
              </button>
              {input}
            </>
          )}
          {!result.imported && (
            <button type="button" className="button" onClick={cancel}>
              {setup ? 'Cancel' : 'Skip'}
            </button>
          )}
          <button type="submit" className="button button--primary">
            {result.imported ? 'Done' : setup ? 'Save' : 'Start'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
