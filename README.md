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
  - `GET/PUT /api/state` — sinkronisasi data bersama antar perangkat (produk, pesanan, pesan, newsletter, affiliate, komisi, dll).
- Penyimpanan memakai **Vercel Blob (Private)**:
  - `connvite/registered-affiliates.json` — slug affiliate terdaftar.
  - `connvite/state.json` — state bersama seluruh dashboard & toko; dibaca/ditulis hanya lewat Serverless Function.
  - `assets/js/common.js` memasang lapisan sinkronisasi: tulis ke shared key otomatis di-push ke `/api/state`, dan tiap 12 detik / saat fokus halaman menarik perubahan terbaru lalu memperbarui UI.

### Langkah deploy
1. Push repo ini ke GitHub.
2. Di Vercel: **Add New Project** → import repo ini (Application Preset: *Other*, tidak perlu build command).
3. Buat Blob store dengan **Access: Private**: Vercel Dashboard → **Storage** → **Create** → **Blob** → pilih *Private* → hubungkan ke project.
   - Tidak perlu menambah env var manual: Vercel otomatis menyediakan `BLOB_STORE_ID` + OIDC (atau centang **Add a read-write token env var to this connection** untuk `BLOB_READ_WRITE_TOKEN`).
4. Deploy / Redeploy.

### Catatan
- Kode mendukung OIDC maupun `BLOB_READ_WRITE_TOKEN`; di local tanpa keduanya, API fallback ke file `data/registered-affiliates.json`.
- Di Vercel, filesystem bersifat read-only & ephemeral, sehingga slug affiliate **wajib** disimpan ke Blob (bukan file).
- Data katalog/produk tetap bersumber dari `data/*.json` di repo. Untuk CRUD dinamis penuh, pindahkan juga data tersebut ke Blob/KV/DB.
