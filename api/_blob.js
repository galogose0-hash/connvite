const { list, put } = require('@vercel/blob');

const REG_KEY = 'connvite/registered-affiliates.json';

async function readRegisteredSlugs() {
  // Try Blob first (production / when token is configured)
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { blobs } = await list({ prefix: 'connvite/registered-affiliates', token: process.env.BLOB_READ_WRITE_TOKEN });
      const match = blobs.find(b => b.pathname === REG_KEY) || blobs[0];
      if (match) {
        const res = await fetch(match.url, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          return Array.isArray(data) ? data : [];
        }
      }
      return [];
    } catch (e) {
      // fall through to local fallback
    }
  }
  // Local fallback (dev / no blob token)
  try {
    const fs = require('fs');
    const path = require('path');
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'registered-affiliates.json'), 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

async function writeRegisteredSlugs(slugs) {
  const clean = [...new Set((Array.isArray(slugs) ? slugs : []).filter(s => typeof s === 'string' && /^[a-z0-9-]+$/.test(s)))];
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    // Local dev fallback
    const fs = require('fs');
    const path = require('path');
    const p = path.join(process.cwd(), 'data', 'registered-affiliates.json');
    fs.writeFileSync(p, JSON.stringify(clean, null, 2), 'utf8');
    return { ok: true, count: clean.length, storage: 'local' };
  }
  await put(REG_KEY, JSON.stringify(clean), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  return { ok: true, count: clean.length, storage: 'blob' };
}

module.exports = { readRegisteredSlugs, writeRegisteredSlugs };
