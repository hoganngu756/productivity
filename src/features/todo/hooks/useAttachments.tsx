import { useContext, useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { isImage, isPdf, prepareAttachment, stemOf, type Attachment } from '../../../lib/attachments';
import { download } from '../../../lib/download';
import { ImagesContext } from '../../../lib/images';
import { isPinnedFile, type Todo } from '../logic/todo';
import { FilesWindow, ImageWindow } from '../components/Attachments';
import type { TodosState } from './useTodos';

/** Addresses of files opened in another tab. They stay, so that the tab can be reloaded. */
const opened = new Map<string, string>();

/** The files that were copied. Text can come with a picture of itself, as from a spreadsheet: then it's the text that counts. */
function filesIn(clipboard: DataTransfer): File[] {
  const files = [...clipboard.files];
  const text = clipboard.getData('text/plain');
  // A copied file comes with its name.
  return !text || files.some((file) => text.includes(file.name)) ? files : [];
}

interface Options {
  data: Pick<TodosState, 'latest' | 'actions'>;
  /** Says something, with a way to undo the last action if `undoable`. An empty text takes it away. */
  say: (text: string, undoable?: boolean) => void;
  /** For a new task: the fields it gets for being dropped here. */
  fieldsAt: (e: DragEvent) => Partial<Pick<Todo, 'x' | 'y' | 'color' | 'boardId' | 'due'>>;
  /** For something pasted while no task has the focus. Null where it can't go. */
  fieldsForPaste: () => Partial<Todo> | null;
  /** Called with the new tasks made of what was pasted. */
  onPasted: (ids: string[]) => void;
  /** Called with the task that one was removed from. */
  onRemoved: (id: string) => void;
}

/** Adds files to tasks, from the disk, a drop or the clipboard, and opens and removes them. */
export function useAttachments({ data, say, fieldsAt, fieldsForPaste, onPasted, onRemoved }: Options) {
  const { actions, latest } = data;
  const store = useContext(ImagesContext);
  /** The task under files being dragged. Empty where they would make a new one. */
  const [over, setOver] = useState<string | null>(null);
  const [listing, setListing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const pickFor = useRef<string | (() => Partial<Todo>)>('');

  /** Resolves to the ids of the new tasks. */
  const add = async (files: readonly File[], to: string | Partial<Todo>) => {
    const ids: string[] = [];
    if (files.length === 0) return ids;
    say(files.length === 1 ? `Adding “${files[0].name}”…` : `Adding ${files.length} files…`);
    const problems: string[] = [];
    for (const [i, file] of files.entries()) {
      const added = await prepareAttachment(file, store);
      if ('error' in added) problems.push(added.error);
      else if (typeof to === 'string') actions.attach(to, [added]);
      // Those after the first find their own place.
      else ids.push(actions.add({ ...to, ...(i > 0 && { x: null, y: null }), title: stemOf(added.name), files: [added] }).id);
    }
    say(problems.join(' '));
    return ids;
  };

  const get = async (file: Attachment, then: (blob: Blob) => void) => {
    const blob = await store.get(file.id);
    if (blob) then(blob);
    else say(`“${file.name}” isn’t in this browser. Importing a backup that has it brings it back.`);
  };
  const save = (file: Attachment) => void get(file, (blob) => download(file.name, blob));
  const open = (file: Attachment) => {
    if (isImage(file)) return setViewing(file);
    if (!isPdf(file)) return save(file);
    void get(file, (blob) => {
      // Whatever it says it is itself: a web page from a tampered backup would run as part of this app.
      const url = opened.get(file.id) ?? URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      opened.set(file.id, url);
      window.open(url, '_blank');
    });
  };
  const remove = (todo: Todo, file: Attachment) => {
    actions.detach(todo.id, file.id);
    if (todo.files.length === 1) setListing(null);
    say(`Removed “${file.name}”.`, true);
    onRemoved(todo.id);
  };
  /** For a task, or for a new one with these fields, asked for once there are files. */
  const pick = (to: string | (() => Partial<Todo>)) => {
    pickFor.current = to;
    picker.current!.click();
  };

  const task = (id: string | null | undefined) => latest().find((t) => t.id === id);
  const taskAt = (target: EventTarget) => task((target as Element).closest<HTMLElement>('[data-id]')?.dataset.id);
  /** Where a drop goes. A file that hangs on the board by itself takes no others. */
  const dropOn = (target: EventTarget) => {
    const under = taskAt(target);
    return under && (target as Element).closest('.board') && isPinnedFile(under) ? undefined : under?.id;
  };
  const onPagePaste = useRef((_: globalThis.ClipboardEvent) => {});
  onPagePaste.current = (e) => {
    if (e.defaultPrevented || !e.clipboardData || (e.target as Element).closest?.('input:not([type="checkbox"]), textarea, select, [contenteditable="true"]')) return;
    const files = filesIn(e.clipboardData);
    const fields = files.length > 0 && fieldsForPaste();
    if (!fields) return;
    e.preventDefault();
    void add(files, fields).then(onPasted);
  };
  useEffect(() => {
    const onPaste = (e: globalThis.ClipboardEvent) => onPagePaste.current(e);
    // Without a focus, it's the page that hears of it.
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);
  const hasFiles = (e: DragEvent) => !!e.dataTransfer.types?.includes('Files');
  const listed = task(listing);
  return {
    over,
    pick,
    open,
    save,
    remove,
    list: (id: string) => setListing(id),
    /** For what the tasks are in. Without them, the browser would leave the app to open a file dropped there. */
    dropProps: {
      onDragOver: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(dropOn(e.target) ?? '');
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
      },
      onDrop: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(null);
        const files = [...e.dataTransfer.files];
        if (files.length > 0) void add(files, dropOn(e.target) ?? fieldsAt(e));
      },
      onPaste: (e: ClipboardEvent) => {
        const files = filesIn(e.clipboardData);
        const to = dropOn(e.target);
        if (!to || files.length === 0) return;
        e.preventDefault();
        void add(files, to);
      },
    },
    windows: (
      <>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label="Files to attach"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            // So picking the same file again still counts as a change.
            e.target.value = '';
            const to = pickFor.current;
            if (files.length > 0) void add(files, typeof to === 'string' ? to : to());
          }}
        />
        {listed && (
          <FilesWindow
            todo={listed}
            onOpen={open}
            onRemove={(file) => remove(listed, file)}
            onAttach={() => pick(listed.id)}
            onClose={() => setListing(null)}
          />
        )}
        {viewing && <ImageWindow file={viewing} onDownload={() => save(viewing)} onClose={() => setViewing(null)} />}
      </>
    ),
  };
}
