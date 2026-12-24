import { useId, useState } from 'react';
import { useModal } from '../components/useModal';
import { formatEdited } from '../lib/edited';
import { useNow } from '../lib/useNow';
import type { AutoBackup, AutoBackupState } from './autoBackup';

interface Props {
  auto: AutoBackup;
  state: AutoBackupState;
  onClose: () => void;
}

/** Where automatic backups are turned on and off. */
export function AutoBackupDialog({ auto, state, onClose }: Props) {
  const titleId = useId();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const now = useNow();
  const during = async (task: Promise<unknown>) => {
    setBusy(true);
    const result = await task;
    setBusy(false);
    setProblem(typeof result === 'string' ? result : '');
  };
  const button = (label: string, onClick: () => void, primary = false) => (
    <button type="button" className={`button${primary ? ' button--primary' : ''}`} disabled={busy} onClick={onClick}>
      {label}
    </button>
  );
  const choose = () => void during(auto.choose());

  return (
    <dialog {...useModal(onClose)} className="dialog auto-backup" aria-labelledby={titleId}>
      <h2 id={titleId} className="dialog__title">
        Automatic backups
      </h2>
      {state.status === 'unsupported' && (
        <p>
          This browser can’t save to a folder on its own. Chrome and Edge on a computer can. Here, the app reminds you to
          export a backup when the last one is over a week old.
        </p>
      )}
      {state.status === 'off' && (
        <>
          <p>
            Pick a folder, and the app saves a backup there while it’s open: within a few minutes of a change, and when
            you leave the tab. It keeps one file a day, for the last 7 days with changes.
          </p>
          <p>A new folder inside Documents works well. One that syncs to the cloud also protects you if this computer breaks.</p>
        </>
      )}
      {'folder' in state && (
        <>
          <p>
            Saving to “{state.folder}”.{' '}
            {state.savedAt ? `Last saved ${formatEdited(state.savedAt, Math.max(now, state.savedAt))}.` : 'Nothing saved yet.'}
          </p>
          {state.status === 'paused' && <p>Paused: the browser wants your permission to use the folder again.</p>}
          {state.status === 'failed' && (
            <p>The last try didn’t work. The folder may have been moved or deleted, or the disk may be full.</p>
          )}
        </>
      )}
      <p role="alert">{problem}</p>
      <div className="dialog__buttons">
        {'folder' in state && (
          <>
            {button('Turn off', () => void during(auto.turnOff()))}
            {button('Change folder', choose)}
            {state.status === 'paused'
              ? button('Resume', () => void during(auto.resume()), true)
              : button('Save now', () => void during(auto.save()))}
          </>
        )}
        <button type="button" className="button" onClick={onClose}>
          Close
        </button>
        {state.status === 'off' && button('Choose folder', choose, true)}
      </div>
    </dialog>
  );
}
