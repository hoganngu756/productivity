import { memo, useMemo, useRef, useState } from 'react';
import { BackupsContext } from '../components/useBackup';
import { LeetCodeFeature, problemPages, useProblems, type LeetCodeData, type LeetCodeRepository } from '../features/leetcode';
import { NotesFeature, notePages, useNotes, type NotesData, type NotesRepository } from '../features/notes';
import { TimerFeature, type TimerData, type TimerHandle, type TimerRepository } from '../features/timer';
import { createPageStore } from '../lib/pages';
import { PagesContext, usePublishPages } from '../lib/usePages';
import { ImagesContext, type ImageStore } from '../lib/images';
import { SearchButton } from './SearchButton';
import { THEMES, useTheme, type ThemePreference } from './theme';
import { useBackups } from './useBackups';
import { VIEWS, VIEW_LABELS, useView } from './views';

// Typing in one view leaves the others alone.
const Notes = memo(NotesFeature);
const LeetCode = memo(LeetCodeFeature);

const THEME_LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

interface Props {
  initialTheme: ThemePreference;
  timer: { initial: TimerData; repository: TimerRepository };
  leetcode: { initial: LeetCodeData; repository: LeetCodeRepository };
  notes: { initial: NotesData; repository: NotesRepository };
  images: ImageStore;
}

/** App shell. Each feature is a sibling folder under src/features and gets a view here. */
export function App({ initialTheme, timer, leetcode, notes, images }: Props) {
  const [theme, setTheme] = useTheme(initialTheme);
  const { view, links } = useView();
  // Filled up front, as a view that was never opened can still be linked to.
  const [pages] = useState(() =>
    createPageStore([...notePages(notes.initial.notes), ...problemPages(leetcode.initial.problems)]),
  );
  // Kept here rather than in the views, so that a backup or another tab also reaches views not opened yet.
  const noteData = useNotes(notes);
  const problemData = useProblems(leetcode);
  usePublishPages(pages, 'note', useMemo(() => notePages(noteData.notes), [noteData.notes]));
  usePublishPages(pages, 'problem', useMemo(() => problemPages(problemData.problems), [problemData.problems]));
  const timerHandle = useRef<TimerHandle>(null);
  const backups = useBackups({ notes: noteData, leetcode: problemData, timer: timerHandle, images });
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
        <div className="app__tools">
          <SearchButton topics={noteData.topics} notes={noteData.notes} problems={problemData.problems} />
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
        </div>
      </header>
      <main className="app__main">
        {/* Views stay mounted when hidden: the timer keeps counting and chiming, and unsaved UI state survives. */}
        <BackupsContext.Provider value={backups}>
          <div hidden={view !== 'timer'}>
            <TimerFeature
              initial={timer.initial}
              repository={timer.repository}
              active={view === 'timer'}
              handleRef={timerHandle}
            />
          </div>
          <PagesContext.Provider value={pages}>
            <ImagesContext.Provider value={images}>
              <div hidden={view !== 'leetcode'}>{visited.includes('leetcode') && <LeetCode data={problemData} />}</div>
              <div hidden={view !== 'notes'}>{visited.includes('notes') && <Notes data={noteData} />}</div>
            </ImagesContext.Provider>
          </PagesContext.Provider>
        </BackupsContext.Provider>
      </main>
    </div>
  );
}
