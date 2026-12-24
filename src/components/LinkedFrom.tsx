import { PAGE_LABELS, pageHref, pageKey } from '../lib/pages';
import { usePages } from '../lib/usePages';

/** The notes and problems that link to a page. Nothing when there are none. */
export function LinkedFrom({ page }: { page: string }) {
  const from = usePages().filter((p) => p.links.includes(page) && pageKey(p) !== page);
  if (from.length === 0) return null;
  return (
    <section className="linked-from" aria-label="Linked from">
      <h2>Linked from</h2>
      <ul>
        {from.map((p) => (
          <li key={pageKey(p)}>
            <a href={pageHref(p)} onClick={() => window.scrollTo(0, 0)}>
              {p.title.trim() || 'Untitled'}
            </a>{' '}
            <span>{PAGE_LABELS[p.kind]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
