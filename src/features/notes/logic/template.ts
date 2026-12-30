import { newId } from '../../../lib/id';
import { sanitizeDoc, type RichDoc } from '../../../lib/richDoc';
import type { Note } from './note';

/** What a new note can start with. Notes copy it, so later changes to it leave them alone. */
export interface Template {
  id: string;
  name: string;
  /** The topic it is offered first in. Null, or a topic that is gone, for no topic in particular. */
  topicId: string | null;
  /** Same as in a note. */
  body: string;
  doc: RichDoc | null;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

type Content = Pick<Note, 'body' | 'doc'>;
export const blankContent: Content = { body: '', doc: null };

const paragraph = (text = '') => ({ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) });
const code = { type: 'codeBlock', attrs: { language: 'python' } };
export const table = (rows: string[][]) => ({
  type: 'table',
  content: rows.map((cells, i) => ({
    type: 'tableRow',
    content: cells.map((text) => ({ type: i === 0 ? 'tableHeader' : 'tableCell', content: [paragraph(text)] })),
  })),
});

/** `parts` are headings, each with what goes under it: an empty line unless given. */
export function starter(id: string, name: string, topicId: string | null, order: number, parts: [heading: string, under?: object][]): Template {
  const content = parts.flatMap(([text, under]) => [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] },
    under ?? paragraph(),
  ]);
  return {
    id,
    name,
    topicId,
    body: parts.map(([heading]) => heading).join('\n'),
    doc: { type: 'doc', content },
    createdAt: order,
    updatedAt: 0,
  };
}

/** Used while nothing is stored. The ids are fixed, as for the starting topics. */
export const STARTER_TEMPLATES: Template[] = [
  starter('data-structure', 'Data structure', 'data-structures', 0, [
    ['What it is'],
    ['When to use it'],
    ['Operations', table([['Operation', 'Average', 'Worst'], ['Look up', '', ''], ['Insert', '', ''], ['Delete', '', '']])],
    ['Python', code],
    ['Pitfalls'],
  ]),
  starter('pattern', 'Pattern', 'leetcode', 1, [['The idea'], ['Template code', code], ['Common mistakes'], ['Problems']]),
  starter('system-design', 'System design', 'system-design', 2, [
    ['Requirements'],
    ['Scale', table([['Measure', 'Estimate'], ['Users', ''], ['Requests per second', ''], ['Storage', '']])],
    ['API'],
    ['Data model'],
    ['Diagram'],
    ['Trade-offs'],
  ]),
  starter('ai-workflow', 'AI workflow', 'ai-assisted-coding', 3, [
    ['Goal'],
    ['Prompt that worked', { type: 'codeBlock' }],
    ['What went wrong'],
    ['How I checked the result'],
    ['Next time'],
  ]),
];

export const createTemplate = (fields: Partial<Pick<Template, 'name' | 'topicId' | 'body' | 'doc'>> = {}, now = Date.now()): Template => ({
  id: newId(),
  name: '',
  topicId: null,
  ...blankContent,
  ...fields,
  createdAt: now,
  updatedAt: now,
});

export const templateName = (template: Template) => template.name.trim() || 'Untitled';

/** Oldest first, after those for the topic. */
export const sortTemplates = (templates: readonly Template[], topicId: string | null = null) => {
  const elsewhere = (t: Template) => Number(topicId === null || t.topicId !== topicId);
  return [...templates].sort((a, b) => elsewhere(a) - elsewhere(b) || a.createdAt - b.createdAt || a.id.localeCompare(b.id));
};

/** Nothing typed and nothing inserted, such as a table or a line. */
export const isBlank = ({ body, doc }: Content) =>
  !body.trim() &&
  (doc?.content ?? []).every((node) => {
    const { type, content } = node as { type?: unknown; content?: unknown[] };
    return type === 'paragraph' && !content?.length;
  });

/** Whether the text is still exactly the template's. */
export const usesTemplate = (note: Content, template: Content) =>
  note.body === template.body && JSON.stringify(note.doc) === JSON.stringify(template.doc);

/** Nothing written yet, though a template may be filled in. */
export const isUnstarted = (note: Content, templates: readonly Template[]) =>
  isBlank(note) || templates.some((t) => usesTemplate(note, t));

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** Anything in storage without an id is dropped. */
export const sanitizeTemplates = (raw: unknown): Template[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string')
    .map((v) => ({
      id: v.id,
      name: text(v.name),
      topicId: typeof v.topicId === 'string' ? v.topicId : null,
      body: text(v.body),
      doc: sanitizeDoc(v.doc),
      createdAt: time(v.createdAt),
      updatedAt: time(v.updatedAt ?? v.createdAt),
    }));
