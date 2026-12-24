import { returnTo } from '../../../lib/scrollMemory';
import { decodeId, useAddress } from '../../../lib/useAddress';

const BASE = '#/notes';
const topicPath = (id: string | null) => (id === null ? '' : `topic/${encodeURIComponent(id)}`);

export const topicHref = (id: string | null) => (id === null ? BASE : `${BASE}/${topicPath(id)}`);
export const noteHref = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export const TEMPLATES_HREF = `${BASE}/templates`;
export const templateHref = (id: string) => `${TEMPLATES_HREF}/${encodeURIComponent(id)}`;

/** Which note is open, else what was deleted, else the templates or one of them, else which topic's list; a null topic is all notes. */
export function useNotesAddress() {
  const [path, goTo] = useAddress(BASE);
  const [first, second] = path.split('/').map(decodeId);
  const onTopic = first === 'topic' && !!second;
  const onTemplates = first === 'templates';
  const onDeleted = first === 'deleted';
  return {
    onDeleted,
    onTemplates,
    templateId: onTemplates && second ? second : null,
    noteId: !onTopic && !onTemplates && !onDeleted && first ? first : null,
    topicId: onTopic ? second : null,
    goToTopic: (id: string | null) => {
      returnTo(topicHref(id));
      goTo(topicPath(id));
    },
    goToTemplate: (id: string | null) => goTo(id === null ? 'templates' : `templates/${encodeURIComponent(id)}`),
    goToDeleted: () => goTo('deleted'),
    goToNote: (id: string) => goTo(encodeURIComponent(id)),
  };
}
