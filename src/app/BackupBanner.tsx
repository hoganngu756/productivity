import { useState, type ReactNode } from 'react';
import type { AutoBackup, AutoBackupState } from './autoBackup';

interface Props {
  auto: AutoBackup;
  state: AutoBackupState;
  reminder: { isDue: boolean; hasExported: boolean; snooze: () => void };
  onExport: () => Promise<string>;
}

/** Under the header when your backups need you. Shows nothing otherwise. */
export function BackupBanner({ auto, state, reminder, onExport }: Props) {
  /** The state you put off, until something changes or the app is opened again. */
  const [ignored, setIgnored] = useState<string | null>(null);
  /** How the export went. */
  const [notice, setNotice] = useState('');
  const button = (label: string, onClick: () => void) => (
    <button type="button" className="link-button" onClick={onClick}>
      {label}
    </button>
  );
  const banner = (text: string, buttons: ReactNode) => (
    <section className="backup-banner" aria-label="Backups">
      <p>{text}</p>
      {buttons}
    </section>
  );

  if (notice) return banner(notice, button('Close', () => setNotice('')));
  if (state.status === 'unsupported' && reminder.isDue) {
    return banner(
      reminder.hasExported
        ? 'Your last backup is over a week old, and this browser holds the only copy of what’s new.'
        : 'You haven’t backed up yet. This browser holds the only copy of your notes and problems.',
      <>
        {button('Export now', () => void onExport().then(setNotice))}
        {button('Remind me in a week', reminder.snooze)}
      </>,
    );
  }
  if (state.status === ignored) return null;
  const later = button('Not now', () => setIgnored(state.status));
  if (state.status === 'paused') {
    return banner(
      `Automatic backups are paused. The browser wants your permission to use “${state.folder}” again.`,
      <>
        {button('Resume', () => void auto.resume())}
        {later}
      </>,
    );
  }
  if (state.status === 'failed') {
    return banner(
      `The last automatic backup to “${state.folder}” didn’t work. The folder may have been moved or deleted, or the disk may be full.`,
      <>
        {button('Try again', () => void auto.save())}
        {button('Choose another folder', () => void auto.choose().then(setNotice))}
        {later}
      </>,
    );
  }
  return null;
}
