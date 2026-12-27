/// <reference types="vitest/config" />
/// <reference types="node" />
import { createHash } from 'node:crypto';
import { createReadStream, globSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Serves the fonts for diagrams from here. Without them, Excalidraw asks another website for its own. */
function excalidrawFonts(): Plugin {
  const dist = join(import.meta.dirname, 'node_modules/@excalidraw/excalidraw/dist/prod');
  const fonts = globSync('fonts/**/*.woff2', { cwd: dist }).map((file) => file.replaceAll('\\', '/'));
  return {
    name: 'excalidraw-fonts',
    configureServer(server) {
      server.middlewares.use('/excalidraw', (req, res, next) => {
        const file = fonts.find((name) => `/${name}` === req.url?.split('?')[0]);
        if (!file) return next();
        res.setHeader('Content-Type', 'font/woff2');
        createReadStream(join(dist, file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of fonts) {
        this.emitFile({ type: 'asset', fileName: `excalidraw/${file}`, source: readFileSync(join(dist, file)) });
      }
    },
  };
}

/** Adds the service worker, with the list of everything the app needs to open without the server. */
function offlineCopy(): Plugin {
  return {
    name: 'offline-copy',
    apply: 'build',
    writeBundle({ dir }) {
      const files = globSync('**/*', { cwd: dir! })
        .filter((file) => file !== 'sw.js' && statSync(join(dir!, file)).isFile())
        .map((file) => file.replaceAll('\\', '/'))
        .sort();
      const worker = readFileSync(join(import.meta.dirname, 'src/app/serviceWorker.js'), 'utf8');
      // Any change makes another version.
      const hash = createHash('sha256').update(worker);
      for (const file of files) hash.update(file).update(readFileSync(join(dir!, file)));
      const urls = files.map((file) => (file === 'index.html' ? '/' : `/${file}`));
      writeFileSync(
        join(dir!, 'sw.js'),
        worker.replace('__VERSION__', hash.digest('hex').slice(0, 16)).replace('__FILES__', () => JSON.stringify(urls)),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), excalidrawFonts(), offlineCopy()],
  // Found only when a diagram is first opened, and preparing it then would reload the page.
  optimizeDeps: { include: ['@excalidraw/excalidraw'] },
  // Browsers keep saved data per address, port included. On another port the app would look empty, so fail
  // instead of moving to a free one. The built app, which is the one to install, has its own: trying things out in
  // development can't touch the real notes, and other projects, which often use 5173, can't get in its way.
  server: { port: 5173, strictPort: true },
  preview: { port: 4827, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
