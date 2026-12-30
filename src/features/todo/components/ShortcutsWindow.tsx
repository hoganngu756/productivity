import { isMac } from '../../../lib/keys';
import { Window } from './Attachments';

const mod = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`);
const GROUPS: [title: string, keys: [key: string, what: string][]][] = [
  [
    'Anywhere in To-do',
    [
      [mod('Z'), 'Undo'],
      [isMac ? '⇧⌘Z' : 'Ctrl+Shift+Z', 'Do it again'],
      ['N', 'New note or task'],
      ['E', 'New event'],
      ['B', 'Board'],
      ['L', 'List'],
      ['C', 'Calendar'],
      [mod('K'), 'Search'],
      ['?', 'This list'],
    ],
  ],
  [
    'On the board',
    [
      ['−', 'Zoom out'],
      ['+', 'Zoom in'],
      ['0', 'Back to 100%'],
      ['Arrow keys', 'Move a note, from its checkbox'],
      ['Esc', 'Stop writing, or stop drawing a string'],
    ],
  ],
  [
    'While you write',
    [
      [mod('B'), 'Bold'],
      [mod('I'), 'Italic'],
      [mod('U'), 'Underline'],
    ],
  ],
];

export function ShortcutsWindow({ onClose }: { onClose: () => void }) {
  return (
    <Window title="Keyboard shortcuts" wide actions={null} onClose={onClose}>
      <div className="shortcuts">
        {GROUPS.map(([title, keys]) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {keys.map(([key, what]) => (
                <div key={key}>
                  <dt>{what}</dt>
                  <dd>
                    <kbd>{key}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Window>
  );
}
