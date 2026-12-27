import { expect, it } from 'vitest';
import { createImageStore, createMemoryRecords, imagesIn, KEEP_UNUSED_MS } from './images';
import type { RichDoc } from './richDoc';

const png = () => new Blob(['x'], { type: 'image/png' });

it('finds the images in a document, however deep', () => {
  const picture = (id: unknown) => ({ type: 'picture', attrs: { id } });
  const doc = { type: 'doc', content: [picture('a'), { type: 'blockquote', content: [picture('b'), picture('a')] }, picture(7), null, { type: 'diagram', attrs: { id: 'd' } }] };
  expect(imagesIn(doc as RichDoc)).toEqual(['a', 'b', 'd']);
  expect(imagesIn(null)).toEqual([]);
});

it('drops an image only after it has gone unused for a while', async () => {
  const images = createImageStore(createMemoryRecords());
  await images.put('used', png());
  await images.put('undone', png());
  await images.put('gone', png());
  await images.sweep(new Set(['used']), 1000);
  // An undo, or a backup, can bring one back in time.
  await images.sweep(new Set(['used', 'undone']), 2000);
  await images.sweep(new Set(['used']), 1000 + KEEP_UNUSED_MS + 1);
  expect(await images.get('used')).toBeTruthy();
  expect(await images.get('undone')).toBeTruthy();
  expect(await images.get('gone')).toBeUndefined();
});

it('says when an image could not be stored', async () => {
  const full = { ...createMemoryRecords(), set: () => Promise.reject(new Error('full')) };
  expect(await createImageStore(full).put('a', png())).toBe(false);
});
