import type { KeyboardEvent, ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  /** Starts the ids that tie tabs to panels; see `tabPanelProps`. */
  idPrefix: string;
  tabs: readonly { id: T; label: string; count?: number }[];
  selected: T;
  onSelect: (id: T) => void;
}

/** A row of underlined tabs. Arrow keys, Home and End move between them. */
export function Tabs<T extends string>({ label, idPrefix, tabs, selected, onSelect }: Props<T>): ReactNode {
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const at = tabs.findIndex((t) => t.id === selected);
    const target = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    onSelect(tabs[target].id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[target].focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map(({ id, label: name, count }) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${id}`}
          aria-selected={selected === id}
          aria-controls={`${idPrefix}-panel-${id}`}
          tabIndex={selected === id ? 0 : -1}
          className="tabs__tab"
          onClick={() => onSelect(id)}
        >
          {name}
          {count !== undefined && (
            <>
              {' '}
              <span className="tabs__count">{count}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

export const tabPanelProps = <T extends string>(idPrefix: string, id: T, selected: T) => ({
  id: `${idPrefix}-panel-${id}`,
  role: 'tabpanel',
  'aria-labelledby': `${idPrefix}-tab-${id}`,
  hidden: id !== selected,
});
