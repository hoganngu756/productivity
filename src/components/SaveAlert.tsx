/** Shown while the newest changes only exist in this page. */
export function SaveAlert({ onExport, onRetry }: { onExport: () => void; onRetry: () => void }) {
  return (
    <div className="page__alert" role="alert">
      <p>
        <strong>Your latest changes aren’t saved.</strong> The browser refused to store them; its storage may be full or
        blocked. Export a backup before you close this page.
      </p>
      <button type="button" className="link-button" onClick={onExport}>
        Export backup now
      </button>
      <button type="button" className="link-button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
