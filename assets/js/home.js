(() => {
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  // Mobile nav
  window.Connvite.initMobileNav();

  // Modal register
  const modal = $('#registerModal');
  const form = $('#registerForm');
  const success = $('#registerSuccess');

  const openModal = () => {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    form.style.display = 'block';
    success.style.display = 'none';
    form.reset();
  };
  const closeModal = () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };

  $$('[data-open-register]').forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault();
    openModal();
  }));
  $$('[data-close-modal]').forEach(btn => btn.addEventListener('click', closeModal));
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  // Contact modal
  const contactModal = $('#contactModal');
  const contactForm = $('#contactForm');
  const contactSuccess = $('#contactSuccess');

  const openContact = () => {
    contactModal.classList.add('open');
    contactModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    contactForm.style.display = 'block';
    contactSuccess.style.display = 'none';
    contactForm.reset();
  };
  const closeContact = () => {
    contactModal.classList.remove('open');
    contactModal.setAttribute('aria-hidden', 'true');
    if (!modal.classList.contains('open')) document.body.style.overflow = '';
  };
  $$('[data-open-contact]').forEach(btn => btn.addEventListener('click', (e) => { e.preventDefault(); openContact(); }));
  $$('[data-close-contact]').forEach(btn => btn.addEventListener('click', closeContact));
  contactModal.addEventListener('click', (e) => { if (e.target === contactModal) closeContact(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal.classList.contains('open')) closeModal();
      if (contactModal.classList.contains('open')) closeContact();
    }
  });

  // Slug auto-generate
  const storeInput = $('#regStore');
  const slugInput = $('#regSlug');
  const slugify = (v) => v.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  storeInput.addEventListener('input', () => {
    if (!slugInput.dataset.touched) slugInput.value = slugify(storeInput.value);
  });
  slugInput.addEventListener('input', () => { slugInput.dataset.touched = '1'; slugInput.value = slugify(slugInput.value); });

  // Form submit (simulation)
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#regName').value.trim();
    const store = $('#regStore').value.trim();
    const slug = slugify($('#regSlug').value.trim());
    const phone = $('#regPhone').value.trim();
    const email = $('#regEmail').value.trim();
    if (!name || !store || !slug || !phone || !email) {
      window.Connvite.toast('Lengkapi semua field pendaftaran.', 'error');
      return;
    }
    if (slug === 'officialstore') {
      window.Connvite.toast('Slug ini tidak tersedia. Gunakan nama lain.', 'error');
      return;
    }

    // Save to localStorage (simulation)
    const key = 'connvite_affiliate_registrations';
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch { list = []; }
    list.unshift({
      id: 'reg-' + Date.now(),
      name, store, slug, phone, email,
      createdAt: new Date().toISOString(),
      status: 'pending'
    });
    localStorage.setItem(key, JSON.stringify(list));

    $('#successName').textContent = name;
    $('#successSlug').textContent = '/store/' + slug;
    form.style.display = 'none';
    success.style.display = 'block';
    window.Connvite.toast('Pendaftaran berhasil dikirim.');
  });

  // Contact form -> dashboard connvel
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#contactName').value.trim();
    const wa = $('#contactWhatsApp').value.trim();
    const email = $('#contactEmail').value.trim();
    const message = $('#contactMessage').value.trim();
    if (!name || !wa || !message) {
      window.Connvite.toast('Lengkapi nama, WhatsApp, dan pesan.', 'error');
      return;
    }
    const key = 'connvite_messages';
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch { list = []; }
    list.unshift({
      id: 'MSG-' + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      name, whatsapp: wa, email, message,
      status: 'Baru'
    });
    localStorage.setItem(key, JSON.stringify(list));

    $('#contactSuccessName').textContent = name;
    contactForm.style.display = 'none';
    contactSuccess.style.display = 'block';
    window.Connvite.toast('Pesan berhasil dikirim ke Connvel Team.');
  });

  // Commission calculator
  const sales = $('#calcSales');
  const salesVal = $('#calcSalesVal');
  const product = $('#calcProduct');
  const priceEl = $('#calcPrice');
  const perSaleEl = $('#calcPerSale');
  const qtyEl = $('#calcQty');
  const totalEl = $('#calcTotal');

  const fmt = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
  const updateCalc = () => {
    const qty = Number(sales.value);
    const price = Number(product.value);
    const rate = Number(product.selectedOptions[0].dataset.commission || 0.09);
    const perSale = Math.round(price * rate);
    const total = perSale * qty;
    salesVal.textContent = qty;
    priceEl.textContent = fmt(price);
    perSaleEl.textContent = fmt(perSale);
    qtyEl.textContent = qty + 'x';
    totalEl.textContent = fmt(total);
  };
  sales.addEventListener('input', updateCalc);
  product.addEventListener('change', updateCalc);
  updateCalc();
})();
