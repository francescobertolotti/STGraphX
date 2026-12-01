/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Luca Mari
 * Modifications and additional features Copyright (c) 2026 Francesco Bertolotti.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createChatbotService } = require('../chatbot-service.js');

const root = path.resolve(__dirname, '..');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8000);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};
let sessionApiKey = '';

function localApiKey() {
  try {
    const env = fs.readFileSync(path.join(root, '.env.local'), 'utf8');
    return String(env.match(/^OPENAI_API_KEY\s*=\s*(.+)$/m)?.[1] ?? '').trim().replace(/^['"]|['"]$/g, '');
  } catch (_err) { return ''; }
}
const chatbot = createChatbotService({ rootDir: root, apiKeyProvider: localApiKey });

function safePath(urlPath) {
  const decoded = decodeURIComponent(String(urlPath || '/').split('?')[0]);
  const normalized = decoded === '/' ? '/index.html' : decoded;
  const abs = path.resolve(root, '.' + normalized);
  if (!abs.startsWith(root)) {
    return null;
  }
  return abs;
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && String(req.url).split('?')[0] === '/api/secrets/openai') {
    let raw = ''; req.on('data', (chunk) => { raw += chunk; }); req.on('end', () => { sessionApiKey = String(JSON.parse(raw || '{}').key || '').trim(); res.writeHead(sessionApiKey ? 204 : 400); res.end(); }); return;
  }
  if (req.method === 'POST' && String(req.url).split('?')[0] === '/api/decisions') {
    const key = sessionApiKey || localApiKey();
    if (!key) { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'OpenAI API key is not configured in .env.local' })); return; }
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(raw || '{}');
        const apiResponse = await fetch('https://api.openai.com/v1/decisions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-6-luna', input: String(payload.input ?? ''), questions: payload.questions || [] }) });
        const body = await apiResponse.text();
        res.writeHead(apiResponse.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(body);
      } catch (err) { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: err.message || 'Decision request failed' })); }
    });
    return;
  }
  if (req.method === 'POST' && String(req.url).split('?')[0] === '/api/chatbot') {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(raw || '{}');
        const result = await chatbot.ask({ ...payload, apiKey: String(payload.apiKey || '').trim() || sessionApiKey });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: String(err?.message || 'Tutor request failed') }));
      }
    });
    return;
  }
  const filePath = safePath(req.url);
  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': mimeTypes[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, host, () => {
  console.log(`DSGraph web server: http://${host}:${port}`);
});
