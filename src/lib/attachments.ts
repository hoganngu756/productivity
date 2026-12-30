import { newId } from './id';
import { IMAGE_TYPES, type ImageStore } from './images';
import { pdfPreview } from './pdfPreview';
import { prepareImage } from './prepareImage';

/** A file that was added to something. The file itself is in the image store, under `id`. */
export interface Attachment {
  id: string;
  name: string;
  type: string;
  /** In bytes. */
  size: number;
  /** What it looks like, also in the image store: the file itself if that is an image. In pixels. */
  picture: { id: string; width: number; height: number } | null;
}

const MAX_FILE = 20_000_000;
export const isImage = ({ type }: Pick<Attachment, 'type'>) => IMAGE_TYPES.includes(type);
export const isPdf = ({ type }: Pick<Attachment, 'type'>) => type === 'application/pdf';

/** Under what ids it is stored. */
export const attachmentIds = (files: readonly Attachment[]) => [
  ...new Set(files.flatMap(({ id, picture }) => (picture ? [id, picture.id] : [id]))),
];

/** Stores a file, with a picture of it if there can be one, or says in a sentence why not. */
export async function prepareAttachment(file: File, store: ImageStore): Promise<Attachment | { error: string }> {
  const name = file.name || 'File';
  const wrong = (why: string) => ({ error: `“${name}” ${why}.` });
  const full = wrong('couldn’t be saved; the browser’s storage may be full or blocked');
  const keepsSmall = isImage(file);
  if (!keepsSmall && file.size > MAX_FILE) return wrong('is larger than 20 MB');

  const id = newId();
  const image = file.type.startsWith('image/') ? await prepareImage(file) : null;
  const shown = image && 'blob' in image ? image : null;
  if (keepsSmall && shown) {
    const { blob, width, height } = shown;
    if (!(await store.put(id, blob))) return full;
    // A large one may have been made into another kind.
    const kind = blob.type === file.type ? null : blob.type.replace('image/', '').replace('jpeg', 'jpg');
    return { id, name: kind ? `${stemOf(name)}.${kind}` : name, type: blob.type, size: blob.size, picture: { id, width, height } };
  }
  if (file.size > MAX_FILE) return wrong('is larger than 20 MB');

  let data: ArrayBuffer;
  try {
    // Read now, so that it doesn't matter what happens to the file after this.
    data = await file.arrayBuffer();
  } catch {
    return wrong('can’t be read');
  }
  const preview = shown ?? (isPdf(file) ? await pdfPreview(data) : null);
  if (!(await store.put(id, new Blob([data], { type: file.type })))) return full;
  const pictureId = newId();
  const picture = preview && (await store.put(pictureId, preview.blob)) ? { id: pictureId, width: preview.width, height: preview.height } : null;
  return { id, name, type: file.type, size: file.size, picture };
}

const EXTENSION = /(?<=.)\.(\w{1,5})$/;
/** "PDF", or nothing when the name doesn't say. */
export const extensionOf = (name: string) => name.match(EXTENSION)?.[1].toUpperCase() ?? '';
export const stemOf = (name: string) => name.replace(EXTENSION, '');

export function sizeLabel(bytes: number): string {
  const kb = bytes > 0 ? Math.max(1, Math.round(bytes / 1000)) : 0;
  if (kb < 1000) return `${kb} KB`;
  const mb = bytes / 1_000_000;
  return `${mb < 10 ? Math.round(mb * 10) / 10 : Math.round(mb)} MB`;
}

const record = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Drops anything in storage that isn't an attachment. */
export const sanitizeAttachments = (raw: unknown): Attachment[] =>
  (Array.isArray(raw) ? raw : []).map(record).flatMap((v) => {
    if (typeof v.id !== 'string') return [];
    const { id, width, height } = record(v.picture);
    return [
      {
        id: v.id,
        name: typeof v.name === 'string' && v.name ? v.name : 'File',
        type: typeof v.type === 'string' ? v.type : '',
        size: amount(v.size),
        picture: typeof id === 'string' && amount(width) && amount(height) ? { id, width: amount(width), height: amount(height) } : null,
      },
    ];
  });
