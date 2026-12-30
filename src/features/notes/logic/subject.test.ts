import { expect, it } from 'vitest';
import { sanitizeDoc } from '../../../lib/richDoc';
import { STARTER_TOPICS } from './note';
import { SUBJECTS, sanitizeSubjects, starterTemplates, starterTopics, subjectsIn } from './subject';
import { STARTER_TEMPLATES } from './template';

const names = (items: { name: string }[]) => items.map((i) => i.name);

it('starts computer science as before, with lecture notes added', () => {
  expect(starterTopics(['computer-science'])).toEqual(STARTER_TOPICS);
  expect(names(starterTemplates(['computer-science']))).toEqual([...names(STARTER_TEMPLATES), 'Lecture notes']);
});

it('offers broad fields', () => {
  expect(names([...SUBJECTS])).toEqual([
    'Computer science',
    'Engineering',
    'Medicine and health',
    'Science and math',
    'Business and finance',
    'Law',
    'Humanities and languages',
    'Arts and design',
    'Education',
    'Something else',
  ]);
  for (const { id } of SUBJECTS) expect(starterTopics([id]).length).toBeGreaterThan(2);
});

it('puts someone who picked one of the earlier subjects in the field it is now part of', () => {
  expect(sanitizeSubjects(['languages', 'math', 'science', 'nonsense'])).toEqual(['science', 'humanities']);
  expect(sanitizeSubjects('math')).toEqual([]);
});

it('puts several subjects after each other, without doubles', () => {
  const topics = starterTopics(['humanities', 'other']);
  expect(names(topics)).toEqual(['Readings', 'Essays', 'People and events', 'Languages', 'Lectures', 'Assignments']);
  expect(topics.map((t) => t.position)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(names(starterTemplates(['science', 'other'])).filter((n) => n === 'Concept' || n === 'Lecture notes')).toHaveLength(2);
});

it('counts nothing picked as something else', () => {
  expect(starterTopics([])).toEqual(starterTopics(['other']));
  expect(starterTemplates([])).toEqual(starterTemplates(['other']));
});

it('has templates that the editor keeps as they are, for topics that come with them', () => {
  for (const { id } of SUBJECTS) {
    const topics = starterTopics([id]).map((t) => t.id);
    for (const t of starterTemplates([id])) {
      expect(sanitizeDoc(t.doc)).toEqual(t.doc);
      if (t.topicId) expect(topics).toContain(t.topicId);
    }
  }
});

it('recognizes the subjects of topics from a backup', () => {
  expect(subjectsIn(starterTopics(['engineering', 'law']))).toEqual(['engineering', 'law']);
  // From before there were fields.
  const old = (...ids: string[]) => ids.map((id, position) => ({ ...STARTER_TOPICS[0], id, position }));
  expect(subjectsIn(old('calculus', 'linear-algebra', 'statistics'))).toEqual(['science']);
  expect(subjectsIn(old('biology', 'chemistry', 'physics'))).toEqual(['science']);
  expect(subjectsIn(old('vocabulary', 'grammar', 'conversation'))).toEqual(['humanities']);
  expect(subjectsIn(old('readings', 'essays', 'people-and-events'))).toEqual(['humanities']);
  expect(subjectsIn(old('biology', 'chemistry'))).toEqual([]);
  expect(subjectsIn([])).toEqual([]);
});
