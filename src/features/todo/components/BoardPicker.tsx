import { Menu } from '../../../components/Menu';
import type { Board } from '../logic/board';

interface Props {
  boards: Board[];
  /** The one that shows. Null for all of them. */
  current: Board | null;
  /** How many tasks are overdue on each board that has any, by its id. */
  overdue: ReadonlyMap<string, number>;
  onPick: (board: Board) => void;
  /** Shows all of them. Left out where only one can show. */
  onPickAll?: () => void;
  onAdd: () => void;
  onRename: () => void;
  onReorder: () => void;
  onDelete: () => void;
}

/** Says which board you're on and whether others have something overdue, and opens another. */
export function BoardPicker({ boards, current, overdue, onPick, onPickAll, onAdd, onRename, onReorder, onDelete }: Props) {
  const name = current?.name ?? 'All boards';
  /** What you'd miss on this one. */
  const elsewhere = current ? boards.filter((b) => b !== current && overdue.has(b.id)).map((b) => b.name) : [];
  const missed = elsewhere.length > 0 ? `. Overdue on ${elsewhere.join(', ')}` : '';
  return (
    <Menu
      label={`Boards, ${current ? `on ${name}` : 'showing all'}${missed}`}
      buttonClass="button board-picker"
      buttonProps={{ title: name + missed }}
      floating
      fromStart
      icon={
        <>
          <span>{name}</span>
          {missed && <i className="board-picker__late" />}
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </>
      }
      items={[
        ...(onPickAll && boards.length > 1 ? [{ label: 'All boards', checked: !current, onSelect: onPickAll }] : []),
        ...boards.map((board) => ({
          label: board.name,
          detail: overdue.has(board.id) ? `${overdue.get(board.id)} overdue` : undefined,
          checked: board === current,
          onSelect: () => onPick(board),
        })),
        { label: 'New board', apart: true, onSelect: onAdd },
        ...(current ? [{ label: 'Rename board', onSelect: onRename }] : []),
        ...(boards.length > 1 ? [{ label: 'Reorder boards', onSelect: onReorder }] : []),
        // There is always one.
        ...(current ? [{ label: 'Delete board', danger: true, disabled: boards.length === 1, onSelect: onDelete }] : []),
      ]}
    />
  );
}
