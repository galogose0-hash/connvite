const { readState, writeState } = require('./_blob');

const ALLOWED_KEYS = new Set([
  'connvite_products_v2',
  'connvite_affiliates',
  'connvite_orders',
  'connvite_messages',
  'connvite_newsletter',
  'connvite_affiliate_registrations',
  'connvite_affiliate_users_v1',
  'connvite_connvel_users_v1',
  'connvite_commission_ledger',
  'connvite_withdrawals',
  'connvite_withdrawal_deductions',
  'connvite_admin_whatsapp'
]);

const isAllowedKey = (key) => ALLOWED_KEYS.has(key) || /^connvite_product_metrics_[a-zA-Z0-9_-]+$/.test(key);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const state = await readState();
      res.status(200).json({ ok: true, state });
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const key = String(body.key || '');
      if (!isAllowedKey(key)) {
        res.status(400).json({ ok: false, error: 'Invalid state key.' });
        return;
      }
      const state = await readState();
      state[key] = body.value;
      const storage = await writeState(state);
      res.status(200).json({ ok: true, key, storage, updatedAt: Date.now() });
      return;
    }
    res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (e) {
    console.error('state handler error', e);
    res.status(500).json({ ok: false, error: 'Gagal menyimpan data bersama.' });
  }
};
