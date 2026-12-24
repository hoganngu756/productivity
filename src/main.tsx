import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { usedImages } from './app/backup';
import { applyTheme, loadTheme } from './app/theme';
import { createLeetCodeRepository } from './features/leetcode';
import { createNotesRepository } from './features/notes';
import { createTimerRepository } from './features/timer';
import { createImageStore, createIndexedDbRecords } from './lib/images';
import { indexedDbRecords } from './lib/records';
import { startScrollMemory } from './lib/scrollMemory';
import { storage } from './lib/storage';
import './styles/tokens.css';
import './styles/global.css';

async function bootstrap() {
  const repository = createTimerRepository(storage);
  const leetcodeRepository = createLeetCodeRepository(storage);
  const notesRepository = createNotesRepository(storage);
  const images = createImageStore(createIndexedDbRecords());
  const [initialTheme, initial, leetcodeInitial, notesInitial] = await Promise.all([
    loadTheme(),
    repository.load(),
    leetcodeRepository.load(),
    notesRepository.load(),
  ]);
  applyTheme(initialTheme);
  startScrollMemory();

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App
        initialTheme={initialTheme}
        timer={{ initial, repository }}
        leetcode={{ initial: leetcodeInitial, repository: leetcodeRepository }}
        notes={{ initial: notesInitial, repository: notesRepository }}
        images={images}
        backupFolder={indexedDbRecords('productivity-backups', 'folders')}
      />
    </StrictMode>,
  );

  // Only when both lists can really be read: unreadable ones would make every image look unused.
  const [notes, problems, templates] = await Promise.all([
    notesRepository.notes.load(),
    leetcodeRepository.loadProblems(),
    // Not stored until one is changed; the starting ones have no images.
    notesRepository.templates.load(),
  ]);
  if (notes && problems) await images.sweep(usedImages({ notes, problems, templates: templates ?? [] }));
}

void bootstrap();
