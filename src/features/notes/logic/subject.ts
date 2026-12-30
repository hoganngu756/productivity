import { STARTER_TOPICS, type Topic } from './note';
import { STARTER_TEMPLATES, starter, table, type Template } from './template';

/** The fields someone can say they are in. Called subjects in the code and in what is stored, from when they were. */
export const SUBJECTS = [
  { id: 'computer-science', name: 'Computer science' },
  { id: 'engineering', name: 'Engineering' },
  { id: 'medicine', name: 'Medicine and health' },
  { id: 'science', name: 'Science and math' },
  { id: 'business', name: 'Business and finance' },
  { id: 'law', name: 'Law' },
  { id: 'humanities', name: 'Humanities and languages' },
  { id: 'arts', name: 'Arts and design' },
  { id: 'education', name: 'Education' },
  { id: 'other', name: 'Something else' },
] as const;
export type Subject = (typeof SUBJECTS)[number]['id'];

type Name = [id: string, name: string];
// The ids are fixed, as for the starting topics, and one that two subjects share is the same topic.
const TOPICS: Record<Subject, Name[]> = {
  'computer-science': STARTER_TOPICS.map((t): Name => [t.id, t.name]),
  engineering: [['mechanics', 'Mechanics'], ['materials', 'Materials'], ['circuits', 'Circuits'], ['projects', 'Projects']],
  medicine: [['anatomy', 'Anatomy'], ['physiology', 'Physiology'], ['pharmacology', 'Pharmacology'], ['clinical-skills', 'Clinical skills']],
  science: [['biology', 'Biology'], ['chemistry', 'Chemistry'], ['physics', 'Physics'], ['math', 'Math']],
  business: [['accounting', 'Accounting'], ['finance', 'Finance'], ['marketing', 'Marketing'], ['management', 'Management']],
  law: [['cases', 'Cases'], ['legislation', 'Legislation'], ['legal-writing', 'Legal writing']],
  humanities: [['readings', 'Readings'], ['essays', 'Essays'], ['people-and-events', 'People and events'], ['languages', 'Languages']],
  arts: [['ideas', 'Ideas'], ['techniques', 'Techniques'], ['projects', 'Projects']],
  education: [['lesson-plans', 'Lesson plans'], ['teaching-methods', 'Teaching methods'], ['readings', 'Readings']],
  other: [['lectures', 'Lectures'], ['readings', 'Readings'], ['assignments', 'Assignments']],
};

/** What could be picked before, by the topics it started with, and what that is part of now. */
const EARLIER: { id: string; now: Subject; topics: string[] }[] = [
  { id: 'math', now: 'science', topics: ['calculus', 'linear-algebra', 'statistics'] },
  { id: 'science', now: 'science', topics: ['biology', 'chemistry', 'physics'] },
  { id: 'languages', now: 'humanities', topics: ['vocabulary', 'grammar', 'conversation'] },
  { id: 'humanities', now: 'humanities', topics: ['readings', 'essays', 'people-and-events'] },
];

const concept = starter('concept', 'Concept', null, 8, [['What it is'], ['How it works'], ['Example'], ['Questions I still have']]);
const lecture = starter('lecture-notes', 'Lecture notes', null, 20, [['Main ideas'], ['Notes'], ['Questions'], ['Summary']]);
const workedProblem = starter('worked-problem', 'Worked problem', null, 5, [['Problem'], ['What I know'], ['Solution'], ['Check'], ['What to remember']]);
const labReport = starter('lab-report', 'Lab report', null, 9, [
  ['Question'],
  ['Hypothesis'],
  ['Method'],
  ['Results', table([['Trial', 'Measured', 'Notes'], ['1', '', ''], ['2', '', ''], ['3', '', '']])],
  ['Conclusion'],
  ['Sources of error'],
]);
const readingNotes = starter('reading-notes', 'Reading notes', 'readings', 12, [['Source'], ['Main argument'], ['Evidence'], ['Quotes'], ['My response']]);
const TEMPLATES: Record<Subject, Template[]> = {
  'computer-science': STARTER_TEMPLATES,
  engineering: [
    workedProblem,
    labReport,
    starter('design-decision', 'Design decision', 'projects', 14, [
      ['Problem'],
      ['Requirements'],
      ['Options', table([['Option', 'Pros', 'Cons'], ['', '', ''], ['', '', ''], ['', '', '']])],
      ['Decision'],
      ['How to test it'],
    ]),
  ],
  medicine: [
    concept,
    starter('condition', 'Condition', null, 15, [['What it is'], ['Causes'], ['Signs and symptoms'], ['Diagnosis'], ['Treatment']]),
    starter('medication', 'Medication', 'pharmacology', 16, [['What it is for'], ['How it works'], ['Side effects'], ['Interactions'], ['When not to use it']]),
  ],
  science: [
    starter('theorem', 'Theorem', 'math', 4, [['Statement'], ['When it applies'], ['Proof idea'], ['Example']]),
    workedProblem,
    concept,
    labReport,
  ],
  business: [
    concept,
    starter('case-study', 'Case study', null, 17, [['Situation'], ['Problem'], ['Options'], ['Recommendation'], ['Risks']]),
    starter('meeting-notes', 'Meeting notes', null, 18, [
      ['What it was about'],
      ['Decisions'],
      ['Next steps', table([['What', 'Who', 'By when'], ['', '', ''], ['', '', '']])],
    ]),
  ],
  law: [
    starter('case-brief', 'Case brief', 'cases', 6, [['Facts'], ['Issue'], ['Rule'], ['Reasoning'], ['Decision'], ['Why it matters']]),
    starter('legal-problem', 'Legal problem', 'legal-writing', 7, [['Issue'], ['Rule'], ['Application'], ['Conclusion']]),
  ],
  humanities: [
    starter('word-list', 'Word list', 'languages', 10, [
      ['Words', table([['Word', 'Meaning', 'Example'], ['', '', ''], ['', '', ''], ['', '', '']])],
      ['Easily confused'],
    ]),
    starter('grammar-rule', 'Grammar rule', 'languages', 11, [['The rule'], ['When to use it'], ['Examples'], ['Exceptions']]),
    readingNotes,
    starter('essay-plan', 'Essay plan', 'essays', 13, [['Question'], ['Thesis'], ['Arguments'], ['Counterarguments'], ['Conclusion'], ['Sources']]),
  ],
  arts: [
    starter('project-brief', 'Project brief', 'projects', 19, [['Goal'], ['Who it is for'], ['Limits'], ['Ideas'], ['Next steps']]),
    starter('critique', 'Critique', null, 19, [['The work'], ['What works'], ['What doesn’t'], ['What to try next']]),
  ],
  education: [
    starter('lesson-plan', 'Lesson plan', 'lesson-plans', 19, [
      ['Goal'],
      ['Materials'],
      ['Activities', table([['Time', 'Activity', 'Notes'], ['', '', ''], ['', '', ''], ['', '', '']])],
      ['How I check understanding'],
      ['What to change next time'],
    ]),
    readingNotes,
  ],
  other: [concept],
};

/** Only known ones, in the order they are listed. */
export const sanitizeSubjects = (raw: unknown): Subject[] => {
  const ids: unknown[] = Array.isArray(raw) ? raw.map((id) => EARLIER.find((e) => e.id === id)?.now ?? id) : [];
  return SUBJECTS.map((s) => s.id).filter((id) => ids.includes(id));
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

/** Those that all starting topics are there for, now or earlier. */
export const subjectsIn = (topics: readonly Topic[]): Subject[] => {
  const has = (ids: string[]) => ids.every((id) => topics.some((t) => t.id === id));
  return SUBJECTS.map((s) => s.id).filter(
    (s) => has(TOPICS[s].map(([id]) => id)) || EARLIER.some((e) => e.now === s && has(e.topics)),
  );
};
