import { lazy, Suspense } from 'react';
import type { RichTextProps } from './RichTextEditor';

/** Read-only, so that a failed download can't cost the text its formatting. */
const Unavailable = ({ text }: RichTextProps) => (
  <>
    <p className="page__notice" role="alert">
      The editor couldn’t be loaded, so this text is read-only. Reload the page to try again.
    </p>
    <div className="rich-text rich-editor__plain">{text}</div>
  </>
);

// Loaded on demand: the editor is bigger than the rest of the app put together.
const RichTextEditor = lazy(() => import('./RichTextEditor').catch(() => ({ default: Unavailable })));

/** The app's standard field for writing notes. Render with a key per item, so each has its own undo history. */
export const RichTextField = (props: RichTextProps) => (
  <Suspense fallback={<p className="rich-editor__loading">Loading the editor…</p>}>
    <RichTextEditor {...props} />
  </Suspense>
);
