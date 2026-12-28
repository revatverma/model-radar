// Preview the built static site locally on http://127.0.0.1:8795/ with the same security headers as production.
// Routing mirrors GitHub Pages: a directory serves its index.html (redirecting to the trailing-slash
// URL first), and an unknown path serves dist/404.html with a real 404 status.
// Usage: node scripts/preview-static.mjs [--port 8795] [--dir dist]
// This is a local preview utility only — production hosting is GitHub Pages / Cloudflare Pages / Netlify / any static host.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const PORT = Number(process.env.PREVIEW_PORT || arg('port', 8795));
const DIR = path.resolve(arg('dir', path.join(ROOT, 'dist')));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

if (!fs.existsSync(path.join(DIR, 'index.html'))) { console.error('dist/index.html not found — run node scripts/export-static.mjs first.'); process.exit(1); }

const server = http.createServer((req, res) => {
  const host = String(req.headers.host || '');
  if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(host)) { res.writeHead(403); return res.end('Forbidden host'); }
  let url;
  try { url = new URL(req.url, 'http://127.0.0.1'); } catch { res.writeHead(400); return res.end('Bad request'); }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  const send = (status, file, buf) => {
    const ext = path.extname(file).toLowerCase();
    const h = { ...HEADERS, 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': pathname.startsWith('/data/') ? 'no-store' : 'no-cache' };
    res.writeHead(status, h);
    res.end(req.method === 'HEAD' ? undefined : buf);
  };
  const notFound = () => {
    // GitHub Pages behaviour: unknown paths get dist/404.html with a 404 status.
    const custom = path.join(DIR, '404.html');
    fs.readFile(custom, (err, buf) => {
      if (err) { res.writeHead(404, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
      send(404, custom, buf);
    });
  };
  let file = path.normalize(path.join(DIR, pathname));
  if (!file.startsWith(DIR + path.sep) && file !== DIR) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (statErr, stat) => {
    if (!statErr && stat.isDirectory()) {
      if (!pathname.endsWith('/')) { // GitHub Pages redirects /about -> /about/
        res.writeHead(301, { ...HEADERS, Location: encodeURI(pathname) + '/' + url.search });
        return res.end();
      }
      file = path.join(file, 'index.html');
    }
    fs.readFile(file, (err, buf) => {
      if (err) return notFound();
      send(200, file, buf);
    });
  });
});
server.listen(PORT, '127.0.0.1', () => {
  console.log('Static preview: http://127.0.0.1:' + PORT + '/  (serving ' + DIR + ')');
  console.log('Equivalent production headers are applied (CSP, nosniff, frame deny, referrer, permissions).');
});
