import { createContext, useContext } from 'react';
import { useFilePicker } from './useFilePicker';

/** Backs up the whole app, whichever view it's asked from. Both say how it went. */
export interface Backups {
  exportAll(): Promise<string>;
  importText(text: string): Promise<string>;
  /** Opens the settings for automatic backups. */
  openAutomatic(): void;
}
export const BackupsContext = createContext<Backups>({
  exportAll: async () => '',
  importText: async () => '',
  openAutomatic: () => {},
});

/** The backup actions for a view. Render `input` anywhere; `notify` shows the outcome. */
export function useBackup(notify: (text: string) => void) {
  const backups = useContext(BackupsContext);
  const { input, open } = useFilePicker('Backup file', (text) => void backups.importText(text).then(notify));
  return { exportBackup: () => void backups.exportAll().then(notify), importBackup: open, autoBackup: backups.openAutomatic, input };
}
