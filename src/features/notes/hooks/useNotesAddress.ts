import { decodeId, useAddress } from '../../../lib/useAddress';

const BASE = '#/notes';
const topicPath = (id: string | null) => (id === null ? '' : `topic/${encodeURIComponent(id)}`);

export const topicHref = (id: string | null) => (id === null ? BASE : `${BASE}/${topicPath(id)}`);
export const noteHref = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** Which note is open, else which topic's list; a null topic is all notes. */
export function useNotesAddress() {
  const [path, goTo] = useAddress(BASE);
  const [first, second] = path.split('/').map(decodeId);
  const onTopic = first === 'topic' && !!second;
  return {
    noteId: !onTopic && first ? first : null,
    topicId: onTopic ? second : null,
    goToTopic: (id: string | null) => goTo(topicPath(id)),
    goToNote: (id: string) => goTo(encodeURIComponent(id)),
  };
}
