import { beforeEach, expect, it, vi } from 'vitest';
import { attachmentIds, extensionOf, prepareAttachment, sanitizeAttachments, sizeLabel } from './attachments';
import { createImageStore, createMemoryRecords } from './images';
import { pdfPreview } from './pdfPreview';
import { prepareImage } from './prepareImage';

// Both take a real browser.
vi.mock('./prepareImage', () => ({ prepareImage: vi.fn() }));
vi.mock('./pdfPreview', () => ({ pdfPreview: vi.fn() }));

const picture = (type = 'image/webp') => ({ blob: new Blob(['small'], { type }), width: 300, height: 400 });
beforeEach(() => {
  vi.mocked(prepareImage).mockReset().mockResolvedValue({ error: 'can’t be read as an image. Try a PNG or JPEG' });
  vi.mocked(pdfPreview).mockReset().mockResolvedValue(null);
});
const store = () => createImageStore(createMemoryRecords());
const attach = async (file: File, images = store()) => {
  const added = await prepareAttachment(file, images);
  if ('error' in added) throw new Error(added.error);
  return { added, images, stored: await images.get(added.id) };
};

it('keeps a file as it is, with its name, type and size', async () => {
  const { added, stored } = await attach(new File(['hello'], 'cover.docx', { type: 'application/msword' }));
  expect(added).toMatchObject({ name: 'cover.docx', type: 'application/msword', size: 5, picture: null });
  expect(await stored?.text()).toBe('hello');
  expect(attachmentIds([added])).toEqual([added.id]);
});

it('keeps a picture of the first page of a PDF beside it', async () => {
  vi.mocked(pdfPreview).mockResolvedValue(picture());
  const { added, images, stored } = await attach(new File(['%PDF'], 'resume.pdf', { type: 'application/pdf' }));
  expect(await stored?.text()).toBe('%PDF');
  expect(added.picture).toMatchObject({ width: 300, height: 400 });
  expect(added.picture!.id).not.toBe(added.id);
  expect(await (await images.get(added.picture!.id))?.text()).toBe('small');
  expect(attachmentIds([added])).toEqual([added.id, added.picture!.id]);
});

it('takes a PDF whose first page can’t be drawn, such as one with a password', async () => {
  expect((await attach(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }))).added.picture).toBeNull();
});

it('shows an image as itself, named after the kind it was made into', async () => {
  vi.mocked(prepareImage).mockResolvedValue(picture());
  const { added, stored } = await attach(new File(['a big one'], 'shot.png', { type: 'image/png' }));
  expect(added).toMatchObject({ name: 'shot.webp', type: 'image/webp', size: 5 });
  expect(added.picture!.id).toBe(added.id);
  expect(await stored?.text()).toBe('small');
});

it('keeps the file of an image that can’t be shown', async () => {
  const { added } = await attach(new File(['x'], 'photo.heic', { type: 'image/heic' }));
  expect(added).toMatchObject({ name: 'photo.heic', picture: null });
});

it('says why a file can’t be added', async () => {
  const big = new File(['x'], 'big.zip');
  Object.defineProperty(big, 'size', { value: 20_000_001 });
  expect(await prepareAttachment(big, store())).toEqual({ error: '“big.zip” is larger than 20 MB.' });
  // As a folder does.
  const folder = new File([], 'folder');
  folder.arrayBuffer = () => Promise.reject(new Error());
  expect(await prepareAttachment(folder, store())).toEqual({ error: '“folder” can’t be read.' });
  const full = { ...store(), put: async () => false };
  expect(await prepareAttachment(new File(['x'], 'a.txt'), full)).toEqual({
    error: '“a.txt” couldn’t be saved; the browser’s storage may be full or blocked.',
  });
});

it('drops what isn’t an attachment from storage', () => {
  const good = { id: 'a', name: 'a.pdf', type: 'application/pdf', size: 3, picture: { id: 'b', width: 3, height: 4 } };
  expect(sanitizeAttachments([good, null, 'x', { name: 'no id' }, { id: 'c', picture: { id: 'd' } }])).toEqual([
    good,
    { id: 'c', name: 'File', type: '', size: 0, picture: null },
  ]);
  expect(sanitizeAttachments(undefined)).toEqual([]);
});

it('labels sizes and kinds', () => {
  expect([0, 400, 80_400, 999_600, 1_240_000, 12_300_000].map(sizeLabel)).toEqual(['0 KB', '1 KB', '80 KB', '1 MB', '1.2 MB', '12 MB']);
  expect(['a.PDF', 'a.b.docx', 'none', '.env', 'a.verylong'].map(extensionOf)).toEqual(['PDF', 'DOCX', '', '', '']);
});
