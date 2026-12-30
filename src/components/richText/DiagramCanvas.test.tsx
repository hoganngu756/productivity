import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import DiagramCanvas from './DiagramCanvas';

// Drawing takes a real browser. This stands in for Excalidraw, which shows web pages inside a drawing in frames.
type Shape = { id: string; type: string };
const canvas = vi.hoisted(() => ({ file: [] as Shape[], add: (_: Shape) => {} }));
vi.mock('@excalidraw/excalidraw/index.css', () => ({}));
vi.mock('@excalidraw/excalidraw', async () => {
  const { useState } = await import('react');
  const Excalidraw = ({ initialData }: { initialData: { elements?: Shape[] } }) => {
    const [shapes, setShapes] = useState(initialData.elements ?? []);
    canvas.add = (shape) => setShapes((all) => [...all, shape]);
    return shapes.map(({ id, type }) => <div key={id}>{type === 'iframe' ? <iframe title={id} /> : null}
        {id}</div>);
  };
  return {
    Excalidraw,
    MainMenu: Object.assign(() => null, { DefaultItems: { ClearCanvas: () => null, Help: () => null } }),
    FONT_FAMILY: { Nunito: 1 },
    loadFromBlob: async () => ({ elements: canvas.file, files: {} }),
  };
});

afterEach(cleanup);

const box = { id: 'box', type: 'rectangle' };
const page = { id: 'page', type: 'iframe' };
const open = async (from: Blob | null) => {
  let view!: ReturnType<typeof render>;
  await act(async () => void (view = render(<DiagramCanvas from={from} onReady={vi.fn()} onProblem={vi.fn()} />)));
  return view;
};

test('leaves out web pages inside a drawing when it is opened', async () => {
  canvas.file = [box, page];
  const { container } = await open(new Blob());
  expect(container.textContent).toBe('box');
});

test('never makes a frame for a web page that is pasted or dropped into a drawing', async () => {
  const { container, unmount } = await open(null);
  const create = vi.spyOn(Document.prototype, 'createElement');
  await act(async () => canvas.add(page));
  expect(container.textContent).toBe('page');
  // Removing it afterwards is too late: its scripts may have run by then.
  expect(create.mock.results.filter(({ value }) => value instanceof HTMLIFrameElement)).toEqual([]);
  create.mockRestore();

  unmount();
  expect(document.createElement('iframe')).toBeInstanceOf(HTMLIFrameElement);
});
