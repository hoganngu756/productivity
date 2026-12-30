import { STARTER_TOPICS, type Topic } from './note';
import { STARTER_TEMPLATES, starter, table, type Template } from './template';

export const SUBJECTS = [
  { id: 'computer-science', name: 'Computer science' },
  { id: 'math', name: 'Math' },
  { id: 'science', name: 'Science' },
  { id: 'languages', name: 'Languages' },
  { id: 'humanities', name: 'Humanities' },
  { id: 'other', name: 'Something else' },
] as const;
export type Subject = (typeof SUBJECTS)[number]['id'];

type Name = [id: string, name: string];
// The ids are fixed, as for the starting topics, and one that two subjects share is the same topic.
const TOPICS: Record<Subject, Name[]> = {
  'computer-science': STARTER_TOPICS.map((t): Name => [t.id, t.name]),
  math: [['calculus', 'Calculus'], ['linear-algebra', 'Linear algebra'], ['statistics', 'Statistics']],
  science: [['biology', 'Biology'], ['chemistry', 'Chemistry'], ['physics', 'Physics']],
  languages: [['vocabulary', 'Vocabulary'], ['grammar', 'Grammar'], ['conversation', 'Conversation']],
  humanities: [['readings', 'Readings'], ['essays', 'Essays'], ['people-and-events', 'People and events']],
  other: [['lectures', 'Lectures'], ['readings', 'Readings'], ['assignments', 'Assignments']],
};

const concept = starter('concept', 'Concept', null, 8, [['What it is'], ['How it works'], ['Example'], ['Questions I still have']]);
const lecture = starter('lecture-notes', 'Lecture notes', null, 20, [['Main ideas'], ['Notes'], ['Questions'], ['Summary']]);
const TEMPLATES: Record<Subject, Template[]> = {
  'computer-science': STARTER_TEMPLATES,
  math: [
    starter('theorem', 'Theorem', null, 4, [['Statement'], ['When it applies'], ['Proof idea'], ['Example']]),
    starter('worked-problem', 'Worked problem', null, 5, [['Problem'], ['What I know'], ['Solution'], ['Check'], ['What to remember']]),
  ],
  science: [
    concept,
    starter('lab-report', 'Lab report', null, 9, [
      ['Question'],
      ['Hypothesis'],
      ['Method'],
      ['Results', table([['Trial', 'Measured', 'Notes'], ['1', '', ''], ['2', '', ''], ['3', '', '']])],
      ['Conclusion'],
      ['Sources of error'],
    ]),
  ],
  languages: [
    starter('word-list', 'Word list', 'vocabulary', 10, [
      ['Words', table([['Word', 'Meaning', 'Example'], ['', '', ''], ['', '', ''], ['', '', '']])],
      ['Easily confused'],
    ]),
    starter('grammar-rule', 'Grammar rule', 'grammar', 11, [['The rule'], ['When to use it'], ['Examples'], ['Exceptions']]),
  ],
  humanities: [
    starter('reading-notes', 'Reading notes', 'readings', 12, [['Source'], ['Main argument'], ['Evidence'], ['Quotes'], ['My response']]),
    starter('essay-plan', 'Essay plan', 'essays', 13, [['Question'], ['Thesis'], ['Arguments'], ['Counterarguments'], ['Conclusion'], ['Sources']]),
  ],
  other: [concept],
};

/** In the order they are listed. None at all counts as something else. */
const picked = (subjects: readonly Subject[]) => {
  const known = SUBJECTS.map((s) => s.id).filter((id) => subjects.includes(id));
  return known.length > 0 ? known : (['other'] as const);
};
const unique = <T extends { id: string }>(items: T[]) => [...new Map(items.map((item) => [item.id, item])).values()];

export const starterTopics = (subjects: readonly Subject[]): Topic[] =>
  unique(picked(subjects).flatMap((s) => TOPICS[s].map(([id, name]) => ({ id, name })))).map((topic, position) => ({
    ...topic,
    position,
    deletedAt: null,
    createdAt: 0,
    updatedAt: 0,
  }));

export const starterTemplates = (subjects: readonly Subject[]): Template[] =>
  unique([...picked(subjects).flatMap((s) => TEMPLATES[s]), lecture]);

/** Those that all starting topics are there for. */
export const subjectsIn = (topics: readonly Topic[]): Subject[] =>
  SUBJECTS.map((s) => s.id).filter((s) => TOPICS[s].every(([id]) => topics.some((t) => t.id === id)));
