import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { CrashGuard, CrashScreen } from './app/CrashScreen';
import { usedImages } from './app/backup';
import { createAppUpdate } from './app/appUpdate';
import { loadSetup } from './app/setup';
import { loadColors } from './app/colors';
import { loadFont } from './app/font';
import { applyTheme, loadTheme } from './app/theme';
import { createEventStore } from './features/events';
import { createConnectedCalendars } from './features/connectedCalendars';
import { createLeetCodeRepository } from './features/leetcode';
import { createNotesRepository } from './features/notes';
import { createTimerRepository } from './features/timer';
import { FIRST_BOARD, createBoardStore, createTodoStore, loadTodoView } from './features/todo';
import { createImageStore, createIndexedDbRecords } from './lib/images';
import { loadNoteFont } from './lib/noteFont';
import { indexedDbRecords } from './lib/records';
import { startScrollMemory } from './lib/scrollMemory';
import { storage } from './lib/storage';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource-variable/figtree/wght-italic.css';
// The other fonts, for the app and for notes. Each is only read once it is used.
import './styles/fonts.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter/wght-italic.css';
import '@fontsource-variable/ibm-plex-sans/wght.css';
import '@fontsource-variable/ibm-plex-sans/wght-italic.css';
import '@fontsource-variable/nunito-sans/wght.css';
import '@fontsource-variable/nunito-sans/wght-italic.css';
import '@fontsource-variable/lora/wght.css';
import '@fontsource-variable/lora/wght-italic.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import './styles/slanted.css';
import './styles/tokens.css';
import './styles/global.css';

let opened = false;

async function bootstrap() {
  const repository = createTimerRepository(storage);
  const leetcodeRepository = createLeetCodeRepository(storage);
  const notesRepository = createNotesRepository(storage);
  const todos = createTodoStore(storage);
  const boards = createBoardStore(storage);
  const events = createEventStore(storage);
  const images = createImageStore(createIndexedDbRecords());
  const connectedCalendars = createConnectedCalendars({ records: indexedDbRecords('productivity-google-calendars', 'calendars') });
  // The app doesn't wait long for them: they also show once they are there.
  const calendarsLoaded = Promise.race([connectedCalendars.load(), new Promise((resolve) => setTimeout(resolve, 1000))]);
  // Before anything shows, so that the text doesn't change shape and notes on the board are measured right.
  const readFont = () => document.fonts.load(`1em ${getComputedStyle(document.documentElement).getPropertyValue('--font-ui')}`);
  const font = Promise.race([loadFont().then(readFont).catch(() => {}), new Promise((resolve) => setTimeout(resolve, 3000))]);
  const [initialTheme, initial, leetcodeInitial, notesInitial, todosInitial, eventsInitial, todoView, boardsInitial] = await Promise.all([
    loadTheme(),
    repository.load(),
    leetcodeRepository.load(),
    notesRepository.load(),
    todos.load(),
    events.load(),
    loadTodoView(storage),
    boards.load(),
  ]);
  const setup = await loadSetup(
    storage,
    [notesRepository.topics, notesRepository.notes, notesRepository.templates, { load: leetcodeRepository.loadProblems }, todos, boards, events],
    initial,
  );
  await font;
  await calendarsLoaded;
  applyTheme(initialTheme);
  await loadColors();
  await loadNoteFont();
  startScrollMemory();

  // In development it would keep showing old code.
  const update = createAppUpdate(import.meta.env.PROD ? navigator.serviceWorker : undefined, () => location.reload());
  // Asks the browser not to clear the notes when the disk is full.
  if (import.meta.env.PROD) void navigator.storage?.persist?.();

  opened = true;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <CrashGuard>
        <App
          initialTheme={initialTheme}
          timer={{ initial, repository }}
          leetcode={{ initial: leetcodeInitial, repository: leetcodeRepository }}
          notes={{ initial: notesInitial, repository: notesRepository }}
          todos={{ initial: todosInitial ?? [], store: todos, boards: { initial: boardsInitial ?? [FIRST_BOARD], store: boards } }}
          events={{ initial: eventsInitial ?? [], store: events }}
          connectedCalendars={connectedCalendars}
          todoView={todoView}
          images={images}
          backupFolder={indexedDbRecords('productivity-backups', 'folders')}
          update={update}
          setup={setup}
        />
      </CrashGuard>
    </StrictMode>,
  );

  // Only when both lists can really be read: unreadable ones would make every image look unused.
  const [notes, problems, templates, planned, tasks] = await Promise.all([
    notesRepository.notes.load(),
    leetcodeRepository.loadProblems(),
    // Not stored until one is changed; the starting ones have no images.
    notesRepository.templates.load(),
    // Nor are events and tasks until there is one.
    events.load(),
    todos.load(),
  ]);
  if (notes && problems) await images.sweep(usedImages({ notes, problems, templates: templates ?? [], events: planned ?? [], todos: tasks ?? [] }));
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  if (!opened) createRoot(document.getElementById('root')!).render(<CrashScreen error={error} />);
});
