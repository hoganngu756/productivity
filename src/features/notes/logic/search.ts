import { pageHref, pageKey } from '../../../lib/pages';
import type { SearchEntry } from '../../../lib/search';
import { topicHref } from '../hooks/useNotesAddress';
import { noteTitle, type Note, type Topic } from './note';

/** What the app-wide search can find in the notes section. */
export function noteEntries(notes: readonly Note[], topics: readonly Topic[]): SearchEntry[] {
  const names = new Map(topics.map((t) => [t.id, t.name]));
  return [
    ...notes.map((note): SearchEntry => {
      const page = { kind: 'note', id: note.id } as const;
      return {
        key: pageKey(page),
        title: noteTitle(note),
        kind: 'Note',
        where: names.get(note.topicId),
        href: pageHref(page),
        texts: [{ text: note.body, place: pageKey(page) }],
        updatedAt: note.updatedAt,
      };
    }),
    ...topics.map(
      ({ id, name, updatedAt }): SearchEntry => ({
        key: `topic:${id}`,
        title: name,
        kind: 'Topic',
        href: topicHref(id),
        texts: [],
        updatedAt,
      }),
    ),
  ];
}
