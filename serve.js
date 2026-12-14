#!/usr/bin/env node
/**
 * Zero-dependency live-reload static server.
 *
 *   node serve.js            -> http://localhost:5173
 *   PORT=8080 node serve.js  -> http://localhost:8080
 *
 * Serves this folder and injects a tiny client that reloads the page
 * ~400ms after any .html / .css / .js / .svg file in the folder changes.
 * Stop it with Ctrl+C.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const START_PORT = Number(process.env.PORT) || 5173;
const WATCHED = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.md']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const RELOAD_CLIENT = `
<script>
(() => {
  let seen = null;
  async function poll() {
    try {
      const res = await fetch('/__live', { cache: 'no-store' });
      const version = await res.text();
      if (seen === null) seen = version;
      else if (version !== seen) { location.reload(); return; }
    } catch (_) { /* server restarting, keep trying */ }
    setTimeout(poll, 400);
  }
  poll();
})();
</script>
`;

function fingerprint() {
  let newest = 0;
  let total = 0;
  (function walk(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (WATCHED.has(path.extname(entry.name).toLowerCase())) {
        try {
          const st = fs.statSync(full);
          newest = Math.max(newest, st.mtimeMs);
          total += st.size;
        } catch {
          /* file vanished mid-walk */
        }
      }
    }
  })(ROOT);
  return `${newest}:${total}`;
}

function inject(html) {
  const tag = RELOAD_CLIENT;
  const match = html.match(/<\/body\s*>/i);
  if (match) return html.slice(0, match.index) + tag + html.slice(match.index);
  return html + tag;
}

function resolveFile(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0]);
  } catch {
    return null;
  }
  const safe = path.normalize(decoded).replace(/^([/\\])+/, '');
  const full = path.join(ROOT, safe);
  if (!full.startsWith(ROOT)) return null; // no escaping the root

  let target = full;
  try {
    if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
  } catch {
    if (!path.extname(target)) target += '.html';
  }
  return target;
}

const server = http.createServer((req, res) => {
  if (req.url === '/__live') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(fingerprint());
    return;
  }

  if (req.url === '/favicon.ico') {
    res.writeHead(204).end();
    return;
  }

  const file = resolveFile(req.url || '/');
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<h1>404</h1><p>Not found: ${req.url}</p>`);
    return;
  }

  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  res.setHeader('Cache-Control', 'no-store');

  if (ext === '.html' || ext === '.htm') {
    const body = inject(fs.readFileSync(file, 'utf8'));
    res.writeHead(200, { 'Content-Type': type });
    res.end(body);
    return;
  }

  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(file).pipe(res);
});

function listen(port, attemptsLeft = 20) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      listen(port + 1, attemptsLeft - 1);
    } else {
      console.error('[serve] failed:', err.message);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`[serve] http://localhost:${port}  (live reload on, watching ${ROOT})`);
    console.log('[serve] edit files and the browser refreshes itself. Ctrl+C to stop.');
  });
}

listen(START_PORT);
