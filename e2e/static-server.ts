import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

export async function startServer(dir: string) {
  const root = resolve(dir);
  const overrides = new Map<string, string | null>();

  const server = createServer(async (req, res) => {
    let status = 200;
    let body: string | Buffer = '';
    let path = '/';
    try {
      path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      if (path === '/') path = '/index.html';
      const replaced = overrides.get(path);
      const file = join(root, path);
      if (replaced === null || !file.startsWith(root + sep)) status = 404;
      else body = replaced ?? (await readFile(file));
    } catch {
      status = 404;
    }
    res.writeHead(status, {
      'Content-Type': status === 200 ? (types[extname(path)] ?? 'application/octet-stream') : 'text/plain',
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    /** Trả `body` thay cho file ở `path`; `null` thì trả 404. Dùng để giả lập bản phát hành mới. */
    override(path: string, body: string | null) {
      overrides.set(path, body);
    },
    close(): Promise<void> {
      server.closeAllConnections();
      return new Promise((done, fail) => server.close((err) => (err ? fail(err) : done())));
    },
  };
}
