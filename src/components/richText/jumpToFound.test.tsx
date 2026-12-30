import type { Editor } from '@tiptap/core';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { requestJump } from '../../lib/jump';
import RichTextEditor from './RichTextEditor';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('gives up on showing what was found when the note is closed right away', async () => {
  const frames: FrameRequestCallback[] = [];
  const { unmount } = render(<RichTextEditor label="Note" page="note:a" text="some words" doc={null} onChange={vi.fn()} />);
  const { editor } = screen.getByRole('textbox', { name: 'Note' }) as unknown as { editor: Editor };
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));
  act(() => requestJump({ place: 'note:a', words: ['words'] }));
  expect(frames.length).toBeGreaterThan(0);
  unmount();
  await waitFor(() => expect(editor.isDestroyed).toBe(true));
  // It looks again on each frame, for a while.
  expect(() => {
    for (let i = 0; i < 100 && frames.length; i++) frames.shift()!(0);
  }).not.toThrow();
  expect(frames).toHaveLength(0);
});
