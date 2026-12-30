import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { extensionOf, sizeLabel, type Attachment } from '../../../lib/attachments';
import { Menu } from '../../../components/Menu';
import { useModal } from '../../../components/useModal';
import { useDragScroll } from '../../../lib/useDragScroll';
import { useStoredFile } from '../../../lib/useStoredFile';
import { todoName, type Todo } from '../logic/todo';
import type { TaskProps } from './TaskParts';

/** How many a note lists beside the one it shows. */
const LISTED = 3;
/** A higher picture shows its top. In widths. */
const TALLEST = 1.42;

const PAPER = 'M4 1.75h5L12.5 5v9.25h-8.5zM9 1.75V5h3.5';
const CLIP = 'M12.5 7.5 7.6 12.4a3 3 0 0 1-4.2-4.2l5.3-5.3a2 2 0 0 1 2.8 2.8L6.3 10.9a1 1 0 0 1-1.4-1.4L9.5 5';
const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>
);

interface PinProps {
  /** Whether it holds something, or a string. If not, it shows only when you point at the note. */
  holds: boolean;
  /** To draw a string from it, or null where that isn't possible. */
  string: {
    /** To where the mouse is. */
    onDraw: (at: { clientX: number; clientY: number }) => void;
    /** Null when it was broken off. */
    onEnd: (at: { clientX: number; clientY: number } | null) => void;
    /** For a click. */
    onAsk: () => void;
  } | null;
}
/** Less than this and it was a click. In pixels. */
const SLACK = 4;

/** What holds a note with something attached to it, or a string. Drag from it to connect the note to another. */
export function Pin({ holds, string }: PinProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  /** Until the click that comes after it. */
  const drew = useRef(false);
  const [drawing, setDrawing] = useState(false);
  const cancel = useRef(() => {});
  const mouse = useRef({ clientX: 0, clientY: 0 });
  const track = useDragScroll(drawing, () => string?.onDraw(mouse.current));
  useEffect(() => {
    if (!drawing) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Only for the string, not for a note you're writing on.
      e.preventDefault();
      e.stopPropagation();
      cancel.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [drawing]);
  const picture = (
    <svg viewBox="0 0 30 36" width="30" height="36" aria-hidden="true">
      <path className="pin__shadow" d="M12 30 24 22" />
      <path className="pin__needle" d="M13.5 20 11.5 31" />
      <ellipse className="pin__side" cx="14" cy="18.5" rx="8" ry="4.5" />
      <path className="pin__side" d="M10.5 9h8l-.8 9h-7.4z" />
      <ellipse className="pin__top" cx="14.5" cy="8" rx="7" ry="4.5" />
      <ellipse className="pin__shine" cx="12.5" cy="6.8" rx="2.6" ry="1.2" />
    </svg>
  );
  if (!string) return holds ? <span className="pin" data-holds>{picture}</span> : null;
  const end = (at: PointerEvent | null) => {
    if (!start.current) return;
    start.current = null;
    setDrawing(false);
    if (drew.current) string.onEnd(at);
  };
  cancel.current = () => end(null);
  return (
    <button
      type="button"
      className="pin"
      data-holds={holds || undefined}
      aria-label="Connect"
      title="Drag to another note to connect them"
      // The menu of the note has it too.
      tabIndex={-1}
      // Keeps the focus where it is, such as in a note you're writing.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        // The note would be dragged along.
        e.stopPropagation();
        drew.current = false;
        if (e.button !== 0 || e.ctrlKey) return;
        start.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        // Released where the page didn't hear of it.
        if (!(e.buttons & 1)) return end(null);
        if (!drew.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) <= SLACK) return;
        drew.current = true;
        setDrawing(true);
        mouse.current = { clientX: e.clientX, clientY: e.clientY };
        track(e.clientY);
        string.onDraw(e);
      }}
      onPointerUp={end}
      onPointerCancel={() => end(null)}
      onLostPointerCapture={() => end(null)}
      onClick={() => {
        if (!drew.current) string.onAsk();
        drew.current = false;
      }}
    >
      {picture}
    </button>
  );
}

const Remove = ({ file, onRemove }: { file: Attachment; onRemove: () => void }) => (
  <button type="button" className="note-file__remove" aria-label={`Remove ${file.name}`} title="Remove" onClick={onRemove}>
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="m4 4 8 8M12 4l-8 8" />
    </svg>
  </button>
);

const KEY_STEP = 24;

/** The corner of a picture on the board: drag it, or use the arrow keys. A double click gives it its usual size. */
export function ResizeHandle({ todo, zoom, width, min, max, onSizing, onResize }: {
  todo: Todo;
  /** How large the board is shown. */
  zoom: number;
  width: number;
  min: number;
  max: number;
  /** While it's dragged. Null when that is over. */
  onSizing: (width: number | null) => void;
  onResize: (width: number | null) => void;
}) {
  const start = useRef<{ x: number; width: number; next: number } | null>(null);
  const within = (to: number) => Math.round(Math.min(max, Math.max(min, to)));
  const stop = (keep: boolean) => {
    const from = start.current;
    if (!from) return;
    start.current = null;
    if (keep && from.next !== from.width) onResize(from.next);
    onSizing(null);
  };
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // The note would be dragged along.
    e.stopPropagation();
    if (e.button !== 0 || e.ctrlKey) return;
    start.current = { x: e.clientX, width, next: width };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const from = start.current;
    if (!from) return;
    // Released where the page didn't hear of it.
    if (!(e.buttons & 1)) return stop(true);
    from.next = within(from.width + (e.clientX - from.x) / zoom);
    onSizing(from.next);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const to = {
      ArrowRight: width + KEY_STEP,
      ArrowUp: width + KEY_STEP,
      ArrowLeft: width - KEY_STEP,
      ArrowDown: width - KEY_STEP,
      Home: min,
      End: max,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    if (within(to) !== width) onResize(within(to));
  };
  return (
    <span
      className="note-resize"
      role="slider"
      tabIndex={0}
      aria-label={`Size of ${todo.files.find((file) => file.picture)!.name}`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels wide`}
      title="Drag to resize. Double-click for the usual size."
      // Keeps the focus where it is, such as in a note you're writing.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => stop(true)}
      onLostPointerCapture={() => stop(true)}
      onPointerCancel={() => stop(false)}
      onDoubleClick={() => todo.width !== null && onResize(null)}
      onKeyDown={onKeyDown}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m4 4 8 8M4 8V4h4M12 8v4H8" />
      </svg>
    </span>
  );
}

/** What a file looks like, to click. One that can't be shown is a sheet with its name. */
function Preview({ file, onOpen }: { file: Attachment; onOpen: () => void }) {
  const { picture } = file;
  const url = useStoredFile(picture?.id);
  return (
    <button
      type="button"
      className="note-cover__open"
      aria-label={`Open ${file.name}`}
      title={file.name}
      // Holds its place until it's there.
      style={picture ? { aspectRatio: `1 / ${Math.min(TALLEST, picture.height / picture.width)}` } : undefined}
      // With the mouse, the note sees to it: it could also be dragged by this.
      onClick={(e) => e.detail === 0 && onOpen()}
    >
      {url && <img src={url} alt="" draggable={false} />}
      {url === false && <span>This file isn’t in this browser.</span>}
      {!picture && (
        <span className="note-cover__sheet">
          <b>{extensionOf(file.name) || 'File'}</b>
          {file.name}
          <small>{sizeLabel(file.size)}</small>
        </span>
      )}
    </button>
  );
}

/** A file that hangs on the board by itself. */
export function PinnedFile({ todo, onOpenFile, onSaveFile, onMakeNote, onConnect, onMoveTo, onDelete }: TaskProps) {
  const [file] = todo.files;
  return (
    <>
      <Preview file={file} onOpen={() => onOpenFile(file)} />
      <Menu
        label={`${todoName(todo)} options`}
        items={[
          { label: 'Download', onSelect: () => onSaveFile(file) },
          { label: 'Make it a sticky note', onSelect: onMakeNote },
          ...(onConnect ? [{ label: 'Connect', onSelect: onConnect }] : []),
          ...(onMoveTo ? [{ label: 'Move to board', onSelect: onMoveTo }] : []),
          { label: 'Delete', danger: true, onSelect: onDelete },
        ]}
      />
    </>
  );
}

function Cover({ file, onOpen, onRemove, resize }: { file: Attachment; onOpen: () => void; onRemove: () => void; resize: ReactNode }) {
  return (
    <div className="note-cover">
      <Preview file={file} onOpen={onOpen} />
      {file.picture!.id !== file.id && <span className="note-cover__kind">{extensionOf(file.name)}</span>}
      <Remove file={file} onRemove={onRemove} />
      {resize}
    </div>
  );
}

const FileRow = ({ file, onOpen, onRemove }: { file: Attachment; onOpen: () => void; onRemove: () => void }) => (
  <li className="note-file">
    <button type="button" className="note-file__open" aria-label={`Open ${file.name}`} title={file.name} onClick={onOpen}>
      <Icon path={PAPER} />
      <span>{file.name}</span>
      <small>{sizeLabel(file.size)}</small>
    </button>
    <Remove file={file} onRemove={onRemove} />
  </li>
);

/** The files of a note on the board: the first one that can be shown, and the names of others. */
export function NoteFiles({ todo, onOpenFile, onRemoveFile, onShowFiles, resize }: TaskProps & { resize: ReactNode }) {
  const cover = todo.files.find((file) => file.picture);
  const others = todo.files.filter((file) => file !== cover);
  const props = (file: Attachment) => ({ file, onOpen: () => onOpenFile(file), onRemove: () => onRemoveFile(file) });
  const more = others.length - LISTED;
  return (
    <>
      {cover && <Cover {...props(cover)} resize={resize} />}
      {others.length > 0 && (
        <ul className="note-files" aria-label={`Attachments of ${todoName(todo)}`}>
          {others.slice(0, LISTED).map((file) => (
            <FileRow key={file.id} {...props(file)} />
          ))}
        </ul>
      )}
      {more > 0 && (
        <button type="button" className="note-files__more" aria-label={`${more} more attachment${more === 1 ? '' : 's'}`} onClick={onShowFiles}>
          +{more} more
        </button>
      )}
    </>
  );
}

/** Where a task is a line: how many it has. */
export function TaskFiles({ todo, onShowFiles }: TaskProps) {
  const { length } = todo.files;
  if (length === 0) return null;
  const label = `${length} attachment${length === 1 ? '' : 's'}`;
  return (
    <button type="button" className="task-files" aria-label={`${label} of ${todoName(todo)}`} title={label} onClick={onShowFiles}>
      <Icon path={CLIP} />
      {length > 1 && length}
    </button>
  );
}

export function Window({ title, wide, onClose, actions, children }: { title: string; wide?: boolean; onClose: () => void; actions: ReactNode; children: ReactNode }) {
  return (
    <dialog
      {...useModal(onClose)}
      className="dialog files-dialog"
      data-wide={wide || undefined}
      aria-label={title}
      // Beside it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="files-dialog__inside">
        <h2 className="dialog__title">{title}</h2>
        {children}
        <div className="dialog__buttons">
          {actions}
          <button type="button" className="button button--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** All files of a task. */
export const FilesWindow = ({ todo, onOpen, onRemove, onAttach, onClose }: {
  todo: Todo;
  onOpen: (file: Attachment) => void;
  onRemove: (file: Attachment) => void;
  onAttach: () => void;
  onClose: () => void;
}) => (
  <Window
    title="Attachments"
    onClose={onClose}
    actions={
      <button type="button" className="button" onClick={onAttach}>
        Attach file
      </button>
    }
  >
    <ul className="note-files" aria-label={`Attachments of ${todoName(todo)}`}>
      {todo.files.map((file) => (
        <FileRow key={file.id} file={file} onOpen={() => onOpen(file)} onRemove={() => onRemove(file)} />
      ))}
    </ul>
  </Window>
);

/** An image, as large as fits. */
export function ImageWindow({ file, onDownload, onClose }: { file: Attachment; onDownload: () => void; onClose: () => void }) {
  const url = useStoredFile(file.id);
  return (
    <Window
      title={file.name}
      wide
      onClose={onClose}
      actions={
        <button type="button" className="button" onClick={onDownload}>
          Download
        </button>
      }
    >
      {url && <img src={url} alt={file.name} width={file.picture?.width} height={file.picture?.height} />}
    </Window>
  );
}
