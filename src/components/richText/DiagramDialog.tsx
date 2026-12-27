import { Suspense, lazy, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { newId } from '../../lib/id';
import { ImagesContext } from '../../lib/images';
import type { Drawing } from './diagram';

/** What the canvas can do once it's ready. */
export interface DiagramCanvasHandle {
  isChanged(): boolean;
  /** Null when nothing is drawn. */
  save(): Promise<Drawing | null>;
}
export interface DiagramCanvasProps {
  /** The picture with the drawing to go on with, or null for a new one. */
  from: Blob | null;
  onReady: (canvas: DiagramCanvasHandle) => void;
  onProblem: (text: string) => void;
}

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string;
  }
}
// Otherwise it gets its fonts from another website. vite.config.ts puts them here.
window.EXCALIDRAW_ASSET_PATH = new URL(`${import.meta.env.BASE_URL}excalidraw/`, window.location.href).href;

const NOT_LOADED = 'The drawing tools couldn’t be loaded. Reload the page and try again.';
function Unavailable({ onProblem }: DiagramCanvasProps) {
  useEffect(() => onProblem(NOT_LOADED), []);
  return null;
}
// Loaded on demand: it's by far the biggest part of the app.
const DiagramCanvas = lazy(() => import('./DiagramCanvas').catch(() => ({ default: Unavailable })));

interface Props {
  /** The picture of the diagram being changed. Null for a new one. */
  id: string | null;
  /** With the id of the new picture, or nulls when the drawing is empty. */
  onSave: (id: string | null, drawing: Drawing | null) => void;
  onClose: () => void;
}

/**
 * A window for drawing that covers the page. Not a <dialog>: that would lie on top of the menus that Excalidraw adds
 * to the page. Escape is left to the drawing, which uses it to let go of a tool or shape.
 */
export function DiagramDialog({ id, onSave, onClose }: Props) {
  const images = useContext(ImagesContext);
  const root = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<Blob | null | undefined>(id === null ? null : undefined);
  const [canvas, setCanvas] = useState<DiagramCanvasHandle | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (id === null) return;
    let closed = false;
    void images.get(id).then((blob) => {
      if (closed) return;
      if (blob) setFrom(blob);
      else setProblem('This diagram isn’t in this browser. Importing a backup that has it brings it back.');
    });
    return () => {
      closed = true;
    };
  }, [id, images]);

  // The page behind it can't be reached.
  useLayoutEffect(() => {
    const others = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== root.current && !el.inert,
    );
    for (const el of others) el.inert = true;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    root.current!.focus();
    return () => {
      for (const el of others) el.inert = false;
      document.body.style.overflow = overflow;
    };
  }, []);

  const mayClose = () => !canvas?.isChanged() || window.confirm('Close without saving this drawing?');
  const latest = useRef({ mayClose, canvas, onClose });
  latest.current = { mayClose, canvas, onClose };

  // The browser's Back button closes the window instead of leaving the page and losing the drawing.
  const hasEntry = useRef(false);
  useEffect(() => {
    const addEntry = () => history.pushState(history.state, '');
    if (!hasEntry.current) addEntry();
    hasEntry.current = true;
    const onBack = () => {
      if (!hasEntry.current) return;
      if (!latest.current.mayClose()) return addEntry();
      hasEntry.current = false;
      latest.current.onClose();
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (latest.current.canvas?.isChanged()) e.preventDefault();
    };
    window.addEventListener('popstate', onBack);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('popstate', onBack);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, []);
  const leave = () => {
    if (hasEntry.current) history.back();
    hasEntry.current = false;
  };

  const save = async () => {
    setSaving(true);
    setProblem('');
    try {
      const drawing = await canvas!.save();
      const next = drawing && newId();
      if (drawing && !(await images.put(next!, drawing.blob))) {
        setProblem('The diagram couldn’t be saved; the browser’s storage may be full or blocked.');
        return;
      }
      leave();
      onSave(next, drawing);
    } catch {
      setProblem('The diagram couldn’t be turned into a picture. Try again, or make it smaller.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div ref={root} className="diagram-dialog" role="dialog" aria-modal="true" aria-label="Diagram" tabIndex={-1}>
      <header className="diagram-dialog__bar">
        <h2>Diagram</h2>
        <button
          type="button"
          className="button"
          onClick={() => {
            if (!mayClose()) return;
            leave();
            onClose();
          }}
        >
          Cancel
        </button>
        <button type="button" className="button button--primary" disabled={!canvas || saving} onClick={() => void save()}>
          Save
        </button>
      </header>
      {problem && (
        <p className="diagram-dialog__problem" role="alert">
          {problem}
        </p>
      )}
      <div className="diagram-dialog__canvas">
        {from !== undefined && (
          <Suspense fallback={<p className="diagram-dialog__loading">Loading the drawing tools…</p>}>
            <DiagramCanvas from={from} onReady={setCanvas} onProblem={setProblem} />
          </Suspense>
        )}
      </div>
    </div>,
    document.body,
  );
}
