import { daysLeft, type Deletable } from '../lib/trash';
import { useNow } from '../lib/useNow';

export interface DeletedRow {
  item: Deletable;
  name: string;
  /** What it is, e.g. "Note in Trees". */
  detail: string;
  /** A line of it, to recognize it by. */
  text: string;
  restore: () => void;
}

interface Props {
  rows: DeletedRow[];
  /** What can turn up here, e.g. "Notes and topics". */
  what: string;
  /** Asked for and confirmed. */
  onEmpty: () => void;
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} left`;

/** What can still be restored, the last deleted first. */
export function DeletedList({ rows, what, onEmpty }: Props) {
  const now = useNow();
  return (
    <>
      <header className="page-head">
        <h1 tabIndex={-1}>Recently deleted</h1>
        {rows.length > 0 && (
          <button
            type="button"
            className="button"
            onClick={() => {
              if (window.confirm('Delete everything here for good? This can’t be undone.')) onEmpty();
            }}
          >
            Delete all for good
          </button>
        )}
      </header>
      {rows.length === 0 ? (
        <div className="page__empty">
          <h2>Nothing deleted</h2>
          <p>{what} you delete can be restored from here for 30 days.</p>
        </div>
      ) : (
        <ul className="note-list deleted" aria-label="Recently deleted">
          {[...rows]
            .sort((a, b) => b.item.deletedAt! - a.item.deletedAt!)
            .map(({ item, name, detail, text, restore }) => (
              <li key={item.id}>
                <div>
                  <span className="note-list__name">{name}</span>
                  {text && <p className="deleted__text">{text}</p>}
                  <p className="deleted__detail">
                    {detail}, {days(daysLeft(item, now))}
                  </p>
                </div>
                <button type="button" className="button" aria-label={`Restore ${name}`} onClick={restore}>
                  Restore
                </button>
              </li>
            ))}
        </ul>
      )}
    </>
  );
}
