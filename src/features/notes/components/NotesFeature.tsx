import { useEffect, useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu, type MenuItem } from '../../../components/Menu';
import { NameDialog } from '../../../components/NameDialog';
import { Notice } from '../../../components/Notice';
import { SaveAlert } from '../../../components/SaveAlert';
import { useBackup } from '../../../components/useBackup';
import { isQuietFocus } from '../../../lib/quietFocus';
import { useNotice } from '../../../lib/useNotice';
import { useRowKeys } from '../../../lib/useRowKeys';
import { useScreens } from '../../../lib/useScreens';
import { useShortcuts } from '../../../lib/useShortcuts';
import type { NotesState } from '../hooks/useNotes';
import { TEMPLATES_HREF, topicHref, useNotesAddress } from '../hooks/useNotesAddress';
import { lastTopic, noteTitle, sortTopics, type Note, type Topic } from '../logic/note';
import { isBlank, isUnstarted, templateName } from '../logic/template';
import { DeletedScreen } from './DeletedScreen';
import { NoteList } from './NoteList';
import { NotePage } from './NotePage';
import { TemplateDialog } from './TemplateDialog';
import { TemplateList, TemplatePage } from './TemplateScreens';
import { TopicList } from './TopicList';

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** Two screens: the notes of a topic, or of all topics, and one note's page. The address says which. */
export function NotesFeature({ data }: { data: NotesState }) {
  const { topics: unsorted, notes, deleted, templates, latest, actions, saveFailed, retrySave } = data;
  const topics = sortTopics(unsorted);
  const { noteId, topicId, onTemplates, templateId, onDeleted, goToTopic, goToNote, goToTemplate, goToDeleted } = useNotesAddress();
  /** Null is a list of notes. */
  const screen = onTemplates ? `templates/${templateId ?? ''}` : onDeleted ? 'deleted' : noteId;
  const note = notes.find((n) => n.id === noteId);
  const deletedNote = deleted.notes.find((n) => n.id === noteId);
  const template = templates.find((t) => t.id === templateId);
  // An address with a deleted topic shows all notes.
  const topic = topics.find((t) => t.id === topicId);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(data.sort);
  /** The open topic dialog: for renaming `topic`, or for adding one without it. */
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [dialog, setDialog] = useState<{ topic?: Topic } | null>(null);
  const [notice, setNotice, undoLast] = useNotice(screen);
  const root = useScreens(screen);

  /** Whether the note was opened from all notes, which is then where its back link goes. */
  const [fromAll, setFromAll] = useState(false);
  if (screen === null && fromAll !== !topic) setFromAll(!topic);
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
    if (leftNote && !leftNote.title.trim() && isUnstarted(leftNote, latest().templates)) actions.eraseNote(leftNote.id);
  });
  const shownTemplate = useRef(templateId);
  useEffect(() => {
    const left = shownTemplate.current;
    shownTemplate.current = templateId;
    if (left === templateId) return;
    const leftTemplate = latest().templates.find((t) => t.id === left);
    if (leftTemplate && !leftTemplate.name.trim() && isBlank(leftTemplate)) actions.removeTemplate(leftTemplate.id);
  });

  const addNote = () => {
    setQuery('');
    goToNote(actions.addNote((topic ?? lastTopic(topics, notes))?.id ?? '').id);
  };

  const removeNote = (gone: Note) => {
    actions.removeNote(gone.id);
    setNotice(`Deleted “${noteTitle(gone)}”.`, screen, () => actions.restoreNote(gone.id));
  };
  /** The note in the list that has the focus, by the arrow keys or Tab. */
  const removeSelected = () => {
    const el = document.activeElement;
    const links = [...(root.current?.querySelectorAll<HTMLElement>('.note-list [data-item]') ?? [])];
    const at = links.findIndex((link) => link === el);
    const selected = notes.find((n) => n.id === links[at]?.dataset.item);
    if (!selected || isQuietFocus()) return false;
    const next = links[at + 1] ?? links[at - 1];
    if (next) next.focus({ preventScroll: true });
    else focusHeading();
    removeNote(selected);
  };

  useRowKeys(root);
  useShortcuts({
    root,
    keys: { n: screen === null || note ? addNote : undefined, delete: removeSelected, backspace: removeSelected },
    onUndo: (way, field) => way === 'undo' && !field && undoLast(),
  });

  const focusHeading = () => root.current?.querySelector('h1')?.focus({ preventScroll: true });

  /** The note being dragged from the list. */
  const [dragged, setDragged] = useState<Note | null>(null);
  const moveNote = (moved: Note, to: Topic) => {
    // Its row may go, and then never says that the drag ended.
    setDragged(null);
    actions.updateNote(moved.id, { topicId: to.id });
    setNotice(`Moved “${noteTitle(moved)}” to ${to.name}.`, screen, () => actions.updateNote(moved.id, { topicId: moved.topicId }));
    if (topic) focusHeading();
  };

  const removeTopic = (target: Topic) => {
    const size = notes.filter((n) => n.topicId === target.id).length;
    const withNotes = size > 0 ? ` and its ${count(size, 'note')}` : '';
    if (!window.confirm(`Delete the topic "${target.name}"${withNotes}? You can restore it for 30 days.`)) return;
    const deletedAt = actions.removeTopic(target.id);
    const wasOpen = target.id === topic?.id;
    if (wasOpen) goToTopic(null);
    setNotice(`Deleted “${target.name}”${withNotes}.`, screen, () => {
      actions.restoreTopic({ ...target, deletedAt });
      if (wasOpen) goToTopic(target.id);
    });
    // The menu this came from may be gone.
    focusHeading();
  };

  const restored = (name: string) => {
    setNotice(`Restored “${name}”.`, screen);
    // The button this came from is gone.
    focusHeading();
  };

  const { exportBackup } = useBackup((text) => setNotice(text, screen));

  const topicItems: MenuItem[] = topic
    ? [
        { label: 'Rename topic', onSelect: () => setDialog({ topic }) },
        { label: 'Delete topic', danger: true, onSelect: () => removeTopic(topic) },
      ]
    : [];

  return (
    <div ref={root} className="page" data-width={screen === null ? 'wide' : 'reading'}>
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}

      <Notice notice={notice} onClose={() => setNotice('')} />

      {screen === null && (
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
            draggedNote={dragged}
            onDropNote={moveNote}
          />
          <section className="notes__main" aria-label="Notes">
            <header className="page-head">
              <h1 tabIndex={-1}>{topic?.name ?? 'All notes'}</h1>
              <div className="page-head__actions">
                <button type="button" className="button button--primary" title="New note (N)" onClick={addNote}>
                  New note
                </button>
                <Menu
                  label="Notes options"
                  items={[
                    { label: 'Edit templates', onSelect: () => goToTemplate(null) },
                    { label: 'Recently deleted', onSelect: goToDeleted },
                    ...topicItems,
                  ]}
                />
              </div>
            </header>
            <NoteList
              notes={notes}
              topics={topics}
              topicId={topic?.id ?? null}
              query={query}
              onQuery={setQuery}
              onSearchAll={() => goToTopic(null)}
              sort={sort}
              onSort={(next) => {
                setSort(next);
                actions.rememberSort(next);
              }}
              onPin={(n) => actions.updateNote(n.id, { pinned: !n.pinned })}
              onMove={moveNote}
              onDelete={(n) => {
                removeNote(n);
                focusHeading();
              }}
              dragged={dragged}
              onDrag={setDragged}
            />
          </section>
        </div>
      )}

      {onDeleted && (
        <DeletedScreen
          topics={deleted.topics}
          notes={deleted.notes}
          liveTopics={topics}
          onRestoreTopic={(t) => {
            actions.restoreTopic(t);
            restored(t.name);
          }}
          onRestoreNote={(n) => {
            actions.restoreNote(n.id);
            restored(noteTitle(n));
          }}
          onEmpty={() => {
            actions.emptyDeleted();
            focusHeading();
          }}
        />
      )}
      {onTemplates && templateId === null && (
        <TemplateList templates={templates} topics={topics} onAdd={() => goToTemplate(actions.addTemplate().id)} />
      )}
      {template && (
        <TemplatePage
          key={template.id}
          template={template}
          topics={topics}
          saved={!saveFailed}
          onChange={(patch) => actions.updateTemplate(template.id, patch)}
          onDelete={() => {
            actions.removeTemplate(template.id);
            goToTemplate(null);
            setNotice(`Deleted “${templateName(template)}”.`, 'templates/', () => actions.restoreTemplate(template));
          }}
        />
      )}
      {templateId !== null && !template && (
        <>
          <BackLink href={TEMPLATES_HREF}>Templates</BackLink>
          <div className="page__empty">
            <h1 tabIndex={-1}>Template not found</h1>
            <p>This template is no longer here.</p>
          </div>
        </>
      )}

      {note && (
        <NotePage
          key={note.id}
          note={note}
          topics={topics}
          templates={templates}
          back={back}
          saved={!saveFailed}
          onChange={(patch) => actions.updateNote(note.id, patch)}
          onSaveAsTemplate={() => setSavingTemplate(true)}
          onDelete={() => {
            actions.removeNote(note.id);
            goToTopic(backTopic?.id ?? null);
            setNotice(`Deleted “${noteTitle(note)}”.`, null, () => actions.restoreNote(note.id));
          }}
        />
      )}
      {noteId !== null && !note && (
        <>
          <BackLink href={topicHref(null)}>All notes</BackLink>
          <div className="page__empty">
            <h1 tabIndex={-1}>{deletedNote ? 'Note deleted' : 'Note not found'}</h1>
            <p>{deletedNote ? `“${noteTitle(deletedNote)}” was deleted.` : 'This note is no longer here.'}</p>
            {deletedNote && (
              <button type="button" className="button" onClick={() => actions.restoreNote(deletedNote.id)}>
                Restore note
              </button>
            )}
          </div>
        </>
      )}

      {savingTemplate && note && (
        <TemplateDialog
          suggestion={note.title.trim()}
          onCancel={() => setSavingTemplate(false)}
          onSubmit={(name) => {
            const { topicId: of, body, doc } = note;
            actions.addTemplate({ name, topicId: of, body, doc });
            setSavingTemplate(false);
            setNotice(`Saved “${name}” as a template. New notes now offer it.`, screen);
          }}
        />
      )}
      {dialog && (
        <NameDialog
          title={dialog.topic ? 'Rename topic' : 'Add topic'}
          what="topic"
          all={topics}
          item={dialog.topic}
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
