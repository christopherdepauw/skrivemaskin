import 'dotenv/config';
import express from 'express';
import { readFile, writeFile, mkdir, access, rename } from 'fs/promises';
import { execFile } from 'child_process';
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

// ── DATA LOG ───────────────────────────────────────────────────────────
// The app's data lives in the browser. Every change is also copied to
// ~/Desktop/app_data/skrivemaskin.json (one item per line, so git diffs stay readable)
// and committed to that folder's git history at most once every 10 minutes.
// Keys never reach this file. A copy with no items never replaces one that has
// items: that guards against opening the app in a browser with no data.
const DATA_DIR  = join(homedir(), 'Desktop', 'app_data');
const DATA_NAME = 'skrivemaskin.json';
const DATA_FILE = join(DATA_DIR, DATA_NAME);
const COMMIT_EVERY_MS = 10 * 60 * 1000;
function countItems(d) { return Array.isArray(d.sm_submissions) && d.sm_meta && typeof d.sm_meta === 'object' ? d.sm_submissions.length : null; }
function countSummary(d) { return `${d.sm_submissions.length} texts`; }

function toLines(obj) {
  const parts = Object.entries(obj).map(([k, v]) => {
    const val = Array.isArray(v) && v.length
      ? '[\n' + v.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]'
      : JSON.stringify(v);
    return JSON.stringify(k) + ': ' + val;
  });
  return '{\n' + parts.join(',\n') + '\n}\n';
}

function git(args) {
  return new Promise((resolve, reject) =>
    execFile('git', args, { cwd: DATA_DIR, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } },
      (err, stdout, stderr) => err ? reject(new Error((stderr || err.message).trim())) : resolve(stdout)));
}

let commitTimer = null, lastCommit = 0;
async function commitData() {
  commitTimer = null;
  try {
    await git(['add', DATA_NAME]);
    if (!(await git(['status', '--porcelain', '--', DATA_NAME])).trim()) return;
    const saved = JSON.parse(await readFile(DATA_FILE, 'utf8'));
    lastCommit = Date.now();
    await git(['commit', '-q', '-m', `${DATA_NAME.replace('.json', '')}: ${countSummary(saved)}`, '--', DATA_NAME]);
    // Off-Mac copy: only if the folder has a GitHub remote; never asks for a password
    if ((await git(['remote'])).trim()) await git(['push', '-q']).catch(e => console.warn('[data] push failed:', e.message));
  } catch (e) {
    // Both apps commit into the same folder: if the other one is mid-commit, try again shortly
    if (/index\.lock/.test(e.message)) { commitTimer = setTimeout(commitData, 2000 + Math.random() * 3000); return; }
    console.warn('[data] commit failed:', e.message);
  }
}
function scheduleCommit() {
  if (commitTimer) return;
  commitTimer = setTimeout(commitData, Math.max(0, lastCommit + COMMIT_EVERY_MS - Date.now()));
}

async function readSaved() {
  try { return JSON.parse(await readFile(DATA_FILE, 'utf8')); } catch { return null; }
}

app.post('/api/data-log', sameOriginOnly, async (req, res) => {
  try {
    const data = { ...req.body };
    delete data.saved;
    if (typeof data !== 'object' || countItems(data) === null)
      return res.status(400).json({ error: 'Not a full copy of the app data.' });
    const old = await readSaved();
    if (old && countItems(data) === 0 && countItems(old) > 0)
      return res.status(409).json({ error: 'Kept the saved copy: this browser has no items.', saved: old.saved, count: countItems(old) });
    if (old) {
      const { saved: _s, ...oldData } = old;
      if (toLines(oldData) === toLines(data)) return res.json({ ok: true, unchanged: true });
    }
    await mkdir(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    await writeFile(tmp, toLines({ saved: new Date().toISOString(), ...data }), 'utf8');
    await rename(tmp, DATA_FILE);
    scheduleCommit();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/data-log/info', async (_req, res) => {
  const old = await readSaved();
  res.json(old ? { exists: true, saved: old.saved, count: countItems(old) } : { exists: false });
});

app.get('/api/data-log', async (_req, res) => {
  const old = await readSaved();
  if (!old) return res.status(404).json({ error: 'No saved copy yet.' });
  res.json(old);
});

// Listen on this Mac only (not reachable from other devices on the network)
app.listen(PORT, '127.0.0.1', () => {
  access(DATA_FILE).then(commitData, () => {}); // commit anything saved but not yet committed
  console.log(`[skrivemaskin] http://localhost:${PORT}`);
  if (!KEY) console.warn('[server] WARNING: ANTHROPIC_API_KEY not set in .env');
});
