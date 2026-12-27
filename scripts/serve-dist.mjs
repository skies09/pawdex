#!/usr/bin/env node
/** Serve the exported PWA with the isolation headers expo-sqlite needs. */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ISOLATION_HEADERS } from './isolation-headers.mjs';

const root = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const port = Number(process.env.PAWDEX_PREVIEW_PORT || 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

async function send(res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type,
    ...ISOLATION_HEADERS,
    'Cache-Control': 'no-cache',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://localhost:${port}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = join(root, safe);
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) filePath = join(filePath, 'index.html');
    } catch {
      filePath = join(root, 'index.html');
    }
    const body = await readFile(filePath);
    await send(res, 200, body, TYPES[extname(filePath)] || 'application/octet-stream');
  } catch (error) {
    await send(res, 500, String(error), 'text/plain; charset=utf-8');
  }
});

server.listen(port, () => {
  console.log(`PawDex PWA preview: http://localhost:${port}`);
});
