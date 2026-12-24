import { dayStamp } from '../lib/backup';
import type { Records } from '../lib/records';

// Not in TypeScript's own types yet: only Chrome and Edge have these.
interface Permissions {
  queryPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
}
type Folder = FileSystemDirectoryHandle & Permissions;
declare global {
  interface Window {
    showDirectoryPicker?: (options: { id: string; mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }
}

/** The folder in use, shared by all tabs. */
export interface FolderRecord {
  folder: FileSystemDirectoryHandle;
  /** Names of the files made here, oldest first. No others are ever written to or removed. */
  files: string[];
  /** Epoch ms. */
  savedAt: number | null;
  /** The `lastChange` that is in the newest file. */
  savedThrough: number;
}

export type AutoBackupState =
  /** Until the first look, and for good in browsers that can't save to a folder. */
  | { status: 'loading' | 'unsupported' | 'off' }
  /** Paused: the browser wants the user's permission again. */
  | { status: 'on' | 'paused' | 'failed'; folder: string; savedAt: number | null };

interface Options {
  records: Records<FolderRecord>;
  /** The contents of a backup file. */
  write: () => Promise<string>;
  /** Epoch ms of the newest edit. */
  lastChange: () => number;
  /** Asks for a folder. Missing where the browser can't. */
  pick?: () => Promise<FileSystemDirectoryHandle>;
}

const RECORD = 'folder';
const KEEP = 7;
const CHECK_EVERY = 60_000;
const SAVE_EVERY = 5 * 60_000;
const ACCESS = { mode: 'readwrite' } as const;

/** One tab at a time, so two of them don't write the same file at once. */
const alone = <T>(task: () => Promise<T>): Promise<T> =>
  navigator.locks ? navigator.locks.request('productivity:auto-backup', task) : task();

const exists = (folder: Folder, name: string) =>
  folder.getFileHandle(name).then(
    () => true,
    (error: unknown) => {
      if ((error as DOMException).name === 'NotFoundError') return false;
      throw error;
    },
  );

/** Today's file: the one made earlier today, else a name that nothing in the folder has. */
async function fileFor(folder: Folder, files: readonly string[]): Promise<string> {
  const base = `productivity-auto-backup-${dayStamp()}`;
  const mine = [...files].reverse().find((name) => name.startsWith(base));
  if (mine) return mine;
  for (let n = 1; ; n += 1) {
    const name = n === 1 ? `${base}.json` : `${base}-${n}.json`;
    if (!(await exists(folder, name))) return name;
  }
}

/** Keeps recent backups in a folder on the computer, for as long as the app is open. */
export function createAutoBackup({ records, write, lastChange, pick }: Options) {
  let state: AutoBackupState = { status: pick ? 'loading' : 'unsupported' };
  const listeners = new Set<() => void>();
  const show = (next: AutoBackupState) => {
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    listeners.forEach((listener) => listener());
  };
  const load = () => records.get(RECORD).catch(() => undefined);
  let triedAt = 0;

  /** Saves if anything changed since the last time. `always` saves anyway, `patient` leaves some time in between. */
  async function run(how?: 'always' | 'patient'): Promise<void> {
    const record = await load();
    if (!record) return show({ status: 'off' });
    const folder = record.folder as Folder;
    const about = { folder: folder.name, savedAt: record.savedAt };
    try {
      if ((await folder.queryPermission(ACCESS)) !== 'granted') return show({ status: 'paused', ...about });
      // Read first: an edit made while the file is written then counts as a newer one.
      const through = lastChange();
      const isDue = how === 'always' || through > record.savedThrough;
      const tooSoon = how === 'patient' && Date.now() - Math.max(record.savedAt ?? 0, triedAt) < SAVE_EVERY;
      // A failure stays visible until a backup works.
      if (!isDue || tooSoon) return state.status === 'failed' ? undefined : show({ status: 'on', ...about });
      triedAt = Date.now();

      const text = await write();
      const name = await fileFor(folder, record.files);
      // The old contents stay until the new ones are complete.
      const file = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await file.write(text);
      await file.close();

      const files = [...record.files.filter((other) => other !== name), name];
      for (const old of files.splice(0, files.length - KEEP)) await folder.removeEntry(old).catch(() => {});
      const savedAt = Date.now();
      await records.set(RECORD, { folder, files, savedAt, savedThrough: through });
      show({ status: 'on', folder: folder.name, savedAt });
    } catch (error) {
      const isRefused = (error as DOMException).name === 'NotAllowedError';
      show({ status: isRefused ? 'paused' : 'failed', ...about });
    }
  }
  const save = () => alone(() => run('always'));

  return {
    state: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    save,

    /** Runs until the returned function is called. */
    start() {
      if (!pick) return () => {};
      const check = () => void alone(() => run('patient'));
      const onVisibility = () => {
        // Often the last chance before the tab is closed.
        if (document.visibilityState === 'hidden') void alone(() => run());
        else check();
      };
      void alone(() => run());
      const timer = setInterval(check, CHECK_EVERY);
      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    },

    /** Call from a click, as the browser only then shows its dialogs. Resolves to what went wrong, if anything did. */
    async choose(): Promise<string> {
      try {
        const folder = await pick!();
        await alone(async () => {
          const old = await load();
          // Files from last time go on counting towards the ones to keep.
          const files = old && (await old.folder.isSameEntry(folder)) ? old.files : [];
          await records.set(RECORD, { folder, files, savedAt: null, savedThrough: 0 });
        });
        await save();
        return '';
      } catch (error) {
        return (error as DOMException).name === 'AbortError' ? '' : 'That folder can’t be used. Try another one.';
      }
    },
    /** Call from a click, like `choose`. */
    async resume() {
      const record = await load();
      await (record?.folder as Folder | undefined)?.requestPermission(ACCESS).catch(() => {});
      await alone(() => run());
    },
    /** The files stay. */
    async turnOff() {
      await alone(() => records.remove(RECORD).catch(() => {}));
      show({ status: 'off' });
    },
  };
}

export type AutoBackup = ReturnType<typeof createAutoBackup>;
