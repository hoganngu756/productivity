/** Formatted text in the rich text editor's own format: nested nodes of text, headings, lists and so on. */
export interface RichDoc {
  type: 'doc';
  content?: unknown[];
}

const isRichDoc = (v: unknown): v is RichDoc => typeof v === 'object' && v !== null && (v as RichDoc).type === 'doc';

/** Null for anything in storage that isn't a document. */
export const sanitizeDoc = (v: unknown): RichDoc | null => (isRichDoc(v) ? v : null);
