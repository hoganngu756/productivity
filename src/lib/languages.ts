/** The languages the app can color. */
export const LANGUAGES = ['python', 'java', 'cpp', 'javascript', 'typescript'] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_LABELS: Record<Language, string> = {
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
};

const SHORT_NAMES: Record<string, Language> = {
  py: 'python',
  python3: 'python',
  'c++': 'cpp',
  c: 'cpp',
  js: 'javascript',
  ts: 'typescript',
};

/** The language for a name such as "py" or "C++", if it's one of ours. */
export function languageFrom(name: unknown): Language | undefined {
  if (typeof name !== 'string') return undefined;
  const key = name.toLowerCase();
  return LANGUAGES.find((l) => l === key) ?? (Object.hasOwn(SHORT_NAMES, key) ? SHORT_NAMES[key] : undefined);
}
