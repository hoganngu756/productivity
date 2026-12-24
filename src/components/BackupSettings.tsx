import { useState } from 'react';
import { useBackup } from './useBackup';

export function BackupSettings() {
  const [notice, setNotice] = useState('');
  const { exportBackup, importBackup, input } = useBackup(setNotice);
  return (
    <fieldset className="settings__group">
      <legend>Backup</legend>
      <p className="settings__text">
        One file with your notes, images, LeetCode problems, timer settings and sessions. This browser holds the only
        other copy.
      </p>
      <div className="settings__buttons">
        <button type="button" className="button" onClick={exportBackup}>
          Export backup
        </button>
        <button type="button" className="button" onClick={importBackup}>
          Import backup
        </button>
        {input}
      </div>
      <p className="settings__text" role="status">
        {notice}
      </p>
    </fieldset>
  );
}
