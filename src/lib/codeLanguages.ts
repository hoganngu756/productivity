import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import type { LanguageSupport } from '@codemirror/language';
import { tagHighlighter, tags as t } from '@lezer/highlight';
import type { Language } from './languages';


export const LANGUAGE_SUPPORT: Record<Language, () => LanguageSupport> = {
  python,
  java,
  cpp,
  javascript: () => javascript(),
  typescript: () => javascript({ typescript: true }),
};

/** The classes get their colors in global.css from design tokens, so they follow the light and dark themes. */
export const codeHighlighter = tagHighlighter([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.self], class: 'code-keyword' },
  { tag: [t.string, t.special(t.string), t.regexp, t.character], class: 'code-string' },
  { tag: [t.number, t.bool, t.null, t.atom], class: 'code-number' },
  { tag: [t.comment, t.meta], class: 'code-comment' },
  {
    tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)],
    class: 'code-function',
  },
  { tag: [t.typeName, t.className, t.standard(t.typeName), t.namespace], class: 'code-type' },
]);
