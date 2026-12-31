import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Notice } from '../components/Notice';
import { BackupsContext } from '../components/useBackup';
import { useEvents, type EventData } from '../features/events';
import { createConnectedCalendars, type ConnectedCalendars } from '../features/connectedCalendars';
import { LeetCodeFeature, problemPages, useProblems, type LeetCodeData, type LeetCodeRepository, type Problem } from '../features/leetcode';
import { NotesFeature, notePages, subjectsIn, useNotes, type NotesData, type NotesRepository } from '../features/notes';
import {
  PHASE_LABELS,
  TimerFeature,
  type SessionEnd,
  type TimerData,
  type TimerHandle,
  type TimerRepository,
  type TimerStatusChange,
} from '../features/timer';
import { TodoFeature, useTodos, type TodoData, type TodoViewStore } from '../features/todo';
import { createPageStore, pageHref } from '../lib/pages';
import { inWindow, modKey, withMod } from '../lib/keys';
import { returnTo } from '../lib/scrollMemory';
import { useNotice } from '../lib/useNotice';
import { useShortcuts } from '../lib/useShortcuts';
import { PagesContext, usePublishPages } from '../lib/usePages';
import { ImagesContext, type ImageStore } from '../lib/images';
import { memoryRecords, type Records } from '../lib/records';
import { AutoBackupDialog } from './AutoBackupDialog';
import { BackupBanner } from './BackupBanner';
import { EventBanner } from './EventBanner';
import { SearchButton } from './SearchButton';
import { SettingsDialog, type SettingsSection } from './SettingsDialog';
import { ShortcutsWindow } from './ShortcutsWindow';
import { SetupDialog } from './SetupDialog';
import { SessionEndNotice } from './SessionEndNotice';
import { createAutoBackup, type FolderRecord } from './autoBackup';
import { UpdateBanner } from './UpdateBanner';
import type { AppUpdate } from './appUpdate';
import { EXISTING_SETUP, type Setup, type SetupStore } from './setup';
import { useTheme, type ThemePreference } from './theme';
import { useBackups } from './useBackups';
import { useExportReminder } from './useExportReminder';
import { VIEWS, VIEW_LABELS, useView } from './views';

// Typing in one view leaves the others alone.
const Notes = memo(NotesFeature);
const LeetCode = memo(LeetCodeFeature);
const Todos = memo(TodoFeature);
const NO_PROBLEMS: Problem[] = [];
const NO_CALENDARS = createConnectedCalendars({ records: memoryRecords() });
const BOARD: TodoViewStore = { initial: 'board', save: () => {} };

interface Props {
  initialTheme: ThemePreference;
  timer: { initial: TimerData; repository: TimerRepository };
  leetcode: { initial: LeetCodeData; repository: LeetCodeRepository };
  notes: { initial: NotesData; repository: NotesRepository };
  todos: TodoData;
  events: EventData;
  connectedCalendars?: ConnectedCalendars;
  todoView?: TodoViewStore;
  images: ImageStore;
  /** Where the folder for automatic backups is remembered. */
  backupFolder: Records<FolderRecord>;
  update?: AppUpdate;
  setup?: SetupStore;
}

/** App shell. Each feature is a sibling folder under src/features and gets a view here. */
export function App({ initialTheme, timer, leetcode, notes, todos, events, connectedCalendars = NO_CALENDARS, todoView = BOARD, images, backupFolder, update, setup: setupStore = EXISTING_SETUP }: Props) {
  const [theme, setTheme] = useTheme(initialTheme);
  const { view, hash, links } = useView();
  // Filled up front, as a view that was never opened can still be linked to.
  const [pages] = useState(() =>
    createPageStore([...notePages(notes.initial.notes), ...problemPages(leetcode.initial.problems)]),
  );
  // Kept here rather than in the views, so that a backup or another tab also reaches views not opened yet.
  const noteData = useNotes(notes);
  const problemData = useProblems(leetcode);
  const todoData = useTodos(todos);
  const eventData = useEvents(events);
  // Only to look at, so in no backup.
  const { events: feedEvents } = useSyncExternalStore(connectedCalendars.subscribe, connectedCalendars.state);
  useEffect(() => connectedCalendars.start(), [connectedCalendars]);
  const allEvents = useMemo(() => [...eventData.events, ...feedEvents], [eventData.events, feedEvents]);
  const allNotes = useMemo(() => notePages(noteData.notes), [noteData.notes]);
  const allProblems = useMemo(() => problemPages(problemData.problems), [problemData.problems]);
  usePublishPages(pages, 'note', allNotes);
  usePublishPages(pages, 'problem', allProblems);
  const openPage = [...allNotes, ...allProblems].find((page) => pageHref(page) === hash);
  const title = openPage ? openPage.title.trim() || 'Untitled' : VIEW_LABELS[view];
  const timerHandle = useRef<TimerHandle>(null);
  const [timerStatus, setTimerStatus] = useState<TimerStatusChange | null>(null);
  /** The session that ended while you weren't looking at the timer, which shows it itself. */
  const [sessionEnd, setSessionEnd] = useState<SessionEnd | null>(null);
  // Or once the next one was started in another window.
  const wentOn = !sessionEnd?.started && timerStatus?.running && timerStatus.phase === sessionEnd?.next;
  if (sessionEnd && (view === 'timer' || wentOn)) setSessionEnd(null);
  const reminder = useExportReminder(
    useMemo(() => [...noteData.notes, ...problemData.problems, ...todoData.todos, ...eventData.events], [noteData.notes, problemData.problems, todoData.todos, eventData.events]),
  );
  const { backupText, exportAll, importText, importFirst } = useBackups({
    notes: noteData,
    leetcode: problemData,
    todos: todoData,
    events: eventData,
    timer: timerHandle,
    images,
    onExported: reminder.onExported,
  });

  /** Deleted items too: deleting is a change. */
  const lastChange = () => {
    const { topics, notes: live, deleted, templates } = noteData;
    const edited = [topics, live, deleted.topics, deleted.notes, templates, problemData.problems, problemData.deleted, todoData.all, todoData.boards, todoData.deletedBoards, eventData.all].flat();
    const sessions = timerHandle.current?.latest().sessions ?? [];
    return Math.max(0, ...edited.map((item) => item.updatedAt), ...sessions.map((s) => s.completedAt));
  };
  const latest = useRef({ lastChange, backupText });
  latest.current = { lastChange, backupText };
  const [auto] = useState(() =>
    createAutoBackup({
      records: backupFolder,
      write: () => latest.current.backupText(),
      lastChange: () => latest.current.lastChange(),
      pick: window.showDirectoryPicker && (() => window.showDirectoryPicker!({ id: 'backups', mode: 'readwrite' })),
    }),
  );
  const autoState = useSyncExternalStore(auto.subscribe, auto.state);
  useEffect(() => auto.start(), [auto]);
  const [showAuto, setShowAuto] = useState(false);
  const [setup, setSetup] = useState(setupStore.initial);
  const [asking, setAsking] = useState<'welcome' | 'subjects' | null>(setup ? null : 'welcome');
  /** The section that the settings open at, while they are open. */
  const [settingsAt, setSettingsAt] = useState<SettingsSection | null>(null);
  const saveSetup = useCallback(
    (next: Setup) => {
      setSetup(next);
      setupStore.save(next);
    },
    [setupStore],
  );
  useEffect(
    () =>
      setupStore.subscribe((next) => {
        setSetup(next);
        // Answered in another tab.
        setAsking((now) => (now === 'welcome' ? null : now));
      }),
    [setupStore],
  );
  const answer = (next: Setup) => {
    if (!setup) noteData.actions.startWith(next.subjects);
    else {
      const more = next.subjects.filter((s) => !setup.subjects.includes(s));
      if (more.length > 0) noteData.actions.addSubjects(more);
    }
    saveSetup(next);
    setAsking(null);
  };
  const backups = useMemo(
    () => ({
      exportAll,
      async importText(text: string) {
        const { message, problems } = await importText(text);
        // They would seem to be missing.
        if (problems > 0 && setup && !setup.leetcode) saveSetup({ ...setup, leetcode: true });
        // What came in can be older than the last backup.
        if ('folder' in auto.state()) void auto.save();
        return message;
      },
      openAutomatic: () => setShowAuto(true),
    }),
    [exportAll, importText, auto, setup, saveSetup],
  );
  // Views mount on their first visit, so the timer view never loads the code editor.
  const [visited, setVisited] = useState([view]);
  if (!visited.includes(view)) setVisited([...visited, view]);

  const showsLeetCode = setup?.leetcode ?? false;
  const shownViews = VIEWS.filter((v) => v !== 'leetcode' || showsLeetCode || view === v);

  const [showKeys, setShowKeys] = useState(false);
  const openKeys = useCallback(() => setShowKeys(true), []);
  useShortcuts({
    keys: {
      ...Object.fromEntries(
        shownViews.map((v, i) => [
          String(i + 1),
          () => {
            returnTo(links[v]);
            window.location.hash = links[v];
          },
        ]),
      ),
      '?': openKeys,
    },
  });
  const [said, say] = useNotice(view);
  const saveFailed = noteData.saveFailed || problemData.saveFailed || todoData.saveFailed || eventData.saveFailed;
  // These work while you write too.
  const onModKey = useRef((_: KeyboardEvent) => {});
  onModKey.current = (e) => {
    if (e.defaultPrevented || !withMod(e) || e.shiftKey || e.altKey) return;
    if (e.key === ',' && !inWindow()) {
      e.preventDefault();
      if (!e.repeat) setSettingsAt('general');
    }
    if (e.key.toLowerCase() !== 's') return;
    // The browser would save the page as a file.
    e.preventDefault();
    // A window has its own way to save.
    if (e.repeat || inWindow()) return;
    say(saveFailed ? 'Not saved: this browser didn’t store your latest changes.' : 'Already saved. Everything here is saved as you go.', view, undefined, true);
  };
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => onModKey.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="app" data-view={view}>
      <div className="app__top">
        <header className="app__header">
          <span className="app__brand">Study Desk</span>
          <nav className="segmented" aria-label="Views">
            {shownViews.map((v, i) => (
              <a
                key={v}
                href={links[v]}
                className="segmented__option"
                title={`${VIEW_LABELS[v]} (${i + 1})`}
                aria-current={view === v ? 'page' : undefined}
                aria-label={v === 'timer' && timerStatus?.running ? `Timer (${PHASE_LABELS[timerStatus.phase].toLowerCase()} running)` : undefined}
                onClick={() => returnTo(links[v])}
              >
                {VIEW_LABELS[v]}
                {v === 'timer' && timerStatus?.running && (
                  <span className="running-mark" data-phase={timerStatus.phase} />
                )}
              </a>
            ))}
          </nav>
          <div className="app__tools">
            <SearchButton topics={noteData.topics} notes={noteData.notes} problems={showsLeetCode ? problemData.problems : NO_PROBLEMS} todos={todoData.todos} boards={todoData.boards} events={allEvents} />
            <button type="button" className="settings-button" aria-label="App settings" title={`Settings (${modKey(',')})`} aria-haspopup="dialog" onClick={() => setSettingsAt('general')}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M10.3 3h3.4l.5 2.6 1.7 1 2.5-.9 1.7 3-2 1.7v2l2 1.7-1.7 3-2.5-.9-1.7 1-.5 2.6h-3.4l-.5-2.6-1.7-1-2.5.9-1.7-3 2-1.7v-2l-2-1.7 1.7-3 2.5.9 1.7-1z" />
              </svg>
            </button>
          </div>
        </header>
        {update && <UpdateBanner update={update} />}
        <BackupBanner auto={auto} state={autoState} reminder={reminder} onExport={exportAll} />
        <EventBanner events={allEvents} />
      </div>
      <main className="app__main">
        {/* Views stay mounted when hidden: the timer keeps counting and chiming, and unsaved UI state survives. */}
        <BackupsContext.Provider value={backups}>
          <div hidden={view !== 'timer'}>
            <TimerFeature
              initial={timer.initial}
              repository={timer.repository}
              active={view === 'timer'}
              otherTitle={view === 'timer' ? undefined : title}
              handleRef={timerHandle}
              onStatus={setTimerStatus}
              onEnd={setSessionEnd}
              onOpenSettings={() => setSettingsAt('timer')}
              settingsWindow={
                settingsAt && setup
                  ? (timerSettings) => (
                      <SettingsDialog
                        openAt={settingsAt}
                        theme={theme}
                        onTheme={setTheme}
                        setup={setup}
                        onLeetcode={(leetcode) => saveSetup({ ...setup, leetcode })}
                        onChangeSubjects={() => setAsking('subjects')}
                        timer={timerSettings}
                        connectedCalendars={connectedCalendars}
                        onClose={() => setSettingsAt(null)}
                      />
                    )
                  : undefined
              }
            />
          </div>
          <PagesContext.Provider value={pages}>
            <ImagesContext.Provider value={images}>
              <div hidden={view !== 'todo'}>{visited.includes('todo') && <Todos data={todoData} events={eventData} feedEvents={feedEvents} view={todoView} onShowKeys={openKeys} />}</div>
              <div hidden={view !== 'leetcode'}>{visited.includes('leetcode') && <LeetCode data={problemData} />}</div>
              <div hidden={view !== 'notes'}>{visited.includes('notes') && <Notes data={noteData} />}</div>
            </ImagesContext.Provider>
          </PagesContext.Provider>
        </BackupsContext.Provider>
      </main>
      <SessionEndNotice
        end={sessionEnd}
        onStart={() => {
          timerHandle.current?.start();
          setSessionEnd(null);
        }}
        onClose={() => setSessionEnd(null)}
      />
      {asking && (
        <SetupDialog
          setup={asking === 'welcome' ? null : setup}
          onSave={answer}
          onImport={async (text) => {
            const result = await importFirst(text);
            if (result.imported) saveSetup({ subjects: subjectsIn(noteData.latest().topics), leetcode: result.problems > 0 });
            return result;
          }}
          onClose={() => setAsking(null)}
        />
      )}
      <Notice notice={said} onClose={() => say('')} />
      {showKeys && <ShortcutsWindow views={shownViews.map((v) => VIEW_LABELS[v])} leetcode={showsLeetCode} onClose={() => setShowKeys(false)} />}
      {showAuto && <AutoBackupDialog auto={auto} state={autoState} onClose={() => setShowAuto(false)} />}
    </div>
  );
}
