import { useEffect, useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu, type MenuItem } from '../../../components/Menu';
import { SaveAlert } from '../../../components/SaveAlert';
import { useFilePicker } from '../../../components/useFilePicker';
import { mergeItems } from '../../../lib/backup';
import { download } from '../../../lib/download';
import { useNotice } from '../../../lib/useNotice';
import { useScreens } from '../../../lib/useScreens';
import { useNotes, type UseNotesOptions } from '../hooks/useNotes';
import { topicHref, useNotesAddress } from '../hooks/useNotesAddress';
import { backupFileName, createBackup, readBackup } from '../logic/backup';
import { isEmpty, sortTopics, type Topic } from '../logic/note';
import { NoteList } from './NoteList';
import { NotePage } from './NotePage';
import { TopicDialog } from './TopicDialog';
import { TopicList } from './TopicList';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Two screens: the notes of a topic, or of all topics, and one note's page. The address says which. */
export function NotesFeature(props: UseNotesOptions) {
  const { topics: unsorted, notes, latest, actions, saveFailed, retrySave } = useNotes(props);
  const topics = sortTopics(unsorted);
  const { noteId, topicId, goToTopic, goToNote } = useNotesAddress();
  const note = notes.find((n) => n.id === noteId);
  // An address with a deleted topic shows all notes.
  const topic = topics.find((t) => t.id === topicId);
  const [query, setQuery] = useState('');
  /** The open topic dialog: for renaming `topic`, or for adding one without it. */
  const [dialog, setDialog] = useState<{ topic?: Topic } | null>(null);
  const [notice, setNotice] = useNotice(noteId);
  const { root, rememberScroll } = useScreens(noteId);

  /** Whether the note was opened from all notes, which is then where its back link goes. */
  const [fromAll, setFromAll] = useState(false);
  if (noteId === null && fromAll !== !topic) setFromAll(!topic);
  const noteTopic = topics.find((t) => t.id === note?.topicId);
  const backTopic = fromAll ? undefined : noteTopic;
  const back = { href: topicHref(backTopic?.id ?? null), label: backTopic?.name ?? 'All notes' };

  // A note left without a word in it was opened by mistake.
  const shownNote = useRef(noteId);
  useEffect(() => {
    const left = shownNote.current;
    shownNote.current = noteId;
    if (left === noteId) return;
    const leftNote = latest().notes.find((n) => n.id === left);
    if (leftNote && isEmpty(leftNote)) actions.removeNote(leftNote.id);
  });

  const addNote = () => {
    rememberScroll();
    setQuery('');
    goToNote(actions.addNote((topic ?? topics[0])?.id ?? '').id);
  };

  const removeTopic = (target: Topic) => {
    const size = notes.filter((n) => n.topicId === target.id).length;
    const withNotes = size > 0 ? ` and its ${count(size, 'note')}` : '';
    if (!window.confirm(`Delete the topic "${target.name}"${withNotes}?`)) return;
    actions.removeTopic(target.id);
    if (target.id === topic?.id) goToTopic(null);
    // The menu this came from may be gone.
    root.current?.querySelector('h1')?.focus({ preventScroll: true });
  };

  const exportBackup = () => {
    download(backupFileName(), createBackup(topics, notes));
    setNotice(`Exported ${count(notes.length, 'note')} to your downloads.`, noteId);
  };

  const filePicker = useFilePicker('Backup file', (text) => {
    const backup = readBackup(text);
    if ('error' in backup) return setNotice(`${backup.error} Nothing was changed.`);
    const now = latest();
    const mergedTopics = mergeItems(now.topics, backup.topics);
    const mergedNotes = mergeItems(now.notes, backup.notes);
    const skipped = backup.skipped > 0 ? ` ${count(backup.skipped, 'entry', 'entries')} couldn’t be read.` : '';
    const replaced = mergedNotes.updated + mergedTopics.updated;
    if (mergedNotes.added + mergedTopics.added + replaced === 0) {
      return setNotice(`Nothing to import: you already have everything in that backup.${skipped}`);
    }
    const summary = [
      `${count(mergedNotes.added, 'note')} added`,
      mergedTopics.added > 0 && `${count(mergedTopics.added, 'topic')} added`,
      `${replaced} replaced by a newer copy`,
      `${mergedNotes.unchanged} already up to date`,
    ]
      .filter(Boolean)
      .join(', ');
    if (replaced > 0 && !window.confirm(`Import this backup?\n\n${summary}.`)) return;
    actions.replaceAll(mergedTopics.items, mergedNotes.items);
    setNotice(`Imported: ${summary}.${skipped}`);
  });

  const topicItems: MenuItem[] = topic
    ? [
        { label: 'Rename topic', onSelect: () => setDialog({ topic }) },
        { label: 'Delete topic', danger: true, onSelect: () => removeTopic(topic) },
      ]
    : [];

  return (
    <div ref={root} className="page" data-width={noteId === null ? 'wide' : 'reading'}>
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}

      {noteId === null ? (
        <div className="notes">
          <TopicList
            topics={topics}
            notes={notes}
            selected={topic?.id ?? null}
            onSelect={goToTopic}
            onAdd={() => setDialog({})}
            onRename={(target) => setDialog({ topic: target })}
            onDelete={removeTopic}
            onMove={actions.moveTopic}
          />
          <section className="notes__main" aria-label="Notes">
            <header className="page-head">
              <h1 tabIndex={-1}>{topic?.name ?? 'All notes'}</h1>
              <div className="page-head__actions">
                <button type="button" className="button button--primary" onClick={addNote}>
                  New note
                </button>
                <Menu
                  label="Notes options"
                  items={[
                    { label: 'Export backup', onSelect: exportBackup, disabled: notes.length === 0 },
                    { label: 'Import backup', onSelect: filePicker.open },
                    ...topicItems,
                  ]}
                />
                {filePicker.input}
              </div>
            </header>
            <p className="page__notice" role="status">
              {notice}
            </p>
            <NoteList
              notes={notes}
              topics={topics}
              topicId={topic?.id ?? null}
              query={query}
              onQuery={setQuery}
              onOpen={rememberScroll}
            />
          </section>
        </div>
      ) : (
        <p className="page__notice" role="status">
          {notice}
        </p>
      )}

      {note && (
        <NotePage
          key={note.id}
          note={note}
          topics={topics}
          back={back}
          saved={!saveFailed}
          onChange={(patch) => actions.updateNote(note.id, patch)}
          onDelete={() => {
            actions.removeNote(note.id);
            goToTopic(backTopic?.id ?? null);
          }}
        />
      )}
      {noteId !== null && !note && (
        <>
          <BackLink href={topicHref(null)}>All notes</BackLink>
          <div className="page__empty">
            <h1 tabIndex={-1}>Note not found</h1>
            <p>This note is no longer here.</p>
          </div>
        </>
      )}

      {dialog && (
        <TopicDialog
          topics={topics}
          topic={dialog.topic}
          onCancel={() => setDialog(null)}
          onSubmit={(name) => {
            if (dialog.topic) actions.renameTopic(dialog.topic.id, name);
            else goToTopic(actions.addTopic(name).id);
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
