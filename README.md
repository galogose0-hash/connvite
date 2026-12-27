# Connvite - Undangan Digital Online (by Connvel Team)

Static + serverless project untuk toko undangan digital Connvite.

## Jalankan lokal
```bash
npm install
npm start
```
Server lokal: `http://localhost:3000` (Express, baca/tulis `data/registered-affiliates.json`).

## Deploy ke Vercel (Serverless + Blob Storage)

Project ini disiapkan untuk Vercel:
- Halaman statis (`index.html`, `store/`, `dashboard-*`, `assets/`, `data/`) disajikan langsung.
- API Serverless Function:
  - `POST /api/affiliates/sync` — menyimpan slug affiliate terdaftar.
  - `GET /api/store/:slug` (rewrite dari `/store/:slug`) — validasi slug & render halaman toko.
- Penyimpanan slug affiliate memakai **Vercel Blob (Private)** (key `connvite/registered-affiliates.json`), dibaca/ditulis hanya lewat Serverless Function.

### Langkah deploy
1. Push repo ini ke GitHub.
2. Di Vercel: **Add New Project** → import repo ini (Application Preset: *Other*, tidak perlu build command).
3. Buat Blob store dengan **Access: Private**: Vercel Dashboard → **Storage** → **Create** → **Blob** → pilih *Private* → hubungkan ke project.
   - Ini otomatis menambahkan env var `BLOB_READ_WRITE_TOKEN` (atau OIDC di Vercel).
4. Deploy / Redeploy.

### Catatan
- Tanpa Blob (local dev), API fallback ke file `data/registered-affiliates.json`.
- Di Vercel, filesystem bersifat read-only & ephemeral, sehingga slug affiliate **wajib** disimpan ke Blob (bukan file).
- Data katalog/produk tetap bersumber dari `data/*.json` di repo. Untuk CRUD dinamis penuh, pindahkan juga data tersebut ke Blob/KV/DB.
