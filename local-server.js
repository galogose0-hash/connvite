const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT = __dirname;

app.use(express.json({ limit: '256kb' }));
app.use('/assets', express.static(path.join(ROOT, 'assets')));
app.use('/data', express.static(path.join(ROOT, 'data')));

const send = (res, rel) => res.sendFile(path.join(ROOT, rel));
app.get('/favicon.svg', (req, res) => send(res, 'assets/favicon.svg'));
const REGISTERED_PATH = path.join(ROOT, 'data', 'registered-affiliates.json');
const readRegisteredSlugs = () => {
  try {
    const raw = JSON.parse(fs.readFileSync(REGISTERED_PATH, 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
};

const STATE_PATH = path.join(ROOT, 'data', '.state.json');
const ALLOWED_STATE_KEYS = new Set([
  'connvite_products_v2', 'connvite_affiliates', 'connvite_orders',
  'connvite_messages', 'connvite_newsletter', 'connvite_affiliate_registrations',
  'connvite_affiliate_users_v1', 'connvite_connvel_users_v1',
  'connvite_commission_ledger', 'connvite_withdrawals',
  'connvite_withdrawal_deductions', 'connvite_admin_whatsapp'
]);
const isAllowedStateKey = (key) => ALLOWED_STATE_KEYS.has(key) || /^connvite_product_metrics_[a-zA-Z0-9_-]+$/.test(key);
const readState = () => {
  try { return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')) || {}; }
  catch { return {}; }
};

app.get('/api/state', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, state: readState() });
});

app.put('/api/state', (req, res) => {
  const key = String((req.body && req.body.key) || '');
  if (!isAllowedStateKey(key)) return res.status(400).json({ ok: false, error: 'Invalid state key.' });
  try {
    const state = readState();
    state[key] = req.body.value;
    fs.writeFileSync(STATE_PATH, JSON.stringify(state), 'utf8');
    res.json({ ok: true, key, storage: 'local', updatedAt: Date.now() });
  } catch {
    res.status(500).json({ ok: false, error: 'Gagal menyimpan data bersama.' });
  }
});

app.post('/api/affiliates/sync', (req, res) => {
  const slugs = Array.isArray(req.body && req.body.slugs)
    ? req.body.slugs.filter(s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s))
    : [];
  try {
    fs.writeFileSync(REGISTERED_PATH, JSON.stringify([...new Set(slugs)], null, 2), 'utf8');
    res.json({ ok: true, count: slugs.length });
  } catch {
    res.status(500).json({ ok: false, error: 'Gagal menyimpan daftar slug.' });
  }
});

app.get('/', (req, res) => send(res, 'index.html'));

app.get('/store', (req, res) => res.redirect(301, '/store/officialstore'));

app.get('/store/:slug', (req, res) => {
  const slug = req.params.slug;
  const dataPath = path.join(ROOT, 'data', 'affiliates.json');
  try {
    const affiliates = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    const registered = readRegisteredSlugs();
    const found = slug === 'officialstore' || affiliates.some((a) => a.slug === slug) || registered.includes(slug);
    if (!found) {
      return res.status(404).sendFile(path.join(ROOT, 'store', 'index.html'));
    }
    return send(res, 'store/index.html');
  } catch (e) {
    return res.status(500).send('Gagal memuat data toko.');
  }
});

app.get('/dashboard-affiliate', (req, res) => send(res, 'dashboard-affiliate/index.html'));
app.get('/dashboard-connvel', (req, res) => res.redirect(301, '/officialconnvelteam/godashconnvel'));
app.get('/officialconnvelteam/godashconnvel', (req, res) => send(res, 'dashboard-connvel/index.html'));

app.use((req, res) => {
  res.status(404).send(`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 - Connvite</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Plus+Jakarta+Sans:wght@400;600&display=swap" rel="stylesheet"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FFFBF8;color:#2B3325;font-family:'Plus Jakarta Sans',sans-serif;padding:24px}.card{max-width:520px;background:#fff;border:1px solid #efe6df;border-radius:20px;padding:40px 32px;text-align:center;box-shadow:0 8px 30px rgba(43,51,37,.04)}h1{font-family:'Fraunces',serif;margin:0 0 8px;font-size:40px}p{color:#687062;line-height:1.7;margin:0 0 20px}a{display:inline-block;background:#5B6B4F;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600}</style></head><body><div class="card"><p style="letter-spacing:.18em;font-size:12px;color:#A0604A;font-weight:700">CONNVITE</p><h1>404</h1><p>Halaman yang kamu cari tidak ditemukan.</p><a href="/">Kembali ke Beranda</a></div></body></html>`);
});

const lanAddresses = () => {
  const nets = os.networkInterfaces();
  return Object.values(nets)
    .flat()
    .filter(n => n && n.family === 'IPv4' && !n.internal)
    .map(n => n.address);
};

const printBanner = (port) => {
  const base = `http://localhost:${port}`;
  console.log('');
  console.log('Connvite by Connvel Team is running:');
  console.log(`  Home                : ${base}/`);
  console.log(`  Official Store      : ${base}/store/officialstore`);
  console.log(`  Affiliate Store     : ${base}/store/senja-studio`);
  console.log(`  Dashboard Affiliate : ${base}/dashboard-affiliate`);
  console.log(`  Dashboard Connvel   : ${base}/officialconnvelteam/godashconnvel`);
  lanAddresses().forEach(ip => console.log(`  Akses LAN           : http://${ip}:${port}/`));
  console.log('');
};

const start = (port, retries = 10) => {
  const server = app.listen(port, HOST, () => printBanner(port));
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && retries > 0) {
      console.log(`Port ${port} sedang dipakai, mencoba port ${port + 1}...`);
      start(port + 1, retries - 1);
    } else {
      console.error('Gagal menjalankan server:', err.message);
      process.exit(1);
    }
  });
};

start(PORT);
