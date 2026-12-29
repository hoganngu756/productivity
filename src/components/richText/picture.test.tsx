import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

it('keeps the edge of an image under the mouse, whatever the margins of the text', () => {
  const content = [{ type: 'picture', attrs: { id: 'cat' } }, { type: 'paragraph' }];
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const picture = box.querySelector<HTMLElement>('.picture')!;
  const handle = box.querySelector<HTMLElement>('.picture__handle')!;
  // 600px of text between margins of 200px, with an image as wide as the text.
  box.style.padding = '0px 200px';
  Object.defineProperty(box, 'clientWidth', { value: 1000 });
  Object.defineProperty(picture, 'offsetWidth', { value: 600 });
  handle.setPointerCapture = vi.fn();

  fireEvent.pointerDown(handle, { button: 0, clientX: 800 });
  fireEvent.pointerMove(handle, { clientX: 500 });
  fireEvent.pointerUp(handle, { clientX: 500 });

  const { editor } = box as unknown as { editor: Editor };
  expect(editor.state.doc.firstChild!.attrs.width).toBe(50);
});

describe('an image on another website', () => {
  const SRC = 'https://example.com/cat.png';
  function open(attrs: object, marks: object[] = []) {
    const content = [{ type: 'paragraph', content: [{ type: 'image', attrs: { src: SRC, ...attrs }, marks }] }];
    render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content }} onChange={vi.fn()} />);
    const box = screen.getByRole('textbox', { name: 'Note' });
    const { editor } = box as unknown as { editor: Editor };
    return {
      box,
      editor,
      picture: () => box.querySelector<HTMLElement>('.picture')!,
      image: () => editor.state.doc.firstChild!.firstChild!,
    };
  }

  it('changes size by dragging its edge, also inside a link', () => {
    const { box, picture, image } = open({}, [{ type: 'link', attrs: { href: 'https://example.com' } }]);
    const handle = box.querySelector<HTMLElement>('.picture__handle')!;
    expect(picture().closest('a')).toBeTruthy();
    Object.defineProperty(box.querySelector('p'), 'clientWidth', { value: 600 });
    Object.defineProperty(picture(), 'offsetWidth', { value: 600 });
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { button: 0, clientX: 800 });
    fireEvent.pointerMove(handle, { clientX: 500 });
    fireEvent.pointerUp(handle, { clientX: 500 });
    expect(image().attrs.percent).toBe(50);
    expect(picture().style.width).toBe('50%');
  });

  it('changes size in the toolbar and keeps the size the website gave it', () => {
    const { editor, picture, image } = open({ width: 320, height: 200 });
    act(() => void editor.commands.setNodeSelection(1));
    const size = screen.getByLabelText<HTMLSelectElement>('Image size');
    expect(size.value).toBe('');
    fireEvent.change(size, { target: { value: '75' } });
    expect(picture().style.width).toBe('75%');
    expect(image().attrs).toMatchObject({ percent: 75, width: 320, height: 200 });
    fireEvent.change(size, { target: { value: '' } });
    expect(picture().style.width).toBe('');
    expect(picture().querySelector('img')!.getAttribute('width')).toBe('320');
  });

  it('keeps its size when copied and pasted', () => {
    const { editor, image } = open({ percent: 40 });
    const html = editor.getHTML();
    act(() => void editor.commands.setContent(html));
    expect(image().attrs).toMatchObject({ src: SRC, percent: 40 });
  });
});
