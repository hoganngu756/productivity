import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useDragOrder } from '../../../components/useDragOrder';
import { useModal } from '../../../components/useModal';
import type { Board } from '../logic/board';

interface Props {
  boards: Board[];
  /** Places count in the order of `boards`. */
  onMove: (from: number, to: number) => void;
  onClose: () => void;
}

/** The boards, to put in your own order by dragging or with buttons. */
export function BoardOrderDialog({ boards, onMove, onClose }: Props) {
  const titleId = useId();
  const [moved, setMoved] = useState('');
  /** The button that was pressed. It goes along with its board, and some browsers then take the focus from it. */
  const pressed = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    pressed.current?.focus();
    pressed.current = null;
  }, [boards]);
  const move = (from: number, to: number) => {
    onMove(from, to);
    setMoved(`${boards[from].name} moved to position ${to + 1} of ${boards.length}`);
  };
  const dragProps = useDragOrder({ type: 'application/x-board', direction: 'vertical', count: boards.length, onMove: move });
  const step = (i: number, by: 1 | -1) => {
    const label = `Move ${boards[i].name} ${by === 1 ? 'down' : 'up'}`;
    const possible = i + by >= 0 && i + by < boards.length;
    return (
      <button
        type="button"
        className="button button--icon"
        aria-label={label}
        title={by === 1 ? 'Move down' : 'Move up'}
        // Not disabled, which would take the focus away at the end of the list.
        aria-disabled={!possible || undefined}
        onClick={(e) => {
          if (!possible) return;
          pressed.current = e.currentTarget;
          move(i, i + by);
        }}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={by === 1 ? 'm3 6 5 5 5-5' : 'm3 10 5-5 5 5'} />
        </svg>
      </button>
    );
  };
  return (
    <dialog {...useModal(onClose)} className="dialog" aria-labelledby={titleId}>
      <h2 id={titleId} className="dialog__title">
        Reorder boards
      </h2>
      <ul className="board-order" aria-label="Boards">
        {boards.map((board, i) => (
          <li key={board.id} {...dragProps(i)}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M5 3h2v2H5zM9 3h2v2H9zM5 7h2v2H5zM9 7h2v2H9zM5 11h2v2H5zM9 11h2v2H9z" />
            </svg>
            <span title={board.name}>{board.name}</span>
            {step(i, -1)}
            {step(i, 1)}
          </li>
        ))}
      </ul>
      <span className="visually-hidden" role="log">
        {moved}
      </span>
      <div className="dialog__buttons">
        <button type="button" className="button button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
