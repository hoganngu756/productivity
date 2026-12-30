import type { ReactNode } from 'react';
import { extensionOf, sizeLabel, type Attachment } from '../../../lib/attachments';
import { Menu } from '../../../components/Menu';
import { useModal } from '../../../components/useModal';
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

/** What holds a note with something attached to it. */
export const Pin = () => (
  <svg className="pin" viewBox="0 0 30 36" width="30" height="36" aria-hidden="true">
    <path className="pin__shadow" d="M12 30 24 22" />
    <path className="pin__needle" d="M13.5 20 11.5 31" />
    <ellipse className="pin__side" cx="14" cy="18.5" rx="8" ry="4.5" />
    <path className="pin__side" d="M10.5 9h8l-.8 9h-7.4z" />
    <ellipse className="pin__top" cx="14.5" cy="8" rx="7" ry="4.5" />
    <ellipse className="pin__shine" cx="12.5" cy="6.8" rx="2.6" ry="1.2" />
  </svg>
);

const Remove = ({ file, onRemove }: { file: Attachment; onRemove: () => void }) => (
  <button type="button" className="note-file__remove" aria-label={`Remove ${file.name}`} title="Remove" onClick={onRemove}>
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="m4 4 8 8M12 4l-8 8" />
    </svg>
  </button>
);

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
export function PinnedFile({ todo, onOpenFile, onSaveFile, onMakeNote, onDelete }: TaskProps) {
  const [file] = todo.files;
  return (
    <>
      <Preview file={file} onOpen={() => onOpenFile(file)} />
      <Menu
        label={`${todoName(todo)} options`}
        items={[
          { label: 'Download', onSelect: () => onSaveFile(file) },
          { label: 'Make it a sticky note', onSelect: onMakeNote },
          { label: 'Delete', danger: true, onSelect: onDelete },
        ]}
      />
    </>
  );
}

function Cover({ file, onOpen, onRemove }: { file: Attachment; onOpen: () => void; onRemove: () => void }) {
  return (
    <div className="note-cover">
      <Preview file={file} onOpen={onOpen} />
      {file.picture!.id !== file.id && <span className="note-cover__kind">{extensionOf(file.name)}</span>}
      <Remove file={file} onRemove={onRemove} />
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
export function NoteFiles({ todo, onOpenFile, onRemoveFile, onShowFiles }: TaskProps) {
  const cover = todo.files.find((file) => file.picture);
  const others = todo.files.filter((file) => file !== cover);
  const props = (file: Attachment) => ({ file, onOpen: () => onOpenFile(file), onRemove: () => onRemoveFile(file) });
  const more = others.length - LISTED;
  return (
    <>
      {cover && <Cover {...props(cover)} />}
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

function Window({ title, wide, onClose, actions, children }: { title: string; wide?: boolean; onClose: () => void; actions: ReactNode; children: ReactNode }) {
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
