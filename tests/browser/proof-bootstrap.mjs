// Shared bootstrap for the maintainer-VM browser proofs:
// playwright resolution, Chromium selection, repo server.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

export function loadChromium() {
  const require = createRequire(import.meta.url);
  for (const cand of [process.env.PLAYWRIGHT_CORE,
    '/home/hatch/workspace/snow-route-5w/beta1/work/shots/node_modules/playwright-core',
    'playwright-core']) {
    if (!cand) continue;
    try { const { chromium } = require(cand); if (chromium) return chromium; } catch (e) { /* next */ }
  }
  return null;
}

export function chromiumExe() {
  return [process.env.CHROME_BIN,
    '/home/hatch/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome',
    '/opt/meta-chromium/chrome'].find(p => p && fs.existsSync(p)) || null;
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

export async function serveRepo(root) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('nf'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { server, pageUrl: `http://127.0.0.1:${server.address().port}/index.html` };
}
