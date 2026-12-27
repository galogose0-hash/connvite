(() => {
  const C = window.Connvite;
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  let affiliates = [];
  let products = [];
  let orders = [];
  let messages = [];
  let newsletters = [];
  let withdrawals = [];
  let editingProductId = null;
  let draftImage = null;
  let affiliateCreds = {};
  let registrations = [];
  let pendingRegId = null;
  let activeMsgView = 'messages';

  const normalizeStatus = (s) => s === 'Menunggu' ? 'Menunggu Pembayaran' : (s || 'Menunggu Pembayaran');
  const isOfficialOrder = (o) => o && o.storeSlug === 'officialstore';
  const statusPill = (s) => {
    const v = normalizeStatus(s);
    const cls = v === 'Selesai' ? 'green' : v === 'Diproses' ? 'orange' : v === 'Menunggu Verifikasi' ? 'blue' : 'gray';
    return `<span class="pill ${cls}">${C.escapeHTML(v)}</span>`;
  };

  const syncAffiliateSlugs = () => {
    const slugs = affiliates.filter(a => a.status === 'active').map(a => a.slug);
    fetch('/api/affiliates/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slugs })
    }).catch(() => {});
  };

  const commissionSummary = (slug) => C.commissionBalances(orders, slug);

  function renderStats() {
    const official = orders.filter(o => o.storeSlug === 'officialstore');
    const active = affiliates.filter(a => a.status === 'active');
    const confirmedCommission = affiliates.reduce((s, a) => s + C.confirmedCommissions(orders, a.slug), 0);
    const unpaid = affiliates.reduce((s, a) => s + commissionSummary(a.slug).available, 0);

    setText('statOfficialRev', C.fmtIDR(official.reduce((s, o) => s + Number(o.total || 0), 0)));
    setText('statAffiliateSales', C.fmtIDR(confirmedCommission));
    setText('statActiveAff', active.length);
    setText('statUnpaid', C.fmtIDR(unpaid));
  }

  function renderStoreFilter() {
    const sel = $('#storeFilter');
    const prev = sel.value || 'Semua';
    const options = ['<option value="Semua">Semua Toko</option>', '<option value="officialstore">Connvite Official Store</option>'];
    options.push(...affiliates.map(a => `<option value="${C.escapeHTML(a.slug)}">${C.escapeHTML(a.name)} (${C.escapeHTML(a.slug)})</option>`));
    sel.innerHTML = options.join('');
    sel.value = [...sel.options].some(o => o.value === prev) ? prev : 'Semua';
  }

  const openAdminModal = (title, html) => {
    setText('adminModalTitle', title);
    $('#adminModalBody').innerHTML = html;
    $('#adminModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  };
  const closeAdminModal = () => {
    $('#adminModal').classList.remove('open');
    document.body.style.overflow = '';
  };
  $('#adminModalClose').addEventListener('click', closeAdminModal);
  $('#adminModal').addEventListener('click', (e) => { if (e.target === $('#adminModal')) closeAdminModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#adminModal').classList.contains('open')) closeAdminModal();
  });

  function orderActionHtml(o) {
    const st = normalizeStatus(o.status);
    if (st === 'Menunggu Verifikasi') {
      return `<button class="btn btn-primary btn-sm" data-verify-order="${C.escapeHTML(o.id)}">Verifikasi Bukti</button>`;
    }
    if (st === 'Diproses') {
      return `<button class="btn btn-primary btn-sm" data-deliver-order="${C.escapeHTML(o.id)}">Kirim Link &amp; Panduan</button>`;
    }
    if (st === 'Selesai') {
      return `<button class="btn btn-outline btn-sm" data-view-delivery="${C.escapeHTML(o.id)}">Lihat Hasil</button>`;
    }
    return '<span style="font-size:11px;color:#9AA096;">Menunggu bukti mitra</span>';
  }

  function renderOrders() {
    const storeFilter = $('#storeFilter').value;
    const statusFilter = $('#adminStatusFilter').value;
    const allVisible = orders.filter(o => !isOfficialOrder(o) || !o.officialHidden);
    const list = allVisible.filter(o =>
      (storeFilter === 'Semua' || o.storeSlug === storeFilter) &&
      (statusFilter === 'Semua' || normalizeStatus(o.status) === statusFilter)
    );
    if (!list.length) {
      $('#adminOrdersBody').innerHTML = '<tr><td colspan="9" class="empty-state">Tidak ada pesanan yang cocok dengan filter.</td></tr>';
      setText('adminOrdersCount', `Menampilkan 0 dari ${allVisible.length} pesanan.`);
      updateAdminDots();
      return;
    }
    $('#adminOrdersBody').innerHTML = list.map(o => `
      <tr>
        <td><strong>${C.escapeHTML(o.id)}</strong></td>
        <td>${C.fmtDate(o.date)}</td>
        <td>${C.escapeHTML(o.storeName || o.storeSlug)} <span class="pill gray" style="margin-left:4px;">${C.escapeHTML(o.storeSlug)}</span></td>
        <td>${C.escapeHTML(o.customerName)}</td>
        <td>${C.escapeHTML(o.productName)}</td>
        <td><strong>${C.fmtIDR(o.total)}</strong></td>
        <td style="color:var(--sage);font-weight:700;">${C.fmtIDR(o.commission || 0)}</td>
        <td>
          ${statusPill(o.status)}
          ${o.paymentProof ? `<div style="margin-top:6px;"><img class="proof-thumb" src="${C.escapeHTML(o.paymentProof)}" alt="Bukti bayar"></div>` : ''}
        </td>
        <td>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${isOfficialOrder(o) ? officialOrderActionHtml(o) : orderActionHtml(o)}
            <button class="cart-remove" data-delete-order="${C.escapeHTML(o.id)}" title="Hapus pesanan" style="margin:0;color:#B85C4A;">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('');
    setText('adminOrdersCount', `Menampilkan ${list.length} dari ${allVisible.length} pesanan · scroll untuk melihat seluruh daftar.`);
    updateAdminDots();
  }

  function officialOrderActionHtml(o) {
    const st = normalizeStatus(o.status);
    if (st === 'Menunggu Pembayaran') {
      return `<button class="btn btn-primary btn-sm" data-upload-proof="${C.escapeHTML(o.id)}">Unggah Bukti Bayar</button>`;
    }
    return orderActionHtml(o);
  }

  function renderOfficialOrders() {
    const statusFilter = $('#officialStatusFilter').value;
    const officialOrders = orders.filter(isOfficialOrder);
    const visible = officialOrders.filter(o => !o.officialHidden &&
      (statusFilter === 'Semua' || normalizeStatus(o.status) === statusFilter));
    if (!visible.length) {
      $('#officialOrdersBody').innerHTML = '<tr><td colspan="8" class="empty-state">Tidak ada pesanan official yang cocok dengan filter.</td></tr>';
      setText('officialOrdersCount', `Menampilkan 0 dari ${officialOrders.filter(o => !o.officialHidden).length} pesanan official.`);
      updateAdminDots();
      return;
    }
    $('#officialOrdersBody').innerHTML = visible.map(o => `
      <tr>
        <td><strong>${C.escapeHTML(o.id)}</strong></td>
        <td>${C.fmtDate(o.date)}</td>
        <td>${C.escapeHTML(o.customerName)}</td>
        <td>${C.fmtDate(o.eventDate)}</td>
        <td>${C.escapeHTML(o.productName)}</td>
        <td><strong>${C.fmtIDR(o.total)}</strong></td>
        <td>
          ${statusPill(o.status)}
          ${o.paymentProof ? `<div style="margin-top:6px;"><img class="proof-thumb" src="${C.escapeHTML(o.paymentProof)}" alt="Bukti bayar"></div>` : ''}
        </td>
        <td>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${officialOrderActionHtml(o)}
            <button class="cart-remove" data-delete-official-order="${C.escapeHTML(o.id)}" title="Hapus dari riwayat (pendapatan tidak berubah)" style="margin:0;color:#B85C4A;">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('');
    setText('officialOrdersCount', `Menampilkan ${visible.length} dari ${officialOrders.filter(o => !o.officialHidden).length} pesanan official · pendapatan total tetap tercatat.`);
    updateAdminDots();
  }

  function openOfficialProofModal(id) {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    openAdminModal(`Unggah Bukti Bayar · ${o.id}`, `
      <p class="ip-hint">Pesanan <strong>${C.escapeHTML(o.customerName)}</strong> &middot; Total <strong>${C.fmtIDR(o.total)}</strong>. Unggah foto transaksi/struk yang diterima dari client via WhatsApp (maks. <strong>500 KB</strong>) untuk melanjutkan verifikasi tim Connvel.</p>
      ${o.paymentProof ? `
        <div class="delivery-box">
          <strong>Bukti terkirim ${o.paymentProofAt ? '· ' + C.fmtDate(o.paymentProofAt) : ''}</strong>
          <img class="proof-img" style="margin-top:10px;" src="${C.escapeHTML(o.paymentProof)}" alt="Bukti bayar">
        </div>` : ''}
      <div class="ip-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-outline btn-sm" data-close-admin-modal>Tutup</button>
        <button type="button" class="btn btn-primary btn-sm" id="pickOfficialProofBtn" data-order-id="${C.escapeHTML(o.id)}">${o.paymentProof ? 'Ganti Foto Struk' : 'Pilih & Unggah Foto Struk'}</button>
      </div>`);
  }

  function openVerifyModal(id) {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    const sender = isOfficialOrder(o)
      ? 'Admin Connvel (konfirmasi WhatsApp client)'
      : `mitra ${C.escapeHTML(o.storeName || o.storeSlug)}`;
    openAdminModal(`Verifikasi Pembayaran · ${o.id}`, `
      <p class="ip-hint">Bukti transaksi dikirim oleh ${sender} untuk pelanggan <strong>${C.escapeHTML(o.customerName)}</strong>.</p>
      <p style="font-size:13px;color:#2B3325;margin:0 0 12px;">Total: <strong>${C.fmtIDR(o.total)}</strong> &middot; Dikirim ${o.paymentProofAt ? C.fmtDate(o.paymentProofAt) : '-'}</p>
      ${o.paymentProof
        ? `<img class="proof-img" src="${C.escapeHTML(o.paymentProof)}" alt="Foto struk transaksi">`
        : '<p class="ip-error">Bukti bayar belum tersedia.</p>'}
      ${o.paymentProofNote ? `<div class="delivery-box"><p>${C.escapeHTML(o.paymentProofNote)}</p></div>` : ''}
      <div class="ip-actions" style="margin-top:18px;">
        <button type="button" class="btn btn-outline btn-sm" data-reject-payment="${C.escapeHTML(o.id)}">Minta Ulang Bukti</button>
        <button type="button" class="btn btn-primary btn-sm" data-confirm-payment="${C.escapeHTML(o.id)}">Lengkap &amp; Sesuai · Tandai Diproses</button>
      </div>`);
  }

  function openDeliveryModal(id) {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    openAdminModal(`Kirim Hasil Pengerjaan · ${o.id}`, `
      <p class="ip-hint">Pesanan <strong>${C.escapeHTML(o.customerName)}</strong> dari ${C.escapeHTML(o.storeName || o.storeSlug)}. Masukkan link undangan &amp; panduan penggunaan untuk edukasi client.</p>
      <form id="deliveryForm" class="mini-form" data-order-id="${C.escapeHTML(o.id)}" novalidate>
        <div class="form-group">
          <label for="deliveryLinkInput">Link Produk / Undangan</label>
          <input type="url" id="deliveryLinkInput" placeholder="https://..." value="${C.escapeHTML(o.deliveryLink || '')}" required>
        </div>
        <div class="form-group">
          <label for="deliveryGuideInput">Panduan Penggunaan (Edukasi Client)</label>
          <textarea id="deliveryGuideInput" rows="5" placeholder="Cara membuka undangan, mengisi RSVP, mengunduh amplop digital, dll." required>${C.escapeHTML(o.usageGuide || '')}</textarea>
        </div>
        <div class="ip-actions">
          <button type="button" class="btn btn-outline btn-sm" data-close-admin-modal>Batal</button>
          <button type="submit" class="btn btn-primary btn-sm">Selesaikan &amp; Kirim ke Client</button>
        </div>
      </form>`);
  }

  function openDeliveryView(id) {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    openAdminModal(`Hasil Pengerjaan · ${o.id}`, `
      <p class="ip-hint">Terkirim ke client <strong>${C.escapeHTML(o.customerName)}</strong> melalui toko ${C.escapeHTML(o.storeName || o.storeSlug)}.</p>
      <div class="delivery-box">
        <strong>Link Produk</strong>
        <p><a href="${C.escapeHTML(o.deliveryLink || '#')}" target="_blank" rel="noopener">${C.escapeHTML(o.deliveryLink || '-')}</a></p>
        <strong>Panduan Penggunaan</strong>
        <p>${C.escapeHTML(o.usageGuide || '-')}</p>
      </div>
      <div class="ip-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-outline btn-sm" data-close-admin-modal>Tutup</button>
      </div>`);
  }

  $('#adminOrdersBody').addEventListener('click', (e) => {
    const upload = e.target.closest('[data-upload-proof]');
    if (upload) { openOfficialProofModal(upload.getAttribute('data-upload-proof')); return; }
    const verify = e.target.closest('[data-verify-order]');
    if (verify) { openVerifyModal(verify.getAttribute('data-verify-order')); return; }
    const deliver = e.target.closest('[data-deliver-order]');
    if (deliver) { openDeliveryModal(deliver.getAttribute('data-deliver-order')); return; }
    const view = e.target.closest('[data-view-delivery]');
    if (view) { openDeliveryView(view.getAttribute('data-view-delivery')); return; }
    const del = e.target.closest('[data-delete-order]');
    if (del) {
      const id = del.getAttribute('data-delete-order');
      const target = orders.find(o => o.id === id);
      if (!target) return;
      if (isOfficialOrder(target)) {
        if (!window.confirm(`Hapus pesanan official ${id} dari riwayat? Total pendapatan Official Store tetap tercatat.`)) return;
        target.officialHidden = true;
        C.saveOrders(orders);
        renderOrders(); renderOfficialOrders(); renderStats();
        C.toast(`Pesanan ${id} dihapus dari riwayat. Total pendapatan official tetap tercatat.`);
        return;
      }
      if (!window.confirm(`Hapus pesanan ${id}? Komisi yang sudah terkonfirmasi tetap tersimpan.`)) return;
      if (target.commissionConfirmed && !C.getCommissionLedger().some(e => e.orderId === target.id)) {
        C.addCommissionEntry({
          orderId: target.id,
          storeSlug: target.storeSlug,
          amount: Number(target.commission || 0),
          confirmedAt: target.paymentConfirmedAt || target.date
        });
      }
      orders = orders.filter(o => o.id !== id);
      C.saveOrders(orders);
      renderOrders(); renderOfficialOrders(); renderStats(); renderCommissions(); renderAffiliates();
      C.toast(`Pesanan ${id} dihapus. Komisi terkonfirmasi tetap tercatat.`);
    }
  });

  $('#officialOrdersBody').addEventListener('click', (e) => {
    const upload = e.target.closest('[data-upload-proof]');
    if (upload) { openOfficialProofModal(upload.getAttribute('data-upload-proof')); return; }
    const verify = e.target.closest('[data-verify-order]');
    if (verify) { openVerifyModal(verify.getAttribute('data-verify-order')); return; }
    const deliver = e.target.closest('[data-deliver-order]');
    if (deliver) { openDeliveryModal(deliver.getAttribute('data-deliver-order')); return; }
    const view = e.target.closest('[data-view-delivery]');
    if (view) { openDeliveryView(view.getAttribute('data-view-delivery')); return; }
    const del = e.target.closest('[data-delete-official-order]');
    if (del) {
      const id = del.getAttribute('data-delete-official-order');
      const o = orders.find(x => x.id === id);
      if (!o || !window.confirm(`Hapus pesanan official ${id} dari riwayat? Total pendapatan Official Store tetap tercatat.`)) return;
      o.officialHidden = true;
      C.saveOrders(orders);
      renderOfficialOrders(); renderStats();
      C.toast(`Pesanan ${id} dihapus dari riwayat. Total pendapatan official tetap tercatat.`);
    }
  });

  $('#adminModalBody').addEventListener('click', async (e) => {
    if (e.target.closest('[data-close-admin-modal]')) { closeAdminModal(); return; }
    const pickProof = e.target.closest('#pickOfficialProofBtn');
    if (pickProof && pickProof.dataset.orderId) {
      const orderId = pickProof.dataset.orderId;
      window.ConnviteImagePicker.open({
        title: 'Unggah Foto Struk Transaksi (Official Store)',
        maxKB: 500,
        aspect: 4 / 3,
        outputWidth: 720,
        onConfirm: (url, meta) => {
          const o = orders.find(x => x.id === orderId);
          if (!o) return;
          o.paymentProof = url;
          o.paymentProofSize = meta.sizeKB;
          o.paymentProofNote = 'Dikirim oleh Admin Connvel (konfirmasi WhatsApp client)';
          o.paymentProofAt = new Date().toISOString().slice(0, 10);
          o.status = 'Menunggu Verifikasi';
          C.saveOrders(orders);
          closeAdminModal(); renderOrders(); renderOfficialOrders();
          C.toast(`Bukti bayar ${o.id} terunggah. Silakan verifikasi pembayaran.`);
        }
      });
      return;
    }
    const confirm = e.target.closest('[data-confirm-payment]');
    if (confirm) {
      const o = orders.find(x => x.id === confirm.getAttribute('data-confirm-payment'));
      if (o) {
        o.status = 'Diproses';
        o.paymentConfirmedAt = new Date().toISOString().slice(0, 10);
        if (!isOfficialOrder(o)) {
          o.commissionConfirmed = true;
          C.addCommissionEntry({
            orderId: o.id,
            storeSlug: o.storeSlug,
            amount: Number(o.commission || 0),
            confirmedAt: o.paymentConfirmedAt
          });
        }
        C.saveOrders(orders);
        closeAdminModal(); renderOrders(); renderOfficialOrders(); renderStats(); renderCommissions();
        C.toast(isOfficialOrder(o)
          ? `Pembayaran ${o.id} dikonfirmasi. Pesanan official siap dikerjakan tim Connvel.`
          : `Pembayaran ${o.id} dikonfirmasi. Komisi ${C.fmtIDR(o.commission || 0)} ditambahkan ke saldo mitra.`);
      }
      return;
    }
    const reject = e.target.closest('[data-reject-payment]');
    if (reject) {
      const o = orders.find(x => x.id === reject.getAttribute('data-reject-payment'));
      if (o) {
        o.status = 'Menunggu Pembayaran';
        delete o.paymentProof; delete o.paymentProofNote; delete o.paymentProofAt;
        delete o.commissionConfirmed;
        if (!isOfficialOrder(o)) C.removeCommissionEntry(o.id);
        C.saveOrders(orders);
        closeAdminModal(); renderOrders(); renderOfficialOrders(); renderStats(); renderCommissions();
        C.toast(isOfficialOrder(o)
          ? `Bukti ${o.id} ditolak. Admin diminta mengunggah ulang bukti dari client.`
          : `Bukti ${o.id} ditolak. Mitra diminta mengirim ulang.`);
      }
    }
  });

  $('#adminModalBody').addEventListener('submit', (e) => {
    const form = e.target.closest('#deliveryForm');
    if (!form) return;
    e.preventDefault();
    const o = orders.find(x => x.id === form.getAttribute('data-order-id'));
    const link = $('#deliveryLinkInput').value.trim();
    const guide = $('#deliveryGuideInput').value.trim();
    if (!o || !link || !guide) { C.toast('Lengkapi link produk dan panduan penggunaan.', 'error'); return; }
    o.deliveryLink = link;
    o.usageGuide = guide;
    o.status = 'Selesai';
    o.completedAt = new Date().toISOString().slice(0, 10);
    C.saveOrders(orders);
    closeAdminModal(); renderOrders(); renderOfficialOrders(); renderStats();
    C.toast(`Link & panduan untuk ${o.id} terkirim ke client.`);
  });

  function updateProdImageThumb() {
    const box = $('#prodImageThumb');
    box.innerHTML = draftImage
      ? `<img src="${C.escapeHTML(draftImage)}" alt="Pratinjau gambar produk">`
      : '<span>Belum ada gambar</span>';
    $('#prodRemoveImage').style.display = draftImage ? 'inline-block' : 'none';
  }

  function renderProductsTable() {
    const q = ($('#adminProdSearch').value || '').toLowerCase().trim();
    const cat = $('#adminProdCategory').value;
    const filtered = products.filter(p =>
      (cat === 'Semua' || p.category === cat) &&
      (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    );
    $('#adminProductsBody').innerHTML = filtered.length
      ? filtered.map(p => `
        <tr>
          <td>${p.image
            ? `<img class="admin-prod-img" src="${C.escapeHTML(p.image)}" alt="${C.escapeHTML(p.name)}">`
            : `<div class="admin-prod-img-fallback">${C.escapeHTML(p.name.slice(0, 1))}</div>`}</td>
          <td><strong>${C.escapeHTML(p.name)}</strong> <span class="pill gray" style="margin-left:4px;">${C.escapeHTML(p.badge || 'Tema')}</span>${p.premiumEnabled !== false && Number(p.premiumPrice) > 0 ? ' <span class="pill green" style="margin-left:4px;">Premium</span>' : ''}</td>
          <td>${C.escapeHTML(p.category)}</td>
          <td>${C.fmtIDR(p.price)}</td>
          <td>${p.sold || 0}</td>
          <td>
            <button class="btn btn-outline btn-sm" data-edit-product="${C.escapeHTML(p.id)}">Edit</button>
            <button class="btn btn-sm" style="color:#B85C4A;padding:8px 10px;" data-delete-product="${C.escapeHTML(p.id)}">Hapus</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="6" class="empty-state">Tidak ada produk yang cocok.</td></tr>';
    setText('adminProdCount', `Menampilkan ${filtered.length} dari ${products.length} produk · scroll untuk melihat seluruh daftar.`);
    updateAdminDots();
  }

  $('#adminProdSearch').addEventListener('input', renderProductsTable);
  $('#adminProdCategory').addEventListener('change', renderProductsTable);

  $('#prodUploadBtn').addEventListener('click', () => {
    window.ConnviteImagePicker.open({
      title: 'Unggah Gambar Produk',
      maxKB: 500,
      aspect: 4 / 5,
      outputWidth: 640,
      onConfirm: (url) => {
        draftImage = url;
        updateProdImageThumb();
        C.toast('Gambar produk berhasil dipotong & dikonfirmasi.');
      }
    });
  });
  $('#prodRemoveImage').addEventListener('click', () => {
    draftImage = null;
    updateProdImageThumb();
  });

  const PREMIUM_FIELDS = ['#prodPremiumAdd', '#prodPremiumPrice', '#prodPremiumCommission'];

  function syncPremiumUI() {
    const enabled = $('#prodPremiumEnabled').checked;
    const price = Number($('#prodPrice').value) || 0;
    const add = Math.max(0, Number($('#prodPremiumAdd').value) || 0);
    const pct = Math.max(0, Math.min(100, Number($('#prodPremiumCommission').value) || 0));
    const premiumPrice = price + add;
    $('#premiumBox').classList.toggle('active', enabled);
    PREMIUM_FIELDS.forEach(s => { $(s).disabled = !enabled; });
    if (enabled) {
      $('#prodPremiumPrice').value = premiumPrice || '';
      setText('premiumSummary', `Harga paket: ${C.fmtIDR(premiumPrice)} (${C.fmtIDR(price)} + ${C.fmtIDR(add)}) · Komisi tambahan: ${C.fmtIDR(Math.round(add * pct / 100))}`);
    } else {
      $('#prodPremiumPrice').value = '';
      setText('premiumSummary', 'Tidak ada paket premium');
    }
  }

  $('#prodPremiumEnabled').addEventListener('change', syncPremiumUI);
  ['#prodPrice', '#prodPremiumAdd', '#prodPremiumCommission'].forEach(s => {
    $(s).addEventListener('input', syncPremiumUI);
  });
  $('#prodPremiumPrice').addEventListener('input', () => {
    const price = Number($('#prodPrice').value) || 0;
    const target = Math.max(0, Number($('#prodPremiumPrice').value) || 0);
    $('#prodPremiumAdd').value = Math.max(0, target - price) || '';
    syncPremiumUI();
  });

  function resetProductForm() {
    editingProductId = null;
    draftImage = null;
    $('#productForm').reset();
    $('#productFormTitle').textContent = 'Tambah Produk';
    updateProdImageThumb();
    syncPremiumUI();
  }

  const normalizePreviewUrl = (raw) => {
    let value = String(raw || '').trim();
    if (!value) return '';
    if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol)) return null;
      return parsed.href;
    } catch { return null; }
  };

  function editProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    editingProductId = id;
    draftImage = p.image || null;
    $('#prodId').value = p.id;
    $('#prodName').value = p.name;
    $('#prodCategory').value = p.category;
    $('#prodPrice').value = p.price;
    $('#prodOriginal').value = p.originalPrice || '';
    $('#prodBadge').value = p.badge || 'Baru';
    $('#prodDesc').value = p.description || '';
    $('#prodRegularFeatures').value = (p.regularFeatures || p.features || []).join('\n');
    $('#prodPremiumFeatures').value = (p.premiumFeatures || []).join('\n');
    $('#prodPreviewUrl').value = p.previewUrl || '';
    const hasPremium = p.premiumEnabled !== false && Number(p.premiumPrice) > 0;
    $('#prodPremiumEnabled').checked = hasPremium;
    $('#prodPremiumAdd').value = hasPremium
      ? (p.premiumAdd != null ? p.premiumAdd : Math.max(0, Number(p.premiumPrice) - Number(p.price)) || '')
      : '';
    $('#prodPremiumCommission').value = hasPremium && p.premiumCommissionPct != null ? p.premiumCommissionPct : '';
    syncPremiumUI();
    $('#productFormTitle').textContent = 'Edit Produk';
    updateProdImageThumb();
    document.getElementById('tab-products').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('#productForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#prodName').value.trim();
    const price = Number($('#prodPrice').value);
    const original = Number($('#prodOriginal').value) || Math.round(price * 1.3);
    if (!name || !price) { C.toast('Lengkapi nama dan harga produk.', 'error'); return; }
    const previewUrl = normalizePreviewUrl($('#prodPreviewUrl').value);
    if (previewUrl === null) { C.toast('Link preview tidak valid. Gunakan alamat https://...', 'error'); return; }
    const premiumEnabled = $('#prodPremiumEnabled').checked;
    const premiumAdd = premiumEnabled ? Math.max(0, Number($('#prodPremiumAdd').value) || 0) : 0;
    const premiumPrice = premiumEnabled ? price + premiumAdd : null;
    const premiumCommissionPct = premiumEnabled
      ? Math.max(0, Math.min(100, Number($('#prodPremiumCommission').value) || 0)) : 0;
    if (premiumEnabled && premiumAdd <= 0) { C.toast('Isi tambahan harga premium lebih dari Rp0.', 'error'); return; }
    const regularFeatures = $('#prodRegularFeatures').value.split('\n').map(s => s.trim()).filter(Boolean);
    const premiumFeatures = $('#prodPremiumFeatures').value.split('\n').map(s => s.trim()).filter(Boolean);
    const data = {
      name,
      category: $('#prodCategory').value,
      price,
      premiumEnabled,
      premiumPrice,
      premiumAdd,
      premiumCommissionPct,
      originalPrice: Math.max(original, price),
      badge: $('#prodBadge').value,
      description: $('#prodDesc').value.trim() || `Tema undangan digital ${name} dari Connvel.`,
      previewUrl,
      image: draftImage,
      rating: 4.8,
      sold: 0,
      features: regularFeatures.length
        ? regularFeatures
        : ['RSVP & Buku Tamu', 'Amplop Digital', 'Galeri Foto', 'Musik Latar', 'Custom Nama Tamu'],
      regularFeatures,
      premiumFeatures,
      previewTone: ['sage', 'peach', 'olive', 'terra', 'mint', 'coral', 'cream', 'leaf'][products.length % 8]
    };
    if (editingProductId) {
      const idx = products.findIndex(p => p.id === editingProductId);
      if (idx !== -1) products[idx] = { ...products[idx], ...data };
      C.toast('Produk berhasil diperbarui (simulasi).');
    } else {
      products.unshift({ id: 'p' + Date.now(), ...data });
      C.toast('Produk baru berhasil ditambahkan (simulasi).');
    }
    C.saveProductsLS(products);
    renderProductsTable();
    resetProductForm();
  });

  $('#prodCancel').addEventListener('click', resetProductForm);

  $('#adminProductsBody').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit-product]');
    if (edit) { editProduct(edit.getAttribute('data-edit-product')); return; }
    const del = e.target.closest('[data-delete-product]');
    if (del) {
      const id = del.getAttribute('data-delete-product');
      products = products.filter(p => p.id !== id);
      C.saveProductsLS(products);
      renderProductsTable();
      if (editingProductId === id) resetProductForm();
      C.toast('Produk dihapus (simulasi).');
    }
  });

  function loadMessages() {
    try { return JSON.parse(localStorage.getItem('connvite_messages') || '[]'); }
    catch { return []; }
  }
  function loadNewsletters() {
    try { return JSON.parse(localStorage.getItem('connvite_newsletter') || '[]'); }
    catch { return []; }
  }
  function saveNewsletters(list) { localStorage.setItem('connvite_newsletter', JSON.stringify(list)); }

  function renderMessages() {
    if (!messages.length) {
      $('#adminMessagesBody').innerHTML = '<tr><td colspan="8" class="empty-state">Belum ada pesan masuk.</td></tr>';
    } else {
      $('#adminMessagesBody').innerHTML = messages.map(m => `
        <tr>
          <td><strong>${C.escapeHTML(m.id)}</strong></td>
          <td>${C.fmtDate(m.date)}</td>
          <td>${C.escapeHTML(m.name)}</td>
          <td>${C.escapeHTML(m.whatsapp)}</td>
          <td>${C.escapeHTML(m.email || '-')}</td>
          <td style="min-width:220px;white-space:normal;">${C.escapeHTML(m.message)}</td>
          <td><span class="pill ${m.status === 'Baru' ? 'orange' : 'green'}">${C.escapeHTML(m.status || 'Baru')}</span></td>
          <td><button class="cart-remove" data-delete-message="${C.escapeHTML(m.id)}" style="margin:0;color:#B85C4A;">Hapus</button></td>
        </tr>
      `).join('');
    }
    setText('adminMessagesCount', `Total ${messages.length} pesan masuk.`);
    updateAdminDots();
  }

  function renderNewsletters() {
    if (!newsletters.length) {
      $('#adminNewsletterBody').innerHTML = '<tr><td colspan="6" class="empty-state">Belum ada email pendaftar kabar terbaru.</td></tr>';
    } else {
      $('#adminNewsletterBody').innerHTML = newsletters.map(n => `
        <tr>
          <td><strong>${C.escapeHTML(n.id || '-')}</strong></td>
          <td>${C.fmtDate(n.date)}</td>
          <td style="font-weight:600;color:#2B3325;">${C.escapeHTML(n.email || '-')}</td>
          <td>${C.escapeHTML(n.storeName || n.source || 'Store')}</td>
          <td><span class="pill ${n.status === 'Baru' ? 'orange' : 'green'}">${C.escapeHTML(n.status || 'Baru')}</span></td>
          <td><button class="cart-remove" data-delete-newsletter="${C.escapeHTML(n.id || '')}" style="margin:0;color:#B85C4A;">Hapus</button></td>
        </tr>
      `).join('');
    }
    setText('adminNewsletterCount', `Total ${newsletters.length} email pendaftar kabar terbaru.`);
    updateAdminDots();
  }

  function syncMsgSwitchUI() {
    const btns = $$('.msg-switch-btn[data-msg-view]');
    btns.forEach(btn => {
      const active = btn.getAttribute('data-msg-view') === activeMsgView;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const indicator = $('#msgSwitchIndicator');
    const activeBtn = btns.find(b => b.classList.contains('active'));
    if (indicator && activeBtn) {
      indicator.style.width = activeBtn.offsetWidth + 'px';
      indicator.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
    }
    $('#msgSlideMessages').classList.toggle('active', activeMsgView === 'messages');
    $('#msgSlideNewsletter').classList.toggle('active', activeMsgView === 'newsletter');
  }

  $$('.msg-switch-btn[data-msg-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeMsgView = btn.getAttribute('data-msg-view');
      syncMsgSwitchUI();
    });
  });
  window.addEventListener('resize', () => { if ($('#msgSwitch')) syncMsgSwitchUI(); });

  $('#adminMessagesBody').addEventListener('click', (e) => {
    const del = e.target.closest('[data-delete-message]');
    if (!del) return;
    const id = del.getAttribute('data-delete-message');
    if (!window.confirm(`Hapus pesan ${id}?`)) return;
    messages = messages.filter(m => m.id !== id);
    localStorage.setItem('connvite_messages', JSON.stringify(messages));
    renderMessages();
    C.toast(`Pesan ${id} dihapus.`);
  });

  $('#adminNewsletterBody').addEventListener('click', (e) => {
    const del = e.target.closest('[data-delete-newsletter]');
    if (!del) return;
    const id = del.getAttribute('data-delete-newsletter');
    const n = newsletters.find(x => x.id === id);
    if (!n || !window.confirm(`Hapus email ${n.email} dari daftar kabar terbaru?`)) return;
    newsletters = newsletters.filter(x => x.id !== id);
    saveNewsletters(newsletters);
    renderNewsletters();
    C.toast('Email berhasil dihapus dari daftar kabar terbaru.');
  });

  const closeAffForm = () => $('#affFormModal').classList.remove('open');
  $('#affFormClose').addEventListener('click', closeAffForm);
  $('#affFormCancel').addEventListener('click', closeAffForm);
  $('#affFormModal').addEventListener('click', (e) => { if (e.target === $('#affFormModal')) closeAffForm(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#affFormModal').classList.contains('open')) closeAffForm();
  });

  const slugify = (s) => String(s || '').toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

  async function openAffForm(id = null, fromApproval = false, reg = null) {
    pendingRegId = reg ? reg.id : null;
    const aff = id ? affiliates.find(a => a.id === id) : null;
    const user = aff ? await window.ConnviteAuth.findAffiliateUser(aff.slug) : null;
    setText('affFormTitle', reg
      ? `Setujui Pendaftaran · ${reg.store}`
      : aff ? (fromApproval ? 'Setujui & Aktifkan Mitra' : 'Edit Akun Mitra') : 'Daftarkan Mitra Baru');
    $('#affEditId').value = aff ? aff.id : '';
    $('#affStoreName').value = reg ? reg.store : (aff ? aff.name : '');
    $('#affOwner').value = reg ? reg.name : (aff ? aff.owner : '');
    $('#affSlug').value = reg ? reg.slug : (aff ? aff.slug : '');
    $('#affRate').value = aff ? String(Math.round((aff.commissionRate != null ? aff.commissionRate : 0.09) * 1000) / 10) : '9';
    $('#affUsername').value = reg ? '' : (user ? (user.username || user.email || '') : '');
    $('#affPassword').value = reg ? '' : (user ? (user.password || '') : '');
    updateAffLinkPreview();
    $('#affFormModal').classList.add('open');
  }

  function updateAffLinkPreview() {
    const slug = slugify($('#affSlug').value);
    setText('affLinkPreview', `/store/${slug || '-'}  ·  ${window.location.protocol}//${window.location.host}/store/${slug || '-'}`);
  }
  $('#affSlug').addEventListener('input', updateAffLinkPreview);
  $('#affStoreName').addEventListener('input', (e) => {
    if (!$('#affEditId').value) { $('#affSlug').value = slugify(e.target.value); updateAffLinkPreview(); }
  });
  $('#openAffFormBtn').addEventListener('click', () => openAffForm());

  $('#affForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#affStoreName').value.trim();
    const owner = $('#affOwner').value.trim();
    const slug = slugify($('#affSlug').value);
    const username = $('#affUsername').value.trim();
    const password = $('#affPassword').value;
    const ratePct = Math.max(0, Math.min(100, Number($('#affRate').value) || 0));
    const rate = ratePct / 100;
    if (!name || !owner || !slug || !username || password.length < 6) {
      C.toast('Lengkapi nama toko, pemilik, slug, username & password (min. 6 karakter).', 'error');
      return;
    }
    if (slug === 'officialstore' || affiliates.some(a => a.slug === slug && a.id !== $('#affEditId').value)) {
      C.toast('Slug sudah digunakan. Pilih slug lain.', 'error');
      return;
    }
    const editId = $('#affEditId').value;
    let aff = editId ? affiliates.find(a => a.id === editId) : null;
    if (aff) {
      aff.name = name;
      aff.owner = owner;
      aff.slug = slug;
      aff.commissionRate = rate;
      aff.status = 'active';
    } else {
      aff = {
        id: 'a' + Date.now(), name, owner, slug, status: 'active', commissionRate: rate,
        totalClicks: 0, payoutStatus: 'Siap Cair', joined: new Date().toISOString().slice(0, 10)
      };
      affiliates.push(aff);
    }
    const cred = {
      id: `u-aff-${slug}`,
      name: owner,
      username,
      email: username.includes('@') ? username : `${username}@connvite.local`,
      password,
      role: 'affiliate',
      slug
    };
    window.ConnviteAuth.saveAffiliateUser(cred);
    affiliateCreds[slug] = cred;
    aff.username = username;
    aff.password = password;
    C.saveAffiliatesLS(affiliates);
    if (pendingRegId) {
      registrations = registrations.filter(r => r.id !== pendingRegId);
      saveRegistrations(registrations);
      pendingRegId = null;
      renderRegistrations();
    }
    syncAffiliateSlugs();
    closeAffForm();
    renderAffiliates();
    renderStoreFilter();
    renderStats();
    C.toast(`Mitra ${name} aktif. Login: ${username} / ${password}`);
  });

  const REGISTRATIONS_KEY = 'connvite_affiliate_registrations';
  const loadRegistrations = () => {
    try {
      const v = JSON.parse(localStorage.getItem(REGISTRATIONS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const saveRegistrations = (list) => localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(list));

  function renderRegistrations() {
    const body = $('#affRegistrationsBody');
    setText('affRegistrationsCount', registrations.length
      ? `Ada ${registrations.length} pendaftaran masuk yang menunggu tindakan.`
      : 'Belum ada pendaftaran baru.');
    if (!registrations.length) {
      body.innerHTML = '<tr><td colspan="7" class="empty-state">Belum ada pendaftaran masuk.</td></tr>';
      return;
    }
    body.innerHTML = registrations.map(r => `
      <tr>
        <td>${C.fmtDate((r.createdAt || '').slice(0, 10))}</td>
        <td><strong>${C.escapeHTML(r.name)}</strong></td>
        <td>${C.escapeHTML(r.store)}</td>
        <td><code style="font-size:12px;">/store/${C.escapeHTML(r.slug)}</code></td>
        <td>${C.escapeHTML(r.phone || '-')}</td>
        <td>${C.escapeHTML(r.email || '-')}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-approve-reg="${C.escapeHTML(r.id)}">Setujui &amp; Buat Mitra</button>
            <button class="cart-remove" data-delete-reg="${C.escapeHTML(r.id)}" style="margin:0;color:#B85C4A;">Tolak</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  $('#affRegistrationsBody').addEventListener('click', (e) => {
    const approve = e.target.closest('[data-approve-reg]');
    if (approve) {
      const r = registrations.find(x => x.id === approve.getAttribute('data-approve-reg'));
      if (r) openAffForm(null, true, r);
      return;
    }
    const del = e.target.closest('[data-delete-reg]');
    if (!del) return;
    const id = del.getAttribute('data-delete-reg');
    const r = registrations.find(x => x.id === id);
    if (!r || !window.confirm(`Tolak pendaftaran dari ${r.name} (${r.store})?`)) return;
    registrations = registrations.filter(x => x.id !== id);
    saveRegistrations(registrations);
    renderRegistrations();
    C.toast(`Pendaftaran ${r.store} ditolak.`);
  });

  function renderAffiliates() {
    $('#adminAffiliatesBody').innerHTML = affiliates.map(a => {
      const trans = orders.filter(o => o.storeSlug === a.slug);
      const comm = C.confirmedCommissions(orders, a.slug);
      const link = `${window.location.protocol}//${window.location.host}/store/${a.slug}`;
      const isActive = a.status === 'active';
      const u = affiliateCreds[a.slug];
      if (u && !a.username) { a.username = u.username || u.email; a.password = u.password; }
      const cred = (a.username || u)
        ? `<div class="cred-box"><code>user: ${C.escapeHTML(a.username || u.username || u.email)}</code><code>pass: ${C.escapeHTML(a.password || u.password || '-')}</code></div>`
        : '<span style="font-size:11px;color:#9AA096;">Belum dibuat</span>';
      return `
        <tr>
          <td><strong>${C.escapeHTML(a.name)}</strong></td>
          <td>${C.escapeHTML(a.owner)}</td>
          <td>
            <div><code style="font-size:12px;">/store/${C.escapeHTML(a.slug)}</code></div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:6px;">
              <button class="cart-remove" style="color:var(--sage);margin:0;" data-copy="${C.escapeHTML(link)}">Copy</button>
              <a style="font-size:11px;color:#A0604A;font-weight:600;" href="/store/${C.escapeHTML(a.slug)}" target="_blank">Buka</a>
            </div>
          </td>
          <td>
            ${cred}
            <button class="cart-remove" style="color:var(--sage);margin:6px 0 0;" data-edit-aff="${C.escapeHTML(a.id)}">Edit Akun</button>
          </td>
          <td><strong>${trans.length}</strong> transaksi</td>
          <td style="color:var(--sage);font-weight:700;">${C.fmtIDR(comm)}</td>
          <td>${isActive ? '<span class="pill green">Aktif</span>' : a.status === 'pending' ? '<span class="pill orange">Menunggu Persetujuan</span>' : '<span class="pill gray">Nonaktif</span>'}</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm ${isActive ? 'btn-outline' : 'btn-primary'}" data-toggle-aff="${C.escapeHTML(a.id)}">
                ${isActive ? 'Nonaktifkan' : a.status === 'pending' ? 'Setujui & Buat Akun' : 'Aktifkan'}
              </button>
              <button class="cart-remove" data-delete-aff="${C.escapeHTML(a.id)}" style="margin:0;color:#B85C4A;">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
    updateAdminDots();
  }

  $('#adminAffiliatesBody').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit-aff]');
    if (edit) { openAffForm(edit.getAttribute('data-edit-aff')); return; }
    const delAff = e.target.closest('[data-delete-aff]');
    if (delAff) {
      const id = delAff.getAttribute('data-delete-aff');
      const aff = affiliates.find(a => a.id === id);
      if (!aff || !window.confirm(`Hapus mitra ${aff.name} beserta akun login & slug tokonya?`)) return;
      window.ConnviteAuth.removeAffiliateUser(aff.slug);
      affiliates = affiliates.filter(a => a.id !== id);
      delete affiliateCreds[aff.slug];
      C.saveAffiliatesLS(affiliates);
      syncAffiliateSlugs();
      renderAffiliates(); renderStoreFilter(); renderStats(); renderCommissions();
      C.toast(`Mitra ${aff.name} dihapus.`);
      return;
    }
    const btn = e.target.closest('[data-toggle-aff]');
    if (!btn) return;
    const id = btn.getAttribute('data-toggle-aff');
    const aff = affiliates.find(a => a.id === id);
    if (!aff) return;
    if (aff.status === 'pending') {
      openAffForm(id, true);
      return;
    }
    aff.status = aff.status === 'active' ? 'inactive' : 'active';
    C.saveAffiliatesLS(affiliates);
    syncAffiliateSlugs();
    renderAffiliates();
    renderStoreFilter();
    renderStats();
    C.toast(`Status ${aff.name} diubah menjadi ${aff.status === 'active' ? 'Aktif' : 'Nonaktif'} (simulasi).`);
  });

  function renderCommissions() {
    $('#adminCommissionBody').innerHTML = affiliates.length
      ? affiliates.map(a => {
        const s = commissionSummary(a.slug);
        return `
          <tr>
            <td><strong>${C.escapeHTML(a.name)}</strong> <span class="pill gray" style="margin-left:4px;">${C.escapeHTML(a.slug)}</span></td>
            <td style="color:var(--sage);font-weight:700;">${C.fmtIDR(s.confirmed)}</td>
            <td>${C.fmtIDR(s.paid)}</td>
            <td>${C.fmtIDR(s.pending)}</td>
            <td><strong>${C.fmtIDR(s.available)}</strong></td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="5" class="empty-state">Belum ada affiliate terdaftar.</td></tr>';

    const visibleWithdrawals = withdrawals.filter(w => !w.adminHidden);
    $('#adminWithdrawalsBody').innerHTML = visibleWithdrawals.length
      ? visibleWithdrawals.map(w => {
        const aff = affiliates.find(a => a.slug === w.storeSlug);
        const cls = w.status === 'Dibayar' ? 'green' : w.status === 'Ditolak' ? 'gray' : 'orange';
        const detail = w.method === 'COD'
          ? `COD · ${C.escapeHTML(w.codNote || '-')}`
          : `${C.escapeHTML(w.accountName || '-')} · ${C.escapeHTML(w.bank || '-')} · ${C.escapeHTML(w.accountNumber || '-')}`;
        return `
          <tr>
            <td><strong>${C.escapeHTML(w.id)}</strong></td>
            <td>${C.fmtDate(w.date)}</td>
            <td>${C.escapeHTML(aff ? aff.name : w.storeSlug)}</td>
            <td>${C.escapeHTML(w.method)}</td>
            <td style="min-width:200px;white-space:normal;font-size:12px;">${detail}</td>
            <td><strong>${C.fmtIDR(w.amount)}</strong></td>
            <td><span class="pill ${cls}">${C.escapeHTML(w.status)}</span></td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${w.status === 'Menunggu'
                  ? `<button class="btn btn-primary btn-sm" data-confirm-withdrawal="${C.escapeHTML(w.id)}">Konfirmasi</button>
                     <button class="btn btn-outline btn-sm" data-reject-withdrawal="${C.escapeHTML(w.id)}">Tolak</button>`
                  : ''}
                <button class="cart-remove" data-delete-withdrawal="${C.escapeHTML(w.id)}" style="margin:0;color:#B85C4A;">Hapus</button>
              </div>
            </td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="8" class="empty-state">Belum ada pengajuan penarikan.</td></tr>';
    setText('adminWithdrawalsCount', `Total ${visibleWithdrawals.length} pengajuan penarikan.`);
    updateAdminDots();
  }

  $('#adminWithdrawalsBody').addEventListener('click', (e) => {
    const confirm = e.target.closest('[data-confirm-withdrawal]');
    if (confirm) {
      const w = withdrawals.find(x => x.id === confirm.getAttribute('data-confirm-withdrawal'));
      if (w) {
        w.status = 'Dibayar';
        w.processedAt = new Date().toISOString().slice(0, 10);
        C.saveWithdrawals(withdrawals);
        renderCommissions(); renderStats();
        C.toast(`Penarikan ${w.id} dikonfirmasi & dibayar.`);
      }
      return;
    }
    const reject = e.target.closest('[data-reject-withdrawal]');
    if (reject) {
      const w = withdrawals.find(x => x.id === reject.getAttribute('data-reject-withdrawal'));
      if (w) {
        w.status = 'Ditolak';
        w.processedAt = new Date().toISOString().slice(0, 10);
        C.saveWithdrawals(withdrawals);
        renderCommissions(); renderStats();
        C.toast(`Penarikan ${w.id} ditolak. Saldo dikembalikan.`);
      }
      return;
    }
    const del = e.target.closest('[data-delete-withdrawal]');
    if (del) {
      const id = del.getAttribute('data-delete-withdrawal');
      const w = withdrawals.find(x => x.id === id);
      if (!w || !window.confirm(`Hapus pengajuan penarikan ${id}? Riwayat affiliate tetap tersimpan hingga reset tanggal 01 dan saldo tidak dikembalikan.`)) return;
      w.status = 'Dihapus Admin';
      w.adminHidden = true;
      w.processedAt = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      C.saveWithdrawals(withdrawals);
      renderCommissions(); renderStats();
      C.toast(`Pengajuan ${id} dihapus dari daftar admin; saldo tidak bertambah.`);
    }
  });

  let activeAdminTab = 'summary';
  const adminNavSignals = () => {
    let regs = [];
    try { regs = JSON.parse(localStorage.getItem('connvite_affiliate_registrations') || '[]'); } catch {}
    return {
      summary: orders.filter(o => !isOfficialOrder(o) || !o.officialHidden).map(o => `${o.id}:${o.status}:${o.paymentProof || ''}:${o.commissionConfirmed ? 1 : 0}:${o.deliveryLink || ''}`).join('|'),
      official: orders.filter(o => isOfficialOrder(o) && !o.officialHidden).map(o => `${o.id}:${o.status}:${o.paymentProof || ''}:${o.deliveryLink || ''}`).join('|'),
      products: products.map(p => `${p.id}:${p.name}:${p.price}:${p.premiumPrice || ''}:${p.image || ''}:${p.previewUrl || ''}:${p.premiumAdd || ''}:${p.premiumCommissionPct || ''}:${(p.regularFeatures || []).join(',')}:${(p.premiumFeatures || []).join(',')}`).join('|'),
      affiliates: affiliates.map(a => `${a.id}:${a.status}:${a.commissionRate}`).join('|') + '#' + regs.map(r => r.id || r.name || '').join(',') + '#' + C.getCommissionLedger().map(e => `${e.orderId}:${e.amount}`).join(','),
      commissions: withdrawals.filter(w => !w.adminHidden).map(w => `${w.id}:${w.status}`).join('|') + '#' + C.getCommissionLedger().map(e => e.orderId).join(','),
      messages: messages.map(m => `${m.id}:${m.status || 'Baru'}`).join('|') + '::' + newsletters.map(n => `${n.id}:${n.email}`).join('|'),
      settings: `${window.ConnviteAuth.getSession('connvel')?.username || ''}:${window.ConnviteAuth.getSession('connvel')?.email || ''}`
    };
  };
  const updateAdminDots = (markActive = false) => C.syncNavDots('admin', adminNavSignals(), activeAdminTab, markActive);

  $('#adminWaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const num = C.saveAdminWhatsapp($('#adminWaInput').value);
    refreshAdminWa();
    C.toast(num ? 'Nomor WhatsApp Admin Utama tersimpan.' : 'Nomor WhatsApp dikosongkan.');
  });
  function refreshAdminWa() {
    const num = C.getAdminWhatsapp();
    $('#adminWaInput').value = num;
    setText('adminWaStatus', num
      ? `Aktif · konfirmasi Official Store akan diarahkan ke WhatsApp ${num}.`
      : 'Belum diatur · atur nomor agar client Official Store bisa langsung menghubungi admin via WhatsApp.');
  }

  async function refreshAdminAccountInfo() {
    const data = await window.ConnviteAuth.loadUsers();
    const session = window.ConnviteAuth.getSession('connvel');
    const user = (data.connvel || []).find(u => session && (u.id === session.id || u.username === session.username || u.email === session.email));
    const infoEl = document.getElementById('adminAccountInfo');
    if (infoEl) {
      infoEl.innerHTML = user
        ? `Akun saat ini: <strong>${C.escapeHTML(user.name || '')}</strong> · username <strong>${C.escapeHTML(user.username || '-')}</strong> · email <strong>${C.escapeHTML(user.email || '-')}</strong>`
        : '';
    }
  }

  $('#adminAccountForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const current = $('#adminCurrentPassword').value;
    const username = $('#adminNewUsername').value.trim();
    const next = $('#adminNewPassword').value;
    const confirm = $('#adminConfirmPassword').value;
    const status = $('#adminAccountStatus');
    setText('adminAccountStatus', '');
    if (next !== confirm) {
      setText('adminAccountStatus', 'Konfirmasi kata sandi baru tidak sesuai.');
      C.toast('Konfirmasi kata sandi baru tidak sesuai.', 'error');
      return;
    }
    try {
      await window.ConnviteAuth.updateAdminAccount(current, { username, password: next });
      $('#adminAccountForm').reset();
      await refreshAdminAccountInfo();
      setText('adminAccountStatus', 'Perubahan akun berhasil disimpan.');
      C.toast('Akun Admin Utama berhasil diperbarui.');
    } catch (err) {
      setText('adminAccountStatus', err.message || 'Gagal memperbarui akun.');
      C.toast(err.message || 'Gagal memperbarui akun.', 'error');
    }
  });

  const switchTab = (tab) => {
    activeAdminTab = tab;
    const shellEl = document.getElementById('dashboardShell');
    if (shellEl) shellEl.classList.toggle('dash-shell-compact', tab !== 'summary');
    $$('[data-tab]').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
    if (tab === 'messages') syncMsgSwitchUI();
    updateAdminDots(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.getAttribute('data-tab'))));
  $('#storeFilter').addEventListener('change', renderOrders);
  $('#adminStatusFilter').addEventListener('change', renderOrders);

  C.bindCopyButtons();

  async function init() {
    window.ConnviteAuth.bindGate('connvel');
    [affiliates, products, orders] = await Promise.all([
      C.loadAffiliates(),
      C.loadProducts(),
      C.seedOrders()
    ]);
    let changed = false;
    orders.forEach(o => {
      const normalized = normalizeStatus(o.status);
      if (o.status !== normalized) { o.status = normalized; changed = true; }
    });
    if (changed) C.saveOrders(orders);
    const userData = await window.ConnviteAuth.loadUsers();
    affiliateCreds = {};
    (userData.affiliate || []).forEach(u => { affiliateCreds[u.slug] = u; });
    messages = loadMessages();
    newsletters = loadNewsletters();
    withdrawals = C.getWithdrawals();
    registrations = loadRegistrations();
    renderStats();
    renderStoreFilter();
    renderOrders();
    renderOfficialOrders();
    renderProductsTable();
    renderRegistrations();
    renderAffiliates();
    renderCommissions();
    renderMessages();
    renderNewsletters();
    syncMsgSwitchUI();
    syncAffiliateSlugs();
    refreshAdminWa();
    refreshAdminAccountInfo();
    updateAdminDots(true);
  }

  window.addEventListener('connvite:sync', async () => {
    affiliates = await C.loadAffiliates();
    products = await C.loadProducts();
    orders = C.getOrders() || [];
    messages = loadMessages();
    newsletters = loadNewsletters();
    withdrawals = C.getWithdrawals();
    registrations = loadRegistrations();
    const userData = await window.ConnviteAuth.loadUsers();
    affiliateCreds = {};
    (userData.affiliate || []).forEach(u => { affiliateCreds[u.slug] = u; });
    renderStats();
    renderStoreFilter();
    renderOrders();
    renderOfficialOrders();
    renderProductsTable();
    renderRegistrations();
    renderAffiliates();
    renderCommissions();
    renderMessages();
    renderNewsletters();
    syncMsgSwitchUI();
    syncAffiliateSlugs();
    refreshAdminWa();
    refreshAdminAccountInfo();
    updateAdminDots();
  });

  window.addEventListener('storage', (e) => {
    if (e.key === REGISTRATIONS_KEY) {
      registrations = loadRegistrations();
      renderRegistrations();
    }
    if (e.key === 'connvite_messages') {
      messages = loadMessages();
      renderMessages();
    }
    if (e.key === 'connvite_newsletter') {
      newsletters = loadNewsletters();
      renderNewsletters();
    }
  });

  let lastAdminWibPeriod = C.currentWibPeriod();
  setInterval(() => {
    const period = C.currentWibPeriod();
    if (period !== lastAdminWibPeriod) {
      lastAdminWibPeriod = period;
      withdrawals = C.getWithdrawals();
      renderStats(); renderCommissions();
    }
  }, 60000);

  init().catch(err => {
    console.error(err);
    C.toast('Gagal memuat dashboard Connvel.', 'error');
  });
})();
