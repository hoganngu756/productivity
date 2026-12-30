import { Excalidraw, FONT_FAMILY, MainMenu, exportToBlob, getSceneVersion, loadFromBlob } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import type { AppState, ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DiagramCanvasProps } from './DiagramDialog';

/** Straight lines and a plain font, to go with the rest of the app. Each can be changed while drawing. */
const STYLE: Partial<AppState> = {
  currentItemRoughness: 0,
  currentItemFontFamily: FONT_FAMILY.Nunito,
  currentItemStrokeWidth: 1,
  objectsSnapModeEnabled: true,
};
const PADDING = 12;
/** Pixels of picture for each one shown, to stay sharp. */
const SHARPNESS = 2;
/** Browsers can't draw pictures of just any size. */
const MAX_SIDE = 6000;

/** A web page inside a drawing, which would run its scripts. The app never makes these, but a tampered file can have them. */
const isWebPage = ({ type }: { type: string }) => type === 'iframe';

/**
 * Makes an empty box wherever a frame is asked for, until it's told to stop. Excalidraw has no setting to turn off
 * frames, and removing one afterwards is too late: browsers may have run its scripts by then.
 */
function withoutFrames() {
  document.createElement = (tag: string, options?: ElementCreationOptions) =>
    Document.prototype.createElement.call(document, tag.toLowerCase() === 'iframe' ? 'div' : tag, options);
  return () => {
    delete (document as Partial<Document>).createElement;
  };
}

/** Excalidraw, with only what a drawing in a note needs. */
export default function DiagramCanvas({ from, onReady, onProblem }: DiagramCanvasProps) {
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null>(from ? null : { appState: STYLE });
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  /** The scene's version as it was opened. */
  const opened = useRef<number | null>(null);

  // For what's pasted or dropped in.
  useLayoutEffect(withoutFrames, []);

  useEffect(() => {
    if (!from) return;
    let closed = false;
    loadFromBlob(from, null, null).then(
      ({ elements, files }) =>
        !closed &&
        setInitial({ elements: elements.filter((el) => !isWebPage(el)), files, appState: STYLE, scrollToContent: true }),
      () => !closed && onProblem('This diagram can’t be opened to change it. Its picture stays in your note.'),
    );
    return () => {
      closed = true;
    };
  }, [from]);

  const ready = (canvas: ExcalidrawImperativeAPI) =>
    onReady({
      isChanged: () => opened.current !== null && getSceneVersion(canvas.getSceneElements()) !== opened.current,
      async save() {
        const elements = canvas.getSceneElements();
        if (elements.length === 0) return null;
        const size = { width: 0, height: 0 };
        const blob = await exportToBlob({
          elements,
          files: canvas.getFiles(),
          appState: { exportEmbedScene: true, exportBackground: false, exportWithDarkMode: false },
          mimeType: 'image/png',
          exportPadding: PADDING,
          getDimensions: (width: number, height: number) => {
            Object.assign(size, { width: Math.round(width), height: Math.round(height) });
            const scale = Math.min(SHARPNESS, MAX_SIDE / Math.max(width, height));
            return { width: width * scale, height: height * scale, scale };
          },
        });
        const labels = elements
          .flatMap((el) => (el.type === 'text' ? [{ x: el.x, y: el.y, text: el.originalText.replace(/\s+/g, ' ').trim() }] : []))
          .filter(({ text }) => text)
          // As you'd read them.
          .sort((a, b) => a.y - b.y || a.x - b.x);
        return { blob, ...size, text: labels.map(({ text }) => text).join(', ') };
      },
    });

  if (!initial) return null;
  return (
    <Excalidraw
      autoFocus
      initialData={initial}
      excalidrawAPI={setApi}
      theme={getComputedStyle(document.documentElement).colorScheme === 'dark' ? 'dark' : 'light'}
      aiEnabled={false}
      validateEmbeddable={false}
      onChange={(elements, { isLoading }) => {
        if (isLoading || opened.current !== null || !api) return;
        opened.current = getSceneVersion(elements);
        ready(api);
      }}
      UIOptions={{
        canvasActions: {
          changeViewBackgroundColor: false,
          export: false,
          loadScene: false,
          saveAsImage: false,
          saveToActiveFile: false,
          toggleTheme: false,
        },
        tools: { image: false },
      }}
    >
      <MainMenu>
        <MainMenu.DefaultItems.ClearCanvas />
        <MainMenu.DefaultItems.Help />
      </MainMenu>
    </Excalidraw>
  );
}
