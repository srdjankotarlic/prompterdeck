'use strict';
// Local HTTP + WebSocket server. Serves the prompter view (for the app window,
// the Control preview and OBS), the phone remote, and a small HTTP API for
// Bitfocus Companion and Stream Deck. Requests from other devices on the
// network must carry the session key shown in the app (the QR code includes it).
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer } = require('ws');

const UI_DIR = path.join(__dirname, '..', 'ui');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm'
};
// Whisper in the browser engine: transformers.js and the ONNX runtime,
// copied here by scripts/vendor-speech.cjs.
const VENDOR_DIR = path.join(__dirname, '..', 'vendor');
// The speech page runs threaded WebAssembly, which needs an isolated page.
const ISOLATED = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' };
const MODEL_NAME = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/resolve\/[A-Za-z0-9._-]+\/[A-Za-z0-9._/-]+$/;
const PAGES = { '/prompter': 'prompter.html', '/remote': 'remote.html' };
const API_COMMANDS = new Set([
  'play', 'pause', 'toggle', 'faster', 'slower', 'speed', 'bigger', 'smaller', 'mirror', 'flip',
  'top', 'nextSection', 'prevSection', 'forward', 'back', 'seek',
  'follow', 'followOn', 'followOff', 'slide', 'words', 'wordsOn', 'wordsOff', 'word'
]);
// Commands a phone or another computer may send; script, settings and the
// master's position reports stay on this computer.
// pos/eta/ended are still accepted only from the current master (see Hub).
const REMOTE_COMMANDS = new Set([...API_COMMANDS, 'block', 'pos', 'eta', 'ended']);
const REMOTE_ROLES = new Set(['remote', 'obs']);
const ROLES = new Set(['output', 'overlay', 'preview', 'obs', 'remote', 'control', 'speech']);

function isLoopback(address) {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push(a.address);
    }
  }
  return out;
}

function createServer(hub, { token, modelsDir }) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const local = isLoopback(req.socket.remoteAddress);
    const send = (code, body, type = 'text/plain; charset=utf-8', extra = {}) => {
      res.writeHead(code, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...extra
      });
      res.end(body);
    };

    if (url.pathname === '/') return send(302, '', 'text/plain', { Location: `/remote${local ? '' : `?t=${encodeURIComponent(url.searchParams.get('t') || '')}`}` });

    // Static UI assets carry no state and are safe to serve to any device.
    if (url.pathname.startsWith('/ui/')) {
      const rel = path.normalize(url.pathname.slice(4)).replace(/^(\.\.[/\\])+/, '');
      const file = path.join(UI_DIR, rel);
      if (!file.startsWith(UI_DIR + path.sep) || !TYPES[path.extname(file)] || !fs.existsSync(file)) return send(404, 'Not found');
      return send(200, fs.readFileSync(file), TYPES[path.extname(file)]);
    }

    if (!local && url.searchParams.get('t') !== token) {
      return send(403, 'This PrompterDeck link needs the session key. Scan the QR code in PrompterDeck again.');
    }

    // Speech recognition runs only on this computer: the page, its engine and
    // the downloaded model files are not served to other devices.
    if (url.pathname === '/speech' || url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/models/')) {
      if (!local) return send(403, 'Not available');
      if (url.pathname === '/speech') return send(200, fs.readFileSync(path.join(UI_DIR, 'speech.html')), TYPES['.html'], ISOLATED);
      if (url.pathname.startsWith('/vendor/')) {
        const name = path.basename(url.pathname);
        const file = path.join(VENDOR_DIR, name);
        if (!TYPES[path.extname(name)] || !fs.existsSync(file)) return send(404, 'Not found');
        return send(200, fs.readFileSync(file), TYPES[path.extname(name)], ISOLATED);
      }
      // A small file cache for the Whisper model, kept in the app's data
      // folder so it survives a change of port and is downloaded only once.
      const key = decodeURIComponent(url.pathname.slice('/models/'.length));
      if (!modelsDir || !MODEL_NAME.test(key) || key.includes('..')) return send(404, 'Not found');
      const file = path.join(modelsDir, key);
      if (req.method === 'PUT') {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = `${file}.part`;
        const out = fs.createWriteStream(tmp);
        req.pipe(out);
        out.on('finish', () => { fs.renameSync(tmp, file); send(200, 'ok', 'text/plain', ISOLATED); });
        out.on('error', () => send(500, 'Could not save', 'text/plain', ISOLATED));
        return undefined;
      }
      if (!fs.existsSync(file)) return send(404, 'Not found', 'text/plain', ISOLATED);
      // Streamed: the larger models are hundreds of megabytes.
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...ISOLATED });
      fs.createReadStream(file).pipe(res);
      return undefined;
    }

    if (PAGES[url.pathname]) {
      return send(200, fs.readFileSync(path.join(UI_DIR, PAGES[url.pathname])), TYPES['.html']);
    }

    const api = /^\/api\/([A-Za-z]+)$/.exec(url.pathname);
    if (api) {
      if (api[1] === 'state') return send(200, JSON.stringify(hub.snapshot()), 'application/json');
      if (!API_COMMANDS.has(api[1])) return send(404, JSON.stringify({ ok: false, error: 'unknown command' }), 'application/json');
      const value = url.searchParams.has('value') ? Number(url.searchParams.get('value')) : undefined;
      hub.command(api[1], value);
      return send(200, JSON.stringify({ ok: true, command: api[1] }), 'application/json');
    }
    return send(404, 'Not found');
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/ws' || (!isLoopback(req.socket.remoteAddress) && url.searchParams.get('t') !== token)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      let role = ROLES.has(url.searchParams.get('role')) ? url.searchParams.get('role') : 'remote';
      // Other devices may show the prompter (lowest priority) or be a remote.
      if (!isLoopback(req.socket.remoteAddress) && !REMOTE_ROLES.has(role)) role = 'obs';
      const client = {
        role,
        send(message) {
          if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
        }
      };
      hub.join(client);
      ws.on('message', (data) => {
        let msg;
        try { msg = JSON.parse(String(data)); } catch { return; }
        if (!msg || typeof msg.cmd !== 'string') return;
        // Script and settings edits come only from this computer.
        if (!isLoopback(req.socket.remoteAddress) && !REMOTE_COMMANDS.has(msg.cmd)) return;
        hub.command(msg.cmd, msg.value, client);
      });
      ws.on('close', () => hub.leave(client));
    });
  });

  return {
    server,
    listen(preferredPort = 7788) {
      return new Promise((resolve, reject) => {
        let port = preferredPort;
        const tryListen = () => {
          server.once('error', (err) => {
            if (err.code === 'EADDRINUSE' && port < preferredPort + 20) { port += 1; tryListen(); }
            else reject(err);
          });
          server.listen(port, '0.0.0.0', () => resolve(port));
        };
        tryListen();
      });
    },
    close() {
      for (const ws of wss.clients) ws.terminate();
      return new Promise((resolve) => server.close(() => resolve()));
    }
  };
}

module.exports = { createServer, lanAddresses, isLoopback };
