import { Menu } from '../../../components/Menu';
import type { Board } from '../logic/board';

interface Props {
  boards: Board[];
  /** The one that is open. Null where all of them show. */
  current: Board | null;
  onPick: (board: Board) => void;
  onAdd: () => void;
  onRename: () => void;
  onReorder: () => void;
  onDelete: () => void;
}

/** Says which board you're on, and opens another. */
export function BoardPicker({ boards, current, onPick, onAdd, onRename, onReorder, onDelete }: Props) {
  const name = current?.name ?? 'All boards';
  return (
    <Menu
      label={`Boards, ${current ? `on ${name}` : 'showing all'}`}
      buttonClass="button board-picker"
      buttonProps={{ title: name }}
      floating
      fromStart
      icon={
        <>
          <span>{name}</span>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </>
      }
      items={[
        ...boards.map((board) => ({ label: board.name, checked: board === current, onSelect: () => onPick(board) })),
        { label: 'New board', apart: true, onSelect: onAdd },
        ...(current ? [{ label: 'Rename board', onSelect: onRename }] : []),
        ...(boards.length > 1 ? [{ label: 'Reorder boards', onSelect: onReorder }] : []),
        // There is always one.
        ...(current ? [{ label: 'Delete board', danger: true, disabled: boards.length === 1, onSelect: onDelete }] : []),
      ]}
    />
  );
}
