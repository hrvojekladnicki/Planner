// mali statički server za testove (bez dodatnih paketa)
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', webmanifest: 'application/manifest+json', woff2: 'font/woff2' };
http.createServer((q, s) => {
  const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  if (!p.startsWith(ROOT + path.sep)) { s.writeHead(403); return s.end(); }
  fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream' }); s.end(d); });
}).listen(4173, '127.0.0.1');
