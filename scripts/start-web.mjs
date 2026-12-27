#!/usr/bin/env node
/**
 * Expo's HTML route for `/` does not pick up metro.config.js isolation headers.
 * expo-sqlite on web needs those headers, so this starts Expo on an inner port
 * and serves the same app through a local proxy that adds them.
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import { ISOLATION_HEADERS } from './isolation-headers.mjs';

const PUBLIC_PORT = Number(process.env.PAWDEX_WEB_PORT || 8081);
const EXPO_PORT = Number(process.env.PAWDEX_EXPO_PORT || 19006);
const extraArgs = process.argv.slice(2);

const expo = spawn(
  'npx',
  ['expo', 'start', '--web', '--port', String(EXPO_PORT), ...extraArgs],
  { stdio: 'inherit', env: process.env },
);

function proxy(req, res) {
  const headers = { ...req.headers, host: `localhost:${EXPO_PORT}` };
  const upstream = http.request(
    {
      hostname: '127.0.0.1',
      port: EXPO_PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, {
        ...up.headers,
        ...ISOLATION_HEADERS,
      });
      up.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
    }
    res.end('PawDex web server is still starting. Refresh in a moment.');
  });
  req.pipe(upstream);
}

const server = http.createServer(proxy);
server.on('upgrade', (req, socket, head) => {
  const upstream = http.request({
    hostname: '127.0.0.1',
    port: EXPO_PORT,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: `localhost:${EXPO_PORT}` },
  });
  upstream.on('upgrade', (upRes, upSocket, upHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n${Object.entries(upRes.headers)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\r\n')}\r\n\r\n`,
    );
    if (upHead?.length) socket.write(upHead);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
  });
  upstream.on('error', () => socket.destroy());
  upstream.end();
});

server.listen(PUBLIC_PORT, () => {
  console.log(`PawDex web (SQLite headers on): http://localhost:${PUBLIC_PORT}`);
});

function shutdown() {
  server.close();
  expo.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
expo.on('exit', (code) => {
  server.close();
  process.exit(code ?? 0);
});
