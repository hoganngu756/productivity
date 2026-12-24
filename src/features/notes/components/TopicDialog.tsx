import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import { nameTaken, type Topic } from '../logic/note';

interface Props {
  topics: Topic[];
  /** The topic to rename, or undefined to add one. */
  topic?: Topic;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

export function TopicDialog({ topics, topic, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(topic?.name ?? '');
  const [taken, setTaken] = useState(false);
  return (
    <Dialog
      title={topic ? 'Rename topic' : 'Add topic'}
      submitLabel={topic ? 'Save' : 'Add'}
      submitDisabled={!name.trim()}
      onSubmit={() => (nameTaken(topics, name, topic?.id) ? setTaken(true) : onSubmit(name.trim()))}
      onCancel={onCancel}
    >
      <div className="field">
        <label className="field__label" htmlFor="topic-name">
          Name
        </label>
        <input
          id="topic-name"
          aria-invalid={taken}
          aria-describedby={taken ? 'topic-name-error' : undefined}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setTaken(false);
          }}
        />
        {taken && (
          <p id="topic-name-error" className="field__error" role="alert">
            You already have a topic with this name
          </p>
        )}
      </div>
    </Dialog>
  );
}
