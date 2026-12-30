import { useMemo, type RefObject } from 'react';
import type { EventsState } from '../features/events';
import type { ProblemsData } from '../features/leetcode';
import type { NotesState } from '../features/notes';
import { DEFAULT_SETTINGS, mergeSessions, type TimerHandle } from '../features/timer';
import type { Board, Todo, TodosState } from '../features/todo';
import { backupFileName, mergeItems } from '../lib/backup';
import { download } from '../lib/download';
import { isImage } from '../lib/attachments';
import type { ImageStore } from '../lib/images';
import { readBackup, usedImages, writeBackup } from './backup';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Leaves out what there is none of. */
const counts = (entries: [n: number, one: string][]) => entries.filter(([n]) => n > 0).map(([n, one]) => count(n, one));
const sentence = (parts: string[]) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join('');

/** For those that can't be looked at to see what they are. */
const noun = (todos: readonly Todo[]) => (todos.some((t) => t.files.length > 0) ? 'file' : 'image');
/** Images and other files, counted apart. */
const countFiles = (blobs: Iterable<Blob>): [n: number, one: string][] => {
  const all = [...blobs];
  const images = all.filter(isImage).length;
  return [[images, 'image'], [all.length - images, 'attached file']];
};

interface Sources {
  notes: Pick<NotesState, 'latest' | 'actions'>;
  leetcode: Pick<ProblemsData, 'latest' | 'actions'>;
  todos: Pick<TodosState, 'latest' | 'latestBoards' | 'actions'>;
  events: Pick<EventsState, 'latest' | 'actions'>;
  timer: RefObject<TimerHandle>;
  images: ImageStore;
  /** Called when a backup file was handed to the browser. */
  onExported: () => void;
}

/** One backup file for the whole app. */
export function useBackups({ notes, leetcode, todos, events, timer, images, onExported }: Sources) {
  const { latest: latestNotes, actions: noteActions } = notes;
  const { latest: latestProblems, actions: problemActions } = leetcode;

  const { latest: latestTodos, latestBoards, actions: todoActions } = todos;
  const { latest: latestEvents, actions: eventActions } = events;

  return useMemo(() => {
    const latest = () => ({ ...latestNotes(), problems: latestProblems(), todos: latestTodos(), boards: latestBoards(), events: latestEvents(), ...timer.current!.latest() });

    const collect = async () => {
      const data = latest();
      const used = usedImages(data);
      const blobs = new Map<string, Blob>();
      for (const id of used) {
        const blob = await images.get(id);
        if (blob) blobs.set(id, blob);
      }
      return { data, blobs, missing: used.size - blobs.size, text: await writeBackup(data, blobs) };
    };

    /** `problems` is how many were added. */
    const bringIn = async (text: string): Promise<{ message: string; imported: boolean; problems: number }> => {
      const nothing = (message: string) => ({ message, imported: false, problems: 0 });
      const backup = readBackup(text);
      if ('error' in backup) return nothing(`${backup.error} Nothing was changed.`);
      const mine = latest();
      const theirs = backup.data;
      const topics = mergeItems(mine.topics, theirs.topics);
      const allNotes = mergeItems(mine.notes, theirs.notes);
      const templates = mergeItems(mine.templates, theirs.templates);
      const problems = mergeItems(mine.problems, theirs.problems);
      const tasks = mergeItems(mine.todos, theirs.todos);
      // The first board as it comes is nothing to tell about.
      const changed = (all: Board[]) => all.filter((b) => b.updatedAt > 0);
      const boards = mergeItems(changed(mine.boards), changed(theirs.boards));
      const planned = mergeItems(mine.events, theirs.events);
      const sessions = mergeSessions(mine.sessions, theirs.sessions);
      // Settings have no edit time to compare, so yours stay unless you never changed them.
      const untouched = JSON.stringify(mine.settings) === JSON.stringify(DEFAULT_SETTINGS);
      const settings = untouched && theirs.settings ? theirs.settings : mine.settings;
      const newSettings = JSON.stringify(settings) !== JSON.stringify(mine.settings);

      const missing: [string, Blob][] = [];
      for (const id of usedImages({ notes: allNotes.items, templates: templates.items, problems: problems.items, events: planned.items, todos: tasks.items })) {
        const blob = backup.images.get(id);
        if (blob && !(await images.get(id))) missing.push([id, blob]);
      }

      const skipped = backup.skipped > 0 ? ` ${count(backup.skipped, 'entry', 'entries')} couldn’t be read.` : '';
      const added = counts([
        [allNotes.added, 'note'],
        [topics.added, 'topic'],
        [templates.added, 'template'],
        [problems.added, 'problem'],
        [tasks.added, 'task'],
        [boards.added, 'board'],
        [planned.added, 'event'],
        ...countFiles(missing.map(([, blob]) => blob)),
        [sessions.added, 'timer session'],
      ]);
      const replaced = allNotes.updated + topics.updated + templates.updated + problems.updated + tasks.updated + boards.updated + planned.updated;
      const summary = [
        added.length > 0 && `${sentence(added)} added`,
        replaced > 0 && `${replaced} replaced by a newer copy`,
        newSettings && 'timer settings restored',
      ]
        .filter(Boolean)
        .join(', ');
      if (!summary) return nothing(`Nothing to import: you already have everything in that backup.${skipped}`);
      if (replaced > 0 && !window.confirm(`Import this backup?\n\n${summary}.`)) return nothing('');

      // First, so notes never show up before their images.
      let failed = 0;
      for (const [id, blob] of missing) if (!(await images.put(id, blob))) failed += 1;
      noteActions.merge(theirs.topics, theirs.notes, theirs.templates);
      problemActions.merge(theirs.problems);
      todoActions.merge(theirs.todos, theirs.boards);
      eventActions.merge(theirs.events);
      timer.current!.restore(theirs.sessions, newSettings ? settings : null);
      const full =
        failed > 0
          ? ` ${count(failed, noun(tasks.items))} couldn’t be stored; free up some space, then import the file again.`
          : '';
      return { message: `Imported: ${summary}.${skipped}${full}`, imported: true, problems: problems.added };
    };

    return {
      /** The contents of a backup file. */
      backupText: async () => (await collect()).text,

      async exportAll() {
        let backup;
        try {
          backup = await collect();
          download(backupFileName(), backup.text);
        } catch {
          return 'The backup couldn’t be made. Reload the page and try again.';
        }
        onExported();
        const { data, blobs, missing } = backup;
        const contents = counts([
          [data.notes.length, 'note'],
          [data.problems.length, 'problem'],
          [data.todos.length, 'task'],
          [data.events.length, 'event'],
          ...countFiles(blobs.values()),
          [data.sessions.length, 'timer session'],
        ]);
        return (
          `Exported to your downloads: ${contents.join(', ') || 'your settings'}.` +
          (missing > 0 ? ` ${count(missing, noun(data.todos))} couldn’t be found.` : '')
        );
      },

      importText: bringIn,

      /** For someone new: the backup's topics and templates come in place of the starting ones. */
      async importFirst(text: string) {
        const backup = readBackup(text);
        if (!('error' in backup) && backup.data.topics.length > 0) noteActions.startEmpty();
        return bringIn(text);
      },
    };
  }, [latestNotes, noteActions, latestProblems, problemActions, latestTodos, latestBoards, todoActions, latestEvents, eventActions, timer, images, onExported]);
}
