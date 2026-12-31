import { useEffect } from 'react';
import { useModal } from '../components/useModal';
import { isMac, modKey } from '../lib/keys';

type Group = [title: string, keys: [key: string, what: string][]];

/** A column at a time, so that all of it fits in a window of the usual size. */
const columns = (views: readonly string[], leetcode: boolean): Group[][] => [
  [
    [
      'Everywhere',
      [
        ...views.map((name, i): [string, string] => [String(i + 1), name]),
        [modKey('K'), 'Search'],
        [modKey(','), 'Settings'],
        ['?', 'This list'],
      ],
    ],
    [
      'Timer',
      [
        ['Space', 'Start or pause'],
        ['R', 'Reset'],
        ['S', 'Skip'],
      ],
    ],
    [
      leetcode ? 'Notes and LeetCode' : 'Notes',
      [
        ['N', leetcode ? 'New note or problem' : 'New note'],
        ['↑  ↓', 'Go through the list'],
        ['Enter', 'Open'],
        ['Delete', leetcode ? 'Delete the note' : 'Delete'],
        [modKey('Z'), 'Undo deleting or moving'],
      ],
    ],
  ],
  [
    [
      'To-do',
      [
        ['N', 'New note or task'],
        ['E', 'New event'],
        ['B', 'Board'],
        ['L', 'List'],
        ['C', 'Calendar'],
        ['−  +', 'Zoom the board'],
        ['0', 'Back to 100%'],
        [modKey('V'), 'Paste a picture, file or note'],
        [modKey('Z'), 'Undo'],
        [isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z', 'Do it again'],
      ],
    ],
    [
      'List and calendar',
      [
        [modKey('Enter'), 'Check a task off, in the list'],
        [isMac ? '⌥↑  ⌥↓' : 'Alt+↑  Alt+↓', 'Move a task, in the list'],
        ['T', 'Today'],
        ['Page Up  Page Down', 'Other months'],
      ],
    ],
  ],
  [
    [
      'Selected note or event',
      [
        ['Esc', 'Select a note after writing'],
        ['Enter', 'Write on it, or open it'],
        ['Shift+Click', 'Select several notes'],
        [modKey('A'), 'Select all notes'],
        ['Arrow keys', 'Move notes'],
        ['Delete', 'Delete'],
        [modKey('D'), 'Duplicate'],
        [modKey('C'), 'Copy'],
        [modKey('X'), 'Cut'],
      ],
    ],
    [
      'While you write',
      [
        [modKey('B'), 'Bold'],
        [modKey('I'), 'Italic'],
        [modKey('U'), 'Underline'],
        [modKey('K'), 'Link selected text, in Notes'],
        ['Tab', 'Indent, in Notes'],
        [modKey('Enter'), 'Save an event'],
        ['Esc  Esc', 'Stop writing'],
      ],
    ],
  ],
];

/** `views` are the names of those that show, in order. */
export function ShortcutsWindow({ views, leetcode, onClose }: { views: readonly string[]; leetcode: boolean; onClose: () => void }) {
  const modal = useModal(onClose);
  // In a low window, its button at the bottom has the focus, but you start reading at the top.
  useEffect(() => void (modal.ref.current!.scrollTop = 0), [modal.ref]);
  return (
    <dialog {...modal} className="dialog shortcuts-dialog" aria-label="Keyboard shortcuts" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="shortcuts-dialog__inside">
        <h2 className="dialog__title">Keyboard shortcuts</h2>
        <div className="shortcuts">
          {columns(views, leetcode).map((groups, i) => (
            <div key={i}>
              {groups.map(([title, keys]) => (
                <section key={title}>
                  <h3>{title}</h3>
                  <dl>
                    {keys.map(([key, what]) => (
                      <div key={what}>
                        <dt>{what}</dt>
                        <dd>
                          {key.split('  ').map((one, at) => (
                            <kbd key={at}>{one}</kbd>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ))}
        </div>
        <div className="dialog__buttons">
          <button type="button" className="button button--primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
