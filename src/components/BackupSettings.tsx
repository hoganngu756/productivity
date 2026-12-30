import { useState } from 'react';
import { useBackup } from './useBackup';

export function BackupSettings() {
  const [notice, setNotice] = useState('');
  const { exportBackup, importBackup, autoBackup, input } = useBackup(setNotice);
  return (
    <fieldset className="settings__group">
      <legend>Backup</legend>
      <p className="settings__text">
        One file with your tasks, events, notes, images, problems, timer settings and sessions. Without
        one, this browser holds the only copy.
      </p>
      <div className="settings__buttons">
        <button type="button" className="button" onClick={exportBackup}>
          Export backup
        </button>
        <button type="button" className="button" onClick={importBackup}>
          Import backup
        </button>
        <button type="button" className="button" onClick={autoBackup}>
          Automatic backups
        </button>
        {input}
      </div>
      <p className="settings__text" role="status">
        {notice}
      </p>
    </fieldset>
  );
}
