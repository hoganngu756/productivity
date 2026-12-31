import { larger, smaller } from '../logic/board';

interface Props {
  zoom: number;
  onZoom: (zoom: number) => void;
}

const percent = (zoom: number) => `${Math.round(zoom * 100)}%`;

/** Makes the board smaller, to see more of it at once. */
export function ZoomControl({ zoom, onZoom }: Props) {
  const step = (label: string, key: string, to: number | undefined, path: string) => (
    <button
      type="button"
      aria-label={label}
      title={`${label} (${key})`}
      // Not disabled, which would take the focus away at the last step.
      aria-disabled={to === undefined || undefined}
      onClick={() => to !== undefined && onZoom(to)}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );
  return (
    <div className="zoom" role="group" aria-label="Zoom">
      {step('Zoom out', '−', smaller(zoom), 'M3 8h10')}
      <button type="button" aria-label={`Zoom is ${percent(zoom)}. Back to 100%`} title="Back to 100% (0)" onClick={() => onZoom(1)}>
        {percent(zoom)}
      </button>
      {step('Zoom in', '+', larger(zoom), 'M3 8h10M8 3v10')}
      <span className="visually-hidden" aria-live="polite">
        {zoom < 1 && percent(zoom)}
      </span>
    </div>
  );
}
