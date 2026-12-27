const { readRegisteredSlugs, writeRegisteredSlugs } = require('./_blob');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const slugs = Array.isArray(body.slugs) ? body.slugs : [];
    const result = await writeRegisteredSlugs(slugs);
    res.status(200).json(result);
  } catch (e) {
    console.error('sync error', e);
    res.status(500).json({ ok: false, error: 'Gagal menyimpan daftar slug.' });
  }
};
