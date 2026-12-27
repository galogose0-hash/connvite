(() => {
  const C = window.Connvite;
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  let affiliates = [];
  let products = [];
  let orders = [];
  let withdrawals = [];
  let current = null;
  let proofOrderId = null;

  const normalizeStatus = (s) => s === 'Menunggu' ? 'Menunggu Pembayaran' : (s || 'Menunggu Pembayaran');
  const statusPill = (s) => {
    const v = normalizeStatus(s);
    const cls = v === 'Selesai' ? 'green' : v === 'Diproses' ? 'orange' : v === 'Menunggu Verifikasi' ? 'blue' : 'gray';
    return `<span class="pill ${cls}">${C.escapeHTML(v)}</span>`;
  };
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  const payoutStatus = (s) => {
    if (s.pending > 0) return 'Menunggu Konfirmasi';
    if (s.available >= 10000) return 'Siap Cair';
    return 'Belum Siap Cair';
  };

  const renderStats = () => {
    const mine = orders.filter(o => o.storeSlug === current.slug && !o.affHidden);
    const completedCount = orders.filter(o => o.storeSlug === current.slug
      && normalizeStatus(o.status) === 'Selesai' && o.deliveryLink).length;
    const totalCommission = C.confirmedCommissions(orders, current.slug);
    setText('statCompleted', completedCount);
    setText('statOrders', mine.length);
    setText('statCommission', C.fmtIDR(totalCommission));
    setText('statPayout', payoutStatus(withdrawSummary()));

    const link = current.slug ? `http://${window.location.host}/store/${current.slug}` : '-';
    setText('storeLinkText', link);
    const copyBtn = $('#copyStoreLink');
    if (copyBtn) { copyBtn.setAttribute('data-copy', link); copyBtn.disabled = !current.slug; }
    const openBtn = $('#openStoreLink');
    if (openBtn) { openBtn.href = current.slug ? `/store/${current.slug}` : '#'; openBtn.style.pointerEvents = current.slug ? '' : 'none'; openBtn.style.opacity = current.slug ? '' : '.55'; }
    const topBtn = $('#topOpenStore');
    if (topBtn) { topBtn.href = current.slug ? `/store/${current.slug}` : '#'; topBtn.style.pointerEvents = current.slug ? '' : 'none'; topBtn.style.opacity = current.slug ? '' : '.55'; }

    setText('affiliateStatusPill', current.status === 'active' ? 'Akun Aktif' : current.status === 'pending' ? 'Menunggu Persetujuan' : 'Nonaktif');
    $('#affiliateStatusPill').className = 'pill ' + (current.status === 'active' ? 'green' : 'orange');
    setText('affiliateRatePill', `Komisi ${Math.round((current.commissionRate != null ? current.commissionRate : 0.09) * 1000) / 10}%`);
    setText('affiliateJoinedPill', 'Bergabung ' + C.fmtDate(current.joined));
    setText('tableStoreName', current.name);
    setText('ordersSlugLabel', current.slug);
    setText('affiliateName', current.owner || current.name);
    updateAffDots();
  };

  const orderAction = (o) => {
    const st = normalizeStatus(o.status);
    if (st === 'Menunggu Pembayaran' || st === 'Menunggu Verifikasi') {
      return `<button class="btn btn-${o.paymentProof ? 'outline' : 'primary'} btn-sm" data-send-proof="${C.escapeHTML(o.id)}">${o.paymentProof ? 'Lihat / Ganti Bukti' : 'Kirim Bukti Bayar'}</button>`;
    }
    if (st === 'Selesai' && o.deliveryLink) {
      return `<button class="btn btn-outline btn-sm" data-view-delivery="${C.escapeHTML(o.id)}">Link &amp; Panduan</button>`;
    }
    return '<span style="font-size:11px;color:#9AA096;">-</span>';
  };

  const preserveConfirmedCommission = (o) => {
    if (!o || !o.commissionConfirmed) return;
    const ledger = C.getCommissionLedger();
    if (!ledger.some(e => e.orderId === o.id)) {
      C.addCommissionEntry({
        orderId: o.id,
        storeSlug: o.storeSlug,
        amount: Number(o.commission || 0),
        confirmedAt: o.paymentConfirmedAt || o.date
      });
    }
  };

  const orderRows = (list, emptyMsg = 'Belum ada pesanan dari toko ini.', opts = {}) => {
    const { action = false, eventDate = false } = opts;
    const colCount = eventDate ? 9 : 8;
    if (!list.length) return `<tr><td colspan="${colCount}" class="empty-state">${emptyMsg}</td></tr>`;
    return list.map(o => `
      <tr>
        <td><strong>${C.escapeHTML(o.id)}</strong></td>
        <td>${C.fmtDate(o.date)}</td>
        <td>${C.escapeHTML(o.customerName)}</td>
        ${eventDate ? `<td>${C.fmtDate(o.eventDate)}</td>` : ''}
        <td>${C.escapeHTML(o.productName)}</td>
        <td><strong>${C.fmtIDR(o.total)}</strong></td>
        <td style="color:var(--sage);font-weight:700;">${C.fmtIDR(o.commission || 0)}</td>
        <td>${statusPill(o.status)}</td>
        <td>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${action ? orderAction(o) : ''}
            <button class="cart-remove" data-hide-order="${C.escapeHTML(o.id)}" title="Hapus dari riwayat (komisi tidak berubah)" style="margin:0;color:#B85C4A;">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('');
  };

  const visibleOrders = () => orders.filter(o => o.storeSlug === current.slug && !o.affHidden);

  const renderRecent = () => {
    $('#recentOrdersBody').innerHTML = orderRows(visibleOrders().slice(0, 5));
  };

  const renderAllOrders = () => {
    const filter = $('#orderStatusFilter').value;
    const mine = visibleOrders().filter(o => filter === 'Semua' || normalizeStatus(o.status) === filter);
    $('#allOrdersBody').innerHTML = orderRows(mine, 'Belum ada pesanan yang cocok.', { action: true, eventDate: true });
    updateAffDots();
  };

  const renderCommissionProducts = () => {
    const rate = current.commissionRate != null ? current.commissionRate : 0;
    const ratePct = Math.round(rate * 1000) / 10;
    $('#commissionProductsBody').innerHTML = products.map(p => {
      const comm = Math.round(p.price * rate);
      const hasPremium = p.premiumEnabled !== false && Number(p.premiumPrice) > 0;
      const premiumAdd = hasPremium
        ? Number(p.premiumAdd != null ? p.premiumAdd : Math.max(0, Number(p.premiumPrice) - Number(p.price)))
        : 0;
      const premiumPct = hasPremium ? Math.max(0, Number(p.premiumCommissionPct || 0)) : 0;
      const premiumComm = hasPremium ? Math.round(premiumAdd * premiumPct / 100) : 0;
      const premiumPctLabel = Math.round(premiumPct * 10) / 10;
      return `
        <tr>
          <td><strong>${C.escapeHTML(p.name)}</strong></td>
          <td>${C.escapeHTML(p.category)}</td>
          <td>${C.fmtIDR(p.price)}</td>
          <td style="color:var(--sage);font-weight:700;">${C.fmtIDR(comm)} <span style="font-weight:400;color:#8A8F85;">(${ratePct}%)</span></td>
          <td style="color:var(--sage);font-weight:700;">${hasPremium
            ? `${C.fmtIDR(premiumComm)} <span style="font-weight:400;color:#8A8F85;">(${premiumPctLabel}%)</span>`
            : '<span style="color:#9AA096;">-</span>'}</td>
          <td style="color:var(--sage);font-weight:700;">
            ${C.fmtIDR(comm + premiumComm)}
            <div style="font-weight:400;color:#8A8F85;font-size:11px;">(${C.fmtIDR(comm)} / ${C.fmtIDR(premiumComm)})</div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const renderStoreSelect = () => {
    $('#affiliateSelect').innerHTML = affiliates.map(a =>
      `<option value="${C.escapeHTML(a.slug)}">${C.escapeHTML(a.name)} (${C.escapeHTML(a.owner)})</option>`
    ).join('');
  };

  const withdrawSummary = () => C.commissionBalances(orders, current.slug);

  const renderWithdraw = () => {
    const s = withdrawSummary();
    setText('wdConfirmed', C.fmtIDR(s.confirmed));
    setText('wdPaid', C.fmtIDR(s.paid));
    setText('wdPending', C.fmtIDR(s.pending));
    setText('wdAvailable', C.fmtIDR(s.available));
    setText('wdStoreLabel', current.name);
    setText('wdPeriodLabel', C.currentWibPeriod());
    const period = C.currentWibPeriod();
    const mine = withdrawals.filter(w => w.storeSlug === current.slug && !w.affHidden && C.periodOf(w.date || w.period) === period);
    $('#myWithdrawalsBody').innerHTML = mine.length
      ? mine.map(w => {
        const cls = (w.status === 'Dibayar' || w.status === 'Dihapus Admin') ? 'green' : w.status === 'Ditolak' ? 'gray' : 'orange';
        const label = w.status === 'Dihapus Admin' ? 'Sudah Ditarik' : w.status;
        return `
          <tr>
            <td><strong>${C.escapeHTML(w.id)}</strong></td>
            <td>${C.fmtDate(w.date)}</td>
            <td>${C.escapeHTML(w.method)}</td>
            <td><strong>${C.fmtIDR(w.amount)}</strong></td>
            <td><span class="pill ${cls}">${C.escapeHTML(label)}</span></td>
            <td><button class="cart-remove" data-delete-withdrawal="${C.escapeHTML(w.id)}" title="Hapus dari riwayat (komisi tidak berubah)" style="margin:0;color:#B85C4A;">Hapus</button></td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="6" class="empty-state">Belum ada pengajuan penarikan.</td></tr>';
    updateAffDots();
  };

  $('#wdMethod').addEventListener('change', (e) => {
    const isTransfer = e.target.value === 'Transfer';
    $('#wdTransferFields').style.display = isTransfer ? 'block' : 'none';
    $('#wdCodFields').style.display = isTransfer ? 'none' : 'block';
  });

  $('#withdrawForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const method = $('#wdMethod').value;
    const amount = Number($('#wdAmount').value);
    const s = withdrawSummary();
    const accountName = $('#wdAccountName').value.trim();
    const bank = $('#wdBank').value.trim();
    const accountNumber = $('#wdAccountNumber').value.trim();
    const codNote = $('#wdCodNote').value.trim();
    if (amount < 10000) { C.toast('Minimal penarikan Rp10.000.', 'error'); return; }
    if (amount > s.available) { C.toast(`Saldo tersedia hanya ${C.fmtIDR(s.available)}.`, 'error'); return; }
    if (method === 'Transfer' && (!accountName || !bank || !accountNumber)) {
      C.toast('Lengkapi Nama Nasabah, Bank/Wallet, dan Nomor Rekening/Wallet.', 'error');
      return;
    }
    if (method === 'COD' && !codNote) {
      C.toast('Isi catatan waktu & lokasi COD untuk konfirmasi ke Admin.', 'error');
      return;
    }
    C.addWithdrawal({
      id: 'WD-' + String(Date.now()).slice(-6),
      date: new Date().toISOString().slice(0, 10),
      storeSlug: current.slug,
      storeName: current.name,
      method,
      accountName,
      bank,
      accountNumber,
      codNote,
      amount,
      status: 'Menunggu'
    });
    withdrawals = C.getWithdrawals();
    $('#withdrawForm').reset();
    $('#wdTransferFields').style.display = 'block';
    $('#wdCodFields').style.display = 'none';
    renderStats();
    renderWithdraw();
    C.toast('Pengajuan tarik komisi terkirim ke Admin Utama.');
  });

  $('#myWithdrawalsBody').addEventListener('click', (e) => {
    const del = e.target.closest('[data-delete-withdrawal]');
    if (!del) return;
    const id = del.getAttribute('data-delete-withdrawal');
    const w = withdrawals.find(x => x.id === id);
    if (!w) return;
    if (!window.confirm(`Hapus pengajuan ${id} dari riwayat? Saldo dan komisi tidak akan berubah.`)) return;
    w.affHidden = true;
    C.saveWithdrawals(withdrawals);
    renderStats();
    renderWithdraw();
    C.toast(`Pengajuan ${id} dihapus dari riwayat. Komisi tetap tercatat.`);
  });

  const bindOrderHistoryDelete = (selector) => {
    $(selector).addEventListener('click', (e) => {
      const del = e.target.closest('[data-hide-order]');
      if (!del) return;
      const id = del.getAttribute('data-hide-order');
      const o = orders.find(x => x.id === id);
      if (!o) return;
      if (!window.confirm(`Hapus pesanan ${id} dari riwayat tokomu? Komisi dan pesanan selesai tidak akan berubah.`)) return;
      preserveConfirmedCommission(o);
      o.affHidden = true;
      C.saveOrders(orders);
      renderStats();
      renderRecent();
      renderAllOrders();
      C.toast(`Pesanan ${id} dihapus dari riwayat. Komisi tetap tercatat.`);
    });
  };
  bindOrderHistoryDelete('#recentOrdersBody');
  bindOrderHistoryDelete('#allOrdersBody');

  const selectAffiliate = (slug) => {
    current = affiliates.find(a => a.slug === slug) || affiliates[0] || {
      slug: '', name: 'Belum Ada Affiliate', owner: 'Connvel Team',
      commissionRate: 0, status: 'pending', joined: ''
    };
    $('#affiliateSelect').value = current.slug;
    renderStats();
    renderRecent();
    renderAllOrders();
    renderCommissionProducts();
    renderWithdraw();
  };

  const openAffModal = (title, html) => {
    setText('affModalTitle', title);
    $('#affModalBody').innerHTML = html;
    $('#affModal').classList.add('open');
    document.body.style.overflow = 'hidden';
  };
  const closeAffModal = () => {
    $('#affModal').classList.remove('open');
    document.body.style.overflow = '';
  };
  $('#affModalClose').addEventListener('click', closeAffModal);
  $('#affModal').addEventListener('click', (e) => { if (e.target === $('#affModal')) closeAffModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#affModal').classList.contains('open')) closeAffModal();
  });

  const openProofModal = (id) => {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    proofOrderId = id;
    const st = normalizeStatus(o.status);
    openAffModal(`Bukti Pembayaran · ${o.id}`, `
      <p class="ip-hint">Pesanan <strong>${C.escapeHTML(o.customerName)}</strong> &middot; Total <strong>${C.fmtIDR(o.total)}</strong> &middot; Status ${C.escapeHTML(st)}</p>
      <p class="ip-hint">Ambil foto transaksi/struk pembayaran (maks. <strong>500 KB</strong>), potong sesuai kebutuhan, lalu kirim langsung ke Admin Utama. Admin akan memverifikasi sebelum melanjutkan ke proses pengerjaan.</p>
      ${o.paymentProof ? `
        <div class="delivery-box">
          <strong>Bukti terkirim ${o.paymentProofAt ? '· ' + C.fmtDate(o.paymentProofAt) : ''}</strong>
          <img class="proof-img" style="margin-top:10px;" src="${C.escapeHTML(o.paymentProof)}" alt="Bukti bayar">
        </div>` : ''}
      <div class="ip-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-outline btn-sm" data-close-aff-modal>Tutup</button>
        <button type="button" class="btn btn-primary btn-sm" id="pickProofBtn">${o.paymentProof ? 'Ganti Foto Struk' : 'Pilih & Kirim Foto Struk'}</button>
      </div>`);
  };

  const openDeliveryView = (id) => {
    const o = orders.find(x => x.id === id);
    if (!o) return;
    openAffModal(`Hasil Pengerjaan · ${o.id}`, `
      <p class="ip-hint">Tim Connvel telah menyelesaikan pesanan <strong>${C.escapeHTML(o.customerName)}</strong>. Berikan link &amp; panduan ini ke client.</p>
      <div class="delivery-box">
        <strong>Link Produk / Undangan</strong>
        <p><a href="${C.escapeHTML(o.deliveryLink || '#')}" target="_blank" rel="noopener">${C.escapeHTML(o.deliveryLink || '-')}</a></p>
        <strong>Panduan Penggunaan (Edukasi Client)</strong>
        <p>${C.escapeHTML(o.usageGuide || '-')}</p>
      </div>
      <div class="ip-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-outline btn-sm" data-close-aff-modal>Tutup</button>
      </div>`);
  };

  $('#allOrdersBody').addEventListener('click', (e) => {
    const proof = e.target.closest('[data-send-proof]');
    if (proof) { openProofModal(proof.getAttribute('data-send-proof')); return; }
    const delivery = e.target.closest('[data-view-delivery]');
    if (delivery) { openDeliveryView(delivery.getAttribute('data-view-delivery')); }
  });

  $('#affModalBody').addEventListener('click', (e) => {
    if (e.target.closest('[data-close-aff-modal]')) { closeAffModal(); return; }
    const pick = e.target.closest('#pickProofBtn');
    if (!pick || !proofOrderId) return;
    const orderId = proofOrderId;
    window.ConnviteImagePicker.open({
      title: 'Unggah Foto Struk Transaksi',
      maxKB: 500,
      aspect: 4 / 3,
      outputWidth: 720,
      onConfirm: (url, meta) => {
        const o = orders.find(x => x.id === orderId);
        if (!o) return;
        o.paymentProof = url;
        o.paymentProofSize = meta.sizeKB;
        o.paymentProofNote = `Dikirim oleh ${current.owner || current.name}`;
        o.paymentProofAt = new Date().toISOString().slice(0, 10);
        o.status = 'Menunggu Verifikasi';
        C.saveOrders(orders);
        closeAffModal();
        renderRecent();
        renderAllOrders();
        C.toast(`Bukti bayar ${o.id} terkirim ke Admin Utama.`);
      }
    });
  });

  let activeAffTab = 'overview';
  const affNavSignals = () => {
    const ownOrders = visibleOrders()
      .map(o => `${o.id}:${o.status}:${o.paymentProof || ''}:${o.deliveryLink || ''}`).join('|');
    const period = C.currentWibPeriod();
    const ownWithdrawals = withdrawals.filter(w => w.storeSlug === current.slug && !w.affHidden && C.periodOf(w.date || w.period) === period)
      .map(w => `${w.id}:${w.status}`).join('|');
    return {
      overview: ownOrders + '#' + ownWithdrawals,
      orders: ownOrders,
      products: current
        ? `${current.slug}:${current.commissionRate}:` + products.map(p => `${p.id}:${p.price}:${p.premiumAdd || ''}:${p.premiumCommissionPct || ''}`).join('|')
        : '',
      withdraw: ownWithdrawals + '#' + C.confirmedCommissions(orders, current.slug)
    };
  };
  const updateAffDots = (markActive = false) => C.syncNavDots('affiliate', affNavSignals(), activeAffTab, markActive);

  const switchTab = (tab) => {
    activeAffTab = tab;
    $$('.dash-nav button[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
    updateAffDots(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  $$('.dash-nav button[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $$('[data-goto-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.getAttribute('data-goto-tab'))));
  $('#affiliateSelect').addEventListener('change', (e) => selectAffiliate(e.target.value));
  $('#orderStatusFilter').addEventListener('change', renderAllOrders);

  C.bindCopyButtons();

  async function init() {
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
    withdrawals = C.getWithdrawals();
    renderStoreSelect();
    window.ConnviteAuth.bindGate('affiliate', (user) => {
      const toolbar = $('#affiliateSelect')?.closest('.toolbar');
      if (toolbar) toolbar.style.display = 'none';
      const slug = affiliates.some(a => a.slug === user.slug) ? user.slug : (affiliates[0] ? affiliates[0].slug : '');
      selectAffiliate(slug);
      updateAffDots(true);
    });
  }

  window.addEventListener('connvite:sync', async () => {
    affiliates = await C.loadAffiliates();
    products = await C.loadProducts();
    orders = C.getOrders() || [];
    withdrawals = C.getWithdrawals();
    renderStoreSelect();
    if (current) {
      const found = affiliates.find(a => a.slug === current.slug);
      if (found) current = { ...current, ...found };
      renderStats();
      renderRecent();
      renderAllOrders();
      renderCommissionProducts();
      renderWithdraw();
    }
  });

  let lastWibPeriod = C.currentWibPeriod();
  setInterval(() => {
    const period = C.currentWibPeriod();
    if (period !== lastWibPeriod) {
      lastWibPeriod = period;
      withdrawals = C.getWithdrawals();
      if (current) { renderStats(); renderWithdraw(); renderAllOrders(); }
    }
  }, 60000);

  init().catch(err => {
    console.error(err);
    C.toast('Gagal memuat dashboard affiliate.', 'error');
  });
})();
