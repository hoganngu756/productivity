import type { PreparedImage } from './prepareImage';

/** In pixels. Sharp on a note, also on a screen with small ones. */
const WIDTH = 480;
/** Of a very long page, only the top. */
const MAX_HEIGHT = 960;

/** A picture of the first page of a PDF. Null when it can't be drawn, such as with a password on it. */
export async function pdfPreview(data: ArrayBuffer): Promise<PreparedImage | null> {
  try {
    // Large, so only read once there is a PDF.
    const [{ GlobalWorkerOptions, getDocument }, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    GlobalWorkerOptions.workerSrc = worker.default;
    // It takes the data away from who gave it. The other files are for scanned pages: see vite.config.ts.
    const loading = getDocument({ data: data.slice(0), wasmUrl: '/pdf/' });
    try {
      const page = await (await loading.promise).getPage(1);
      const viewport = page.getViewport({ scale: WIDTH / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = Math.max(1, Math.min(MAX_HEIGHT, Math.round(viewport.height)));
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
      return blob && { blob, width: canvas.width, height: canvas.height };
    } finally {
      void loading.destroy();
    }
  } catch {
    return null;
  }
}
