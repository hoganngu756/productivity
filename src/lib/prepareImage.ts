import { IMAGE_TYPES } from './images';

/** Longest side, in pixels. Enough for a full-width image on a sharp screen. */
const MAX_SIDE = 2560;
/** Smaller files are kept exactly as they are. */
const SMALL_FILE = 1_500_000;
const MAX_FILE = 20_000_000;

export interface PreparedImage {
  blob: Blob;
  width: number;
  height: number;
}

const UNREADABLE = { error: 'can’t be read as an image. Try a PNG or JPEG' };

/** Checks that the browser can show a file, and shrinks big ones so that storage and backups stay small. */
export async function prepareImage(file: File): Promise<PreparedImage | { error: string }> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth, naturalHeight } = image;
    if (!naturalWidth || !naturalHeight) return UNREADABLE;

    const scale = Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const keepable = IMAGE_TYPES.includes(file.type);
    // Redrawing would stop an animation.
    const keep = keepable && (file.type === 'image/gif' || (scale === 1 && file.size <= SMALL_FILE));
    const original = { blob: file.slice(0, file.size, file.type), width: naturalWidth, height: naturalHeight };
    if (keep) return file.size > MAX_FILE ? { error: 'is larger than 20 MB' } : original;

    // Drawings have no pixels of their own, so they are drawn at twice their size to stay sharp.
    const sharpness = keepable ? 1 : Math.max(1, Math.min(2, MAX_SIDE / Math.max(width, height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * sharpness);
    canvas.height = Math.round(height * sharpness);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const redrawn = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    if (!redrawn) return UNREADABLE;
    const best = keepable && redrawn.size >= file.size ? original : { blob: redrawn, width, height };
    return best.blob.size > MAX_FILE ? { error: 'is larger than 20 MB' } : best;
  } catch {
    return UNREADABLE;
  } finally {
    URL.revokeObjectURL(url);
  }
}
