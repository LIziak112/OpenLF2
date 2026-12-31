// SPDX-License-Identifier: MIT
// Local-only launcher for the Web release or the developer's own build.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');

const source = process.argv.includes('--source') ? require('./build-windows.cjs') : null;
const host = '127.0.0.1';
const port = Number(process.env.OPENLF2_PORT || (source ? 8123 : 8122));
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('OPENLF2_PORT must be an integer from 1 to 65535.');
const origin = 'http://' + host + ':' + port;
const root = path.resolve(__dirname, '../..');
const local = path.resolve(process.env.OPENLF2_LOCAL_DIR || path.join(root, 'local'));
const web = source ? source.native : path.join(local, 'web');
const installer = path.join(local, 'LF2_v2.0a.exe');
const routes = new Map([
  ['/', [path.join(__dirname, 'local.html'), 'text/html; charset=utf-8']],
  ['/lf2-data', [installer, 'application/octet-stream']],
  ['/openlf2.js', [path.join(web, 'openlf2.js'), 'text/javascript; charset=utf-8']],
  ['/openlf2.wasm', [path.join(web, 'openlf2.wasm'), 'application/wasm']],
  ['/openlf2.data', [path.join(web, 'openlf2.data'), 'application/octet-stream']],
  ['/icon.svg', [path.join(web, 'icon.svg'), 'image/svg+xml']],
  ['/favicon.ico', [path.join(web, 'favicon.ico'), 'image/x-icon']],
]);
for (const [filename] of routes.values()) {
  if (!fs.statSync(filename, { throwIfNoEntry: false })?.isFile()) {
    console.error('Missing file:', filename);
    console.error('See tools/local-web/README.md for setup instructions.');
    process.exit(1);
  }
}
const digest = createHash('sha256').update(fs.readFileSync(installer)).digest('hex');
if (digest !== '540c485547e234b0d09595f54d067aafd7176092c308aca61868f3cbc03030e1')
  throw new Error('Expected the original LF2 v2.0a installer from lf2.net.');

function readScripts(directory, prefix = '', files = []) {
  for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
    if (item.name.startsWith('.')) continue;
    const absolute = path.join(directory, item.name);
    const relative = prefix + item.name;
    if (item.isDirectory()) readScripts(absolute, relative + '/', files);
    else if (item.isFile() && /\.(lua|manifest)$/.test(item.name))
      files.push([relative, fs.readFileSync(absolute, 'utf8')]);
  }
  return files;
}

const server = http.createServer(async (req, res) => {
  const route = req.url.split('?')[0];
  const entry = routes.get(route);
  if (req.headers.host !== host + ':' + port || (req.headers.origin && req.headers.origin !== origin))
    return res.writeHead(403).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-OpenLF2-Local', source ? 'source' : '1');
  if (source) {
    try {
      if (route === '/' && req.method === 'GET') {
        if (req.headers['sec-fetch-site'] === 'cross-site') return res.writeHead(403).end();
        await source.rebuild();
      }
      if (route === '/dev/scripts.json' && req.headers['x-openlf2-local'] === '1') {
        const scripts = readScripts(path.join(root, 'scripts'));
        return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(scripts));
      }
    } catch (error) {
      const details = [error.message, error.stdout, error.stderr].filter(Boolean).join('\n');
      console.error(details);
      return res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
        .end('OpenLF2 build failed. Fix the error and reload.\n\n' + details);
    }
  }
  if (!entry || (route === '/lf2-data' && req.headers['x-openlf2-local'] !== '1'))
    return res.writeHead(404).end();
  const [filename, mime] = entry;
  fs.stat(filename, (error, stat) => {
    if (error) return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': stat.size,
    });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(filename);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
});

function showAddress() {
  console.log('OpenLF2 Web   ' + origin + '/');
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('powershell.exe', ['-NoProfile', '-Command', "Start-Process '" + origin + "/'"],
      { windowsHide: true, stdio: 'ignore' }).unref();
  }
}
server.on('error', async error => {
  if (error.code === 'EADDRINUSE') {
    const current = await fetch(origin, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(2000) }).catch(() => null);
    const marker = current?.headers.get('x-openlf2-local');
    if (marker && (marker === 'source') === !!source) return showAddress();
  }
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  showAddress();
  console.log('Press Ctrl+C in this window to stop this server.');
});
