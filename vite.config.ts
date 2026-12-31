/// <reference types="vitest/config" />
/// <reference types="node" />
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { createReadStream, globSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { BlockList } from 'node:net';
import { join } from 'node:path';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { getCalendar } from './functions/api/calendar.ts';

/** Serves the files of a package that match `glob` at `base`. */
function packageFiles(base: string, folder: string, glob: string, type: string): Plugin {
  const dist = join(import.meta.dirname, 'node_modules', folder);
  const files = globSync(glob, { cwd: dist }).map((file) => file.replaceAll('\\', '/'));
  return {
    name: `package-files:${base}`,
    configureServer(server) {
      server.middlewares.use(`/${base}`, (req, res, next) => {
        const file = files.find((name) => `/${name}` === req.url?.split('?')[0]);
        if (!file) return next();
        res.setHeader('Content-Type', type);
        createReadStream(join(dist, file)).pipe(res);
      });
    },
    generateBundle() {
      for (const file of files) {
        this.emitFile({ type: 'asset', fileName: `${base}/${file}`, source: readFileSync(join(dist, file)) });
      }
    },
  };
}

const inside = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]] as const) {
  inside.addSubnet(net, bits, 'ipv4');
}
for (const [net, bits] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) inside.addSubnet(net, bits, 'ipv6');
/** Unlike Cloudflare, this computer can reach its own network, which no calendar link should. */
const isPublic = async (host: string) => (await lookup(host, { all: true })).every(({ address, family }) => !inside.check(address, family === 6 ? 'ipv6' : 'ipv4'));

/** What Cloudflare does with the `functions` folder, for the app on this computer. */
function serverFunctions(): Plugin {
  const serve = ({ middlewares }: Pick<ViteDevServer | PreviewServer, 'middlewares'>) => {
    middlewares.use('/api/calendar', (req, res, next) => {
      if (req.method !== 'POST') return next();
      void (async () => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const headers = { Origin: req.headers.origin ?? '' };
        const answer = await getCalendar(new Request(`http://${req.headers.host}/api/calendar`, { method: 'POST', headers, body: Buffer.concat(chunks) }), isPublic);
        res.writeHead(answer.status, Object.fromEntries(answer.headers));
        res.end(Buffer.from(await answer.arrayBuffer()));
      })().catch(next);
    });
  };
  return { name: 'server-functions', configureServer: serve, configurePreviewServer: serve };
}

/** Adds the service worker, with the list of everything the app needs to open without the server. */
function offlineCopy(): Plugin {
  return {
    name: 'offline-copy',
    apply: 'build',
    writeBundle({ dir }) {
      const files = globSync('**/*', { cwd: dir! })
        .filter((file) => file !== 'sw.js' && file !== '404.html' && statSync(join(dir!, file)).isFile())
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
  plugins: [
    react(),
    // The fonts for diagrams. Without them, Excalidraw asks another website for its own.
    packageFiles('excalidraw', '@excalidraw/excalidraw/dist/prod', 'fonts/**/*.woff2', 'font/woff2'),
    // For previews of scanned PDFs, whose images are of kinds that browsers can't read.
    packageFiles('pdf', 'pdfjs-dist/wasm', '{jbig2,openjpeg,qcms_bg}.wasm', 'application/wasm'),
    serverFunctions(),
    offlineCopy(),
  ],
  // Found only when a diagram or PDF is first opened, and preparing them then would reload the page.
  optimizeDeps: { include: ['@excalidraw/excalidraw', 'pdfjs-dist', 'ical.js'] },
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
