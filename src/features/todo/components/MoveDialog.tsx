import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import type { Board } from '../logic/board';

interface Props {
  boards: Board[];
  /** Where the task is now. */
  from: Board;
  onSubmit: (to: Board) => void;
  onCancel: () => void;
}

/** Asks which board a task should go to. */
export function MoveDialog({ boards, from, onSubmit, onCancel }: Props) {
  const [to, setTo] = useState(from);
  return (
    <Dialog title="Move to board" submitLabel="Move" submitDisabled={to.id === from.id} onSubmit={() => onSubmit(to)} onCancel={onCancel}>
      <div className="repeat" role="radiogroup" aria-label="Board">
        {boards.map((board) => (
          <label key={board.id} className="repeat__option">
            <input type="radio" name="board" checked={board.id === to.id} onChange={() => setTo(board)} />
            {board.name}
          </label>
        ))}
      </div>
    </Dialog>
  );
}
