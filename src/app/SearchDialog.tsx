import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useModal } from '../components/useModal';
import { requestJump } from '../lib/jump';
import { recent, search, searchWords, type SearchEntry, type SearchResult } from '../lib/search';

/** `text` with the words that were searched for marked. */
function Marked({ text, words }: { text: string; words: string[] }) {
  if (words.length === 0) return text;
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // With a group in the pattern, every second part is a match.
  return text
    .split(new RegExp(`(${escaped.join('|')})`, 'gi'))
    .map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part));
}

/** Where focus was may be on a view that is now hidden. The page's heading is where a new page starts. */
const focusPage = () =>
  setTimeout(() => {
    if (document.activeElement !== document.body && !document.activeElement?.closest('[hidden]')) return;
    document.querySelector<HTMLElement>('main > :not([hidden]) h1')?.focus({ preventScroll: true });
  });

/** Finds notes, problems, topics and tasks by their title or anything written in them. Focus stays in the text field. */
export function SearchDialog({ entries, onClose }: { entries: SearchEntry[]; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const words = searchWords(query);
  const results = useMemo(() => (query.trim() ? search(entries, query) : recent(entries)), [entries, query]);
  // Another tab can shorten the list.
  const at = Math.min(selected, results.length - 1);

  useEffect(() => {
    list.current?.children[at]?.scrollIntoView?.({ block: 'nearest' });
  }, [at, results]);

  const open = ({ entry, jump }: SearchResult) => {
    onClose();
    const go = () => jump && requestJump(jump);
    // Later, once the search has closed and given the focus back.
    if (window.location.hash === entry.href) return void setTimeout(go);
    window.addEventListener('hashchange', go, { once: true });
    window.addEventListener('hashchange', focusPage, { once: true });
    window.location.hash = entry.href;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing || results.length === 0) return;
    if (e.key === 'ArrowDown') setSelected((at + 1) % results.length);
    else if (e.key === 'ArrowUp') setSelected((at - 1 + results.length) % results.length);
    else if (e.key === 'Enter') open(results[at]);
    else return;
    e.preventDefault();
  };

  return (
    <dialog
      {...useModal(onClose)}
      className="dialog search"
      aria-label="Search everything"
      // The dialog itself is only hit outside its content: on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="search__content">
        <div className="search__bar">
          <input
            type="text"
            role="combobox"
            aria-label="Search everything"
            aria-expanded={results.length > 0}
            aria-controls="search-results"
            aria-activedescendant={results.length > 0 ? `search-result-${at}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Search notes, tasks, problems and code"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
            onKeyDown={onKeyDown}
          />
          <button type="button" className="link-button" onClick={onClose}>
            Close
          </button>
        </div>
        {!query.trim() && results.length > 0 && <p className="search__note">Recently edited</p>}
        <ul ref={list} id="search-results" role="listbox" aria-label="Results" className="search__results">
          {results.map((result, i) => {
            const { entry, snippet } = result;
            return (
            <li
              key={entry.key}
              id={`search-result-${i}`}
              role="option"
              aria-selected={i === at}
              // Keeps the cursor in the text field.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => open(result)}
            >
              <span className="search__title">
                <Marked text={entry.title} words={words} />
              </span>
              <span className="search__kind">{entry.where ? `${entry.kind} in ${entry.where}` : entry.kind}</span>
              {snippet && (
                <span className="search__snippet">
                  <Marked text={snippet} words={words} />
                </span>
              )}
            </li>
            );
          })}
        </ul>
        <p className="search__note" role="status">
          {results.length > 0 ? (
            <span className="visually-hidden">{results.length === 1 ? '1 result' : `${results.length} results`}</span>
          ) : query.trim() ? (
            `Nothing matches “${query.trim()}”.`
          ) : (
            'Your notes and problems will show up here.'
          )}
        </p>
      </div>
    </dialog>
  );
}
