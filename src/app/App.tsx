import { useState } from 'react';
import { LeetCodeFeature, type LeetCodeData, type LeetCodeRepository } from '../features/leetcode';
import { NotesFeature, type NotesData, type NotesRepository } from '../features/notes';
import { TimerFeature, type TimerData, type TimerRepository } from '../features/timer';
import { THEMES, useTheme, type ThemePreference } from './theme';
import { VIEWS, VIEW_LABELS, useView } from './views';

const THEME_LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

interface Props {
  initialTheme: ThemePreference;
  timer: { initial: TimerData; repository: TimerRepository };
  leetcode: { initial: LeetCodeData; repository: LeetCodeRepository };
  notes: { initial: NotesData; repository: NotesRepository };
}

/** App shell. Each feature is a sibling folder under src/features and gets a view here. */
export function App({ initialTheme, timer, leetcode, notes }: Props) {
  const [theme, setTheme] = useTheme(initialTheme);
  const { view, links } = useView();
  // Views mount on their first visit, so the timer view never loads the code editor.
  const [visited, setVisited] = useState([view]);
  if (!visited.includes(view)) setVisited([...visited, view]);

  return (
    <div className="app" data-view={view}>
      <header className="app__header">
        <span className="app__brand">Productivity</span>
        <nav className="segmented" aria-label="Views">
          {VIEWS.map((v) => (
            <a key={v} href={links[v]} className="segmented__option" aria-current={view === v ? 'page' : undefined}>
              {VIEW_LABELS[v]}
            </a>
          ))}
        </nav>
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={theme === t}
              className="segmented__option"
              onClick={() => setTheme(t)}
            >
              {THEME_LABELS[t]}
            </button>
          ))}
        </div>
      </header>
      <main className="app__main">
        {/* Views stay mounted when hidden: the timer keeps counting and chiming, and unsaved UI state survives. */}
        <div hidden={view !== 'timer'}>
          <TimerFeature initial={timer.initial} repository={timer.repository} active={view === 'timer'} />
        </div>
        <div hidden={view !== 'leetcode'}>
          {visited.includes('leetcode') && <LeetCodeFeature initial={leetcode.initial} repository={leetcode.repository} />}
        </div>
        <div hidden={view !== 'notes'}>
          {visited.includes('notes') && <NotesFeature initial={notes.initial} repository={notes.repository} />}
        </div>
      </main>
    </div>
  );
}
