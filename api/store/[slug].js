const fs = require('fs');
const path = require('path');
const { readRegisteredSlugs } = require('../_blob');

function sendFile(res, filePath, status = 200) {
  const html = fs.readFileSync(filePath, 'utf8');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(status).send(html);
}

function notFoundPage() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 - Connvite</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Plus+Jakarta+Sans:wght@400;600&display=swap" rel="stylesheet"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FFFBF8;color:#2B3325;font-family:'Plus Jakarta Sans',sans-serif;padding:24px}.card{max-width:520px;background:#fff;border:1px solid #efe6df;border-radius:20px;padding:40px 32px;text-align:center;box-shadow:0 8px 30px rgba(43,51,37,.04)}h1{font-family:'Fraunces',serif;margin:0 0 8px;font-size:40px}p{color:#687062;line-height:1.7;margin:0 0 20px}a{display:inline-block;background:#5B6B4F;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600}</style></head><body><div class="card"><p style="letter-spacing:.18em;font-size:12px;color:#A0604A;font-weight:700">CONNVITE</p><h1>404</h1><p>Halaman toko yang kamu cari tidak ditemukan.</p><a href="/store/officialstore">Ke Official Store</a></div></body></html>`;
}

module.exports = async function handler(req, res) {
  try {
    const slug = (req.query.slug || '').toString().toLowerCase().trim();
    if (!slug) { res.status(400).send('Slug tidak valid.'); return; }
    if (slug === 'officialstore') { sendFile(res, path.join(process.cwd(), 'store', 'index.html')); return; }

    let found = false;
    try {
      const affiliates = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'affiliates.json'), 'utf8'));
      found = Array.isArray(affiliates) && affiliates.some(a => a && a.slug === slug);
    } catch {}

    if (!found) {
      try {
        const registered = await readRegisteredSlugs();
        found = Array.isArray(registered) && registered.includes(slug);
      } catch {}
    }

    if (!found) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(404).send(notFoundPage());
      return;
    }
    sendFile(res, path.join(process.cwd(), 'store', 'index.html'));
  } catch (e) {
    console.error('store handler error', e);
    res.status(500).send('Gagal memuat toko.');
  }
};