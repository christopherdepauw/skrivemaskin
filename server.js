import 'dotenv/config';
import express from 'express';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';

const app  = express();
const PORT = process.env.PORT || 3002;
const KEY  = process.env.ANTHROPIC_API_KEY || '';

// Only accept API calls from this app's own page (blocks other websites)
const ALLOWED_ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);
function sameOriginOnly(req, res, next) {
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ error: 'Forbidden: cross-origin requests are not allowed.' });
  }
  next();
}

app.use(express.json({ limit: '10mb' }));

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile('index.html', { root: process.cwd() });
});

app.use(express.static('.'));

app.get('/api/status', (_req, res) => res.json({ ok: !!KEY }));

app.post('/api/messages', sameOriginOnly, async (req, res) => {
  if (!KEY) return res.status(500).json({ error: 'ANTHROPIC_API_KEY not set in .env' });
  const { model, max_tokens, system, messages } = req.body;
  try {
    const up = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ model, max_tokens, system, messages }),
    });
    const data = await up.json();
    res.status(up.status).json(data);
  } catch (err) {
    res.status(502).json({ error: `Upstream error: ${err.message}` });
  }
});

const SHARED_VOCAB = join(homedir(), 'Desktop', 'shared_vocab.json');

app.get('/api/shared-vocab', async (_req, res) => {
  try {
    const raw = await readFile(SHARED_VOCAB, 'utf8');
    res.json(JSON.parse(raw));
  } catch {
    res.json({ recent_vocab: [], observations: [] });
  }
});

app.post('/api/shared-vocab', sameOriginOnly, async (req, res) => {
  try {
    let existing = { recent_vocab: [], observations: [] };
    try { existing = JSON.parse(await readFile(SHARED_VOCAB, 'utf8')); } catch {}
    const { observations } = req.body;
    existing.observations = [...(existing.observations || []), ...observations];
    await mkdir(join(homedir(), 'Desktop'), { recursive: true });
    await writeFile(SHARED_VOCAB, JSON.stringify(existing, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Listen on this Mac only (not reachable from other devices on the network)
app.listen(PORT, '127.0.0.1', () => {
  console.log(`[skrivemaskin] http://localhost:${PORT}`);
  if (!KEY) console.warn('[server] WARNING: ANTHROPIC_API_KEY not set in .env');
});
