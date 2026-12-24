import { expect, it } from 'vitest';
import { createNote } from './note';
import { STARTER_TEMPLATES, blankContent, isUnstarted, sanitizeTemplates, sortTemplates, usesTemplate } from './template';

const [structure, pattern] = STARTER_TEMPLATES;

it('offers those for the topic first', () => {
  const names = (topicId: string) => sortTemplates(STARTER_TEMPLATES, topicId).map((t) => t.name);
  expect(names('gone')).toEqual(['Data structure', 'Pattern', 'System design', 'AI workflow']);
  expect(names('system-design')).toEqual(['System design', 'Data structure', 'Pattern', 'AI workflow']);
});

it('knows a note that only holds a template, also after saving', () => {
  const note = { ...createNote('leetcode'), body: pattern.body, doc: structuredClone(pattern.doc) };
  expect(usesTemplate(note, pattern)).toBe(true);
  expect(usesTemplate(note, structure)).toBe(false);
  expect(isUnstarted(note, STARTER_TEMPLATES)).toBe(true);
  expect(isUnstarted({ ...note, body: 'typed' }, STARTER_TEMPLATES)).toBe(false);
  expect(isUnstarted({ ...note, ...blankContent }, [])).toBe(true);
});

it('drops damaged entries', () => {
  expect(sanitizeTemplates([null, { name: 'x' }, { id: 'a', name: ' ', doc: 5 }])).toMatchObject([
    { id: 'a', name: ' ', topicId: null, body: '', doc: null },
  ]);
});
