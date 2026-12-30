import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react';
import type { MenuItem } from '../../../components/Menu';
import { TaskFiles } from './Attachments';
import { TaskCheck, TaskDue, TaskMenu, TaskRepeat, TaskText, taskState, type TaskProps } from './TaskParts';

interface Props extends TaskProps {
  moves?: MenuItem[];
  rowProps?: HTMLAttributes<HTMLLIElement>;
  handle?: ReactNode;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
}

/** A task as a line of the list. Its bullet is the checkbox. */
export function TaskLine({ moves, rowProps, handle, onKeyDown, ...task }: Props) {
  const { className, ...state } = taskState(task);
  return (
    <li {...rowProps} {...state} className={`task-line ${className}`}>
      {handle}
      <TaskCheck {...task} />
      <TaskText {...task} onKeyDown={onKeyDown} />
      <TaskFiles {...task} />
      {task.board && <span className="task-line__board" title={task.board}>{task.board}</span>}
      <TaskDue {...task} />
      <TaskRepeat {...task} />
      <TaskMenu {...task} moves={moves} />
    </li>
  );
}
