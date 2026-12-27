const { get, put } = require('@vercel/blob');

const REG_KEY = 'connvite/registered-affiliates.json';
const STATE_KEY = 'connvite/state.json';

function hasBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
}

function blobOptions(extra = {}) {
  return process.env.BLOB_READ_WRITE_TOKEN
    ? { ...extra, token: process.env.BLOB_READ_WRITE_TOKEN }
    : extra;
}

async function readRegisteredSlugs() {
  if (hasBlob()) {
    try {
      const result = await get(REG_KEY, blobOptions({ access: 'private', useCache: false }));
      if (result && result.stream) {
        const text = await new Response(result.stream).text();
        const data = JSON.parse(text);
        return Array.isArray(data) ? data : [];
      }
      return [];
    } catch (e) {
      console.error('blob read error', e);
    }
  }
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
  if (!hasBlob()) {
    const fs = require('fs');
    const path = require('path');
    const p = path.join(process.cwd(), 'data', 'registered-affiliates.json');
    fs.writeFileSync(p, JSON.stringify(clean, null, 2), 'utf8');
    return { ok: true, count: clean.length, storage: 'local' };
  }
  await put(REG_KEY, JSON.stringify(clean), blobOptions({
    access: 'private',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
  }));
  return { ok: true, count: clean.length, storage: 'blob-private' };
}

async function readState() {
  if (hasBlob()) {
    try {
      const result = await get(STATE_KEY, blobOptions({ access: 'private', useCache: false }));
      if (result && result.stream) {
        const text = await new Response(result.stream).text();
        const data = JSON.parse(text);
        return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
      }
    } catch (e) {
      console.error('state read error', e);
    }
    return {};
  }
  try {
    const fs = require('fs');
    const path = require('path');
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', '.state.json'), 'utf8'));
  } catch {
    return {};
  }
}

async function writeState(state) {
  if (hasBlob()) {
    await put(STATE_KEY, JSON.stringify(state), blobOptions({
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
    }));
    return 'blob-private';
  }
  const fs = require('fs');
  const path = require('path');
  fs.writeFileSync(path.join(process.cwd(), 'data', '.state.json'), JSON.stringify(state), 'utf8');
  return 'local';
}

module.exports = { readRegisteredSlugs, writeRegisteredSlugs, readState, writeState };
