(() => {
  const C = window.Connvite;
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  const slug = C.getStoreSlug() || 'officialstore';
  let store = null;
  let products = [];
  let activeFilter = 'Semua';
  let searchQuery = '';
  let currentProduct = null;
  let showAll = false;
  const VISIBLE_LIMIT = 8;

  const els = {
    main: $('#storeMain'),
    notFound: $('#notFoundSection'),
    grid: $('#productGrid'),
    empty: $('#emptyProducts'),
    loadMoreWrap: $('#loadMoreWrap'),
    loadMoreBtn: $('#loadMoreBtn'),
    koleksi: $('#koleksi'),
    heroCard: $('#heroCard'),
    cartCount: $('#cartCount'),
    cartItems: $('#cartItems'),
    cartTotal: $('#cartTotal'),
    cartDrawer: $('#cartDrawer'),
    cartStoreLabel: $('#cartStoreLabel'),
  };

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  function toneClass(tone) { return 'tone-' + (tone || 'sage'); }

  const CATEGORIES = [
    { value: 'Semua', label: 'Semua Acara', icon: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' },
    { value: 'Pernikahan', label: 'Pernikahan', icon: '<path d="M20.8 8.6a4.5 4.5 0 00-7.8-3L12 6.6l-1-1a4.5 4.5 0 00-7.8 3c0 1.5.7 2.9 1.8 3.8L12 19l7-6.6c1.1-.9 1.8-2.3 1.8-3.8z"/>' },
    { value: 'Lamaran', label: 'Lamaran', icon: '<path d="M12 21l-1.5-1.4C5 14.5 2 11.8 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.3-3 6-8.5 11.1L12 21z"/><path d="M8 8h2l2 3 2-3h2"/>' },
    { value: 'Khitanan', label: 'Khitanan', icon: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-1a7 7 0 0114 0v1"/><path d="M8 13l4 2 4-2"/>' },
    { value: 'Ulang Tahun', label: 'Ulang Tahun', icon: '<path d="M12 6v-2M12 4c-.8 0-1.5-.7-1.5-1.5S11.2 1 12 1s1.5.7 1.5 1.5S12.8 4 12 4z"/><path d="M5 10h14v10a1 1 0 01-1 1H6a1 1 0 01-1-1V10z"/><path d="M3 10h18"/>' },
    { value: 'Aqiqah', label: 'Aqiqah', icon: '<path d="M12 3c-4.5 0-8 3.2-8 7.5 0 2.6 1.3 4.9 3.5 6.3V21l4.5-2 4.5 2v-4.2c2.2-1.4 3.5-3.7 3.5-6.3C20 6.2 16.5 3 12 3z"/><path d="M9 10h6M12 7v6"/>' },
    { value: 'Wisuda', label: 'Wisuda', icon: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>' },
  ];
  const iconSvg = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const CHECK_SVG = '<svg class="cat-opt-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';

  function productCard(p, index = -1) {
    const animAttrs = index >= 0 ? ` card-enter" style="animation-delay:${index * 40}ms` : '';
    return `
    <article class="product-card${animAttrs}" data-category="${C.escapeHTML(p.category)}" data-name="${C.escapeHTML(p.name.toLowerCase())}">
      <div class="product-thumb">
        <span class="badge ${p.badge === 'Best Seller' ? 'sage' : ''}">${C.escapeHTML(p.badge || 'Tema')}</span>
        <div class="thumb-art ${toneClass(p.previewTone)}" data-open-product="${p.id}" role="button" tabindex="0" aria-label="Lihat detail ${C.escapeHTML(p.name)}">
          ${p.image
            ? `<img class="product-img" src="${C.escapeHTML(p.image)}" alt="${C.escapeHTML(p.name)}">`
            : `<div class="mini-invite">
                <p class="mi-label">Undangan Digital</p>
                <div class="mi-name">${C.escapeHTML(p.name.split(' ')[0])}<em>${p.name.split(' ').slice(1).join(' ') || '&nbsp;'}</em></div>
                <div class="mi-line"></div>
                <p class="mi-cat">${C.escapeHTML(p.category)}</p>
              </div>`}
        </div>
        <button type="button" class="btn-preview" data-preview-product="${C.escapeHTML(p.id)}" aria-label="Preview ${C.escapeHTML(p.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
          <span>Preview</span>
        </button>
      </div>
      <div class="product-info">
        <span class="product-cat">${C.escapeHTML(p.category)}</span>
        <h3 class="product-name">${C.escapeHTML(p.name)}</h3>
        <div class="product-bottom">
          <div class="price">
            <small>${C.fmtIDR(p.originalPrice)}</small>
            ${C.fmtIDR(p.price)}
          </div>
          <button class="btn-arrow" data-open-product="${p.id}" aria-label="Lihat detail ${C.escapeHTML(p.name)}">
            <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </button>
        </div>
      </div>
    </article>`;
  }

  function renderProducts() {
    const q = searchQuery.toLowerCase().trim();
    const filtered = products.filter(p => {
      const matchFilter = activeFilter === 'Semua' || p.category === activeFilter;
      const matchQuery = !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
    const visible = showAll ? filtered : filtered.slice(0, VISIBLE_LIMIT);
    els.grid.innerHTML = visible.map((p, i) => productCard(p, i)).join('');
    els.empty.style.display = filtered.length ? 'none' : 'block';
    els.empty.textContent = q
      ? 'Tidak ada tema yang cocok dengan pencarianmu.'
      : `Belum ada tema untuk kategori ${activeFilter}. Coba pilih kategori lain.`;
    const countEl = $('#filterResultCount');
    if (countEl) {
      const label = activeFilter === 'Semua' ? 'tema' : `tema ${activeFilter}`;
      const qPart = q ? ` untuk "${C.escapeHTML(searchQuery.trim())}"` : '';
      const shown = !showAll && filtered.length > VISIBLE_LIMIT ? `${visible.length} dari ${filtered.length}` : filtered.length;
      countEl.textContent = filtered.length ? `Menampilkan ${shown} ${label}${qPart}` : `Tidak ada ${label}${qPart}`;
    }
    const canLoadMore = filtered.length > VISIBLE_LIMIT;
    els.loadMoreWrap.style.display = canLoadMore ? 'flex' : 'none';
    els.loadMoreBtn.textContent = showAll ? 'Tampilkan Lebih Sedikit' : 'Lihat Lebih Banyak';
    els.koleksi.classList.toggle('expanded', showAll && canLoadMore);
    if (els.heroCard) els.heroCard.classList.toggle('expanded-hero', showAll && canLoadMore);
    renderMobileKoleksi(filtered);
  }

  function renderMobileCatChips() {
    const container = $('#mobileCatChips');
    if (!container) return;
    container.innerHTML = CATEGORIES.map(cat => {
      const count = cat.value === 'Semua' ? products.length : products.filter(p => p.category === cat.value).length;
      return `<button type="button" class="mobile-cat-chip${activeFilter === cat.value ? ' active' : ''}" role="tab" aria-selected="${activeFilter === cat.value}" data-category="${C.escapeHTML(cat.value)}">
        ${iconSvg(cat.icon)}<span>${C.escapeHTML(cat.label)}</span><span class="cat-chip-count">${count}</span>
      </button>`;
    }).join('');
  }

  const mk = {
    items: [], loop: false, n: 0, cardW: 0, gap: 14, step: 0, pad: 0,
    current: 0, target: 0, raf: 0, dragging: false, dragMoved: false,
    pid: null, startX: 0, startPos: 0, lastX: 0, lastT: 0, velocity: 0, wheelTimer: 0
  };
  const mkMod = (n, m) => ((n % m) + m) % m;
  const mkMax = () => Math.max(0, (mk.n - 1) * mk.step);
  const mkClamp = (v) => mk.loop ? v : Math.max(0, Math.min(mkMax(), v));

  function mkNormalize() {
    if (!mk.loop || !mk.n || !mk.step) return;
    const total = mk.n * mk.step;
    while (mk.current < (mk.n - 0.5) * mk.step) { mk.current += total; mk.target += total; }
    while (mk.current >= (2 * mk.n - 0.5) * mk.step) { mk.current -= total; mk.target -= total; }
  }

  function mkApply() {
    const vp = $('#mkViewport');
    const track = $('#mkTrack');
    if (!vp || !track || !mk.n) return;
    mkNormalize();
    mk.current = mkClamp(mk.current);
    mk.target = mkClamp(mk.target);
    track.style.transform = `translate3d(${(mk.pad - mk.current).toFixed(2)}px,0,0)`;
    const cards = track.children;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const d = Math.min(Math.abs(i * mk.step - mk.current) / mk.step, 2.5);
      const t = Math.max(0, 1 - d / 2.5);
      const e = t * t * (3 - 2 * t);
      card.style.transform = `translate3d(0,${(8 - 8 * e).toFixed(2)}px,0) scale(${(0.92 + 0.08 * e).toFixed(4)})`;
      card.style.opacity = (0.72 + 0.28 * e).toFixed(3);
      card.style.zIndex = String(d < 0.55 ? 3 : d < 1.55 ? 2 : 1);
      card.classList.toggle('is-center', d < 0.55);
    }
    const real = mk.loop
      ? mkMod(Math.round(mk.current / mk.step), mk.n)
      : Math.max(0, Math.min(mk.n - 1, Math.round(mk.current / mk.step)));
    $$('.mk-dot').forEach((dot, i) => {
      const on = i === real;
      dot.classList.toggle('active', on);
      dot.setAttribute('aria-selected', String(on));
    });
  }

  function mkEnsureRAF() {
    if (mk.raf) return;
    const tick = () => {
      mk.raf = 0;
      if (!mk.dragging) {
        const diff = mk.target - mk.current;
        mk.current += diff * 0.16;
        if (Math.abs(diff) < 0.4) mk.current = mk.target;
      }
      mkApply();
      if (mk.dragging || Math.abs(mk.target - mk.current) > 0.4) mk.raf = requestAnimationFrame(tick);
    };
    mk.raf = requestAnimationFrame(tick);
  }

  function mkSnap() {
    mk.target = mkClamp(Math.round(mk.target / mk.step) * mk.step);
    mkEnsureRAF();
  }

  function mkGoIndex(index) {
    if (!mk.n || !mk.step) return;
    let best = null;
    let bestDist = Infinity;
    for (let k = -1; k <= Math.ceil(mk.current / (mk.n * mk.step)) + 1; k++) {
      const pos = (k * mk.n + index) * mk.step;
      const d = Math.abs(pos - mk.current);
      if (d < bestDist) { bestDist = d; best = pos; }
    }
    mk.target = mkClamp(best);
    mkEnsureRAF();
  }

  function mkLayout(keepReal = 0) {
    const vp = $('#mkViewport');
    const track = $('#mkTrack');
    if (!vp || !track || !mk.n) return;
    const w = vp.clientWidth;
    mk.cardW = Math.floor(Math.min(w * 0.78, 320));
    mk.gap = 14;
    mk.step = mk.cardW + mk.gap;
    mk.pad = (w - mk.cardW) / 2;
    track.style.gap = mk.gap + 'px';
    const items = mk.loop ? [...mk.items, ...mk.items, ...mk.items] : mk.items;
    track.innerHTML = items.map((p, i) => productCard(p, mk.loop ? i % mk.n : i)).join('');
    $$('.product-card', track).forEach(card => {
      card.style.width = mk.cardW + 'px';
      card.style.flex = '0 0 auto';
    });
    const real = Math.max(0, Math.min(mk.n - 1, keepReal));
    mk.current = mk.target = mk.loop ? (mk.n + real) * mk.step : real * mk.step;
    mkApply();
  }

  function mkBind() {
    const vp = $('#mkViewport');
    if (!vp || vp.dataset.bound) return;
    vp.dataset.bound = '1';

    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !mk.n) return;
      if (e.target.closest('.btn-arrow, .btn-preview')) return;
      mk.dragging = true; mk.dragMoved = false;
      mk.pid = e.pointerId;
      mk.startX = e.clientX;
      mk.startPos = mk.current;
      mk.lastX = e.clientX; mk.lastT = performance.now(); mk.velocity = 0;
      vp.classList.add('dragging');
      try { vp.setPointerCapture(e.pointerId); } catch {}
      mkEnsureRAF();
    });
    vp.addEventListener('pointermove', (e) => {
      if (!mk.dragging || e.pointerId !== mk.pid) return;
      const dx = e.clientX - mk.startX;
      if (!mk.dragMoved && Math.abs(dx) < 6) return;
      mk.dragMoved = true;
      const now = performance.now();
      const dt = Math.max(1, now - mk.lastT);
      mk.velocity = (e.clientX - mk.lastX) / dt * 16;
      mk.lastX = e.clientX; mk.lastT = now;
      mk.current = mkClamp(mk.startPos - dx);
      mk.target = mk.current;
      mkEnsureRAF();
      e.preventDefault();
    });
    const endDrag = () => {
      if (!mk.dragging) return;
      const moved = mk.dragMoved;
      mk.dragging = false;
      vp.classList.remove('dragging');
      try { vp.releasePointerCapture(mk.pid); } catch {}
      if (moved) {
        const momentum = Math.max(-mk.step * 1.6, Math.min(mk.step * 1.6, -mk.velocity * 14));
        mk.target = mkClamp(mk.current + momentum);
        mkSnap();
        vp._dragJustEnded = Date.now();
      } else {
        mk.current = mk.target = mk.startPos;
        mkEnsureRAF();
      }
    };
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);
    vp.addEventListener('dragstart', (e) => e.preventDefault());
    vp.addEventListener('click', (e) => {
      if (Date.now() - (vp._dragJustEnded || 0) < 260) {
        e.preventDefault(); e.stopPropagation();
      }
    }, true);

    vp.addEventListener('wheel', (e) => {
      if (!mk.n) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      const next = mkClamp(mk.target + Math.max(-mk.step * 1.2, Math.min(mk.step * 1.2, delta * 1.1)));
      if (!mk.loop && next === mk.target && (delta < 0 ? mk.target <= 0 : mk.target >= mkMax())) return;
      e.preventDefault();
      mk.target = next;
      mkEnsureRAF();
      clearTimeout(mk.wheelTimer);
      mk.wheelTimer = setTimeout(mkSnap, 140);
    }, { passive: false });

    window.addEventListener('resize', () => {
      clearTimeout(mk._resizeTimer);
      mk._resizeTimer = setTimeout(() => {
        if (!mk.n || window.innerWidth > 767) return;
        const real = mk.loop ? mkMod(Math.round(mk.current / mk.step), mk.n) : Math.round(mk.current / mk.step);
        mkLayout(real);
      }, 120);
    });
  }

  function renderMobileKoleksi(list) {
    const track = $('#mkTrack');
    const dots = $('#mkDots');
    const vp = $('#mkViewport');
    if (!track || !dots || !vp) return;
    mk.items = list || [];
    mk.n = mk.items.length;
    mk.loop = mk.n > 3;
    if (!mk.n) {
      mk.current = mk.target = 0;
      track.style.transform = 'translate3d(0,0,0)';
      track.innerHTML = `<div class="mk-empty">${searchQuery ? 'Tidak ada tema yang cocok dengan pencarianmu.' : `Belum ada tema untuk kategori ${activeFilter}. Coba pilih kategori lain.`}</div>`;
      dots.innerHTML = '';
      return;
    }
    dots.innerHTML = mk.items.map((_, i) => `<button type="button" class="mk-dot${i === 0 ? ' active' : ''}" data-mk-index="${i}" aria-label="Tema ${i + 1}" role="tab" aria-selected="${i === 0}"></button>`).join('');
    mkLayout(0);
    mkBind();
  }

  // ---------- Best Seller: ranking + looping carousel (ringan) ----------
  const getProductMetrics = (id) => {
    try { return JSON.parse(localStorage.getItem(`connvite_product_metrics_${id}`) || '{}') || {}; }
    catch { return {}; }
  };
  function getBestSellerProducts() {
    let orders = [];
    try { orders = JSON.parse(localStorage.getItem('connvite_orders') || '[]') || []; } catch { orders = []; }
    const buyCounts = {};
    (products || []).forEach(p => { buyCounts[p.id] = 0; });
    orders.forEach(o => {
      if (!o || !o.productName) return;
      const text = String(o.productName);
      (products || []).forEach(p => {
        if (!p || !p.name) return;
        if (!text.toLowerCase().includes(p.name.toLowerCase())) return;
        const escaped = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const m = text.match(new RegExp(escaped + "[^,]*?\\(x(\\d+)\\)", "i"));
        buyCounts[p.id] = (buyCounts[p.id] || 0) + (m ? (Number(m[1]) || 1) : (Number(o.qty) || 1));
      });
    });
    return [...(products || [])].map(p => {
      const m = getProductMetrics(p.id);
      const clicks = Number(m.clicks || m.views || 0);
      return { ...p, _bought: Number(buyCounts[p.id] || 0), _clicks: clicks, _sold: Number(p.sold || 0) };
    }).sort((a, b) =>
      (b._bought - a._bought) || (b._sold - a._sold) || (b._clicks - a._clicks) || String(a.name || '').localeCompare(String(b.name || ''), 'id')
    ).slice(0, 7);
  }

  const bs = { items: [], pos: 0, current: 0, target: 0, step: 320, cardW: 280, raf: 0, dragging: false, dragMoved: false, pid: null, startX: 0, startPos: 0, lastX: 0, lastT: 0, velocity: 0, hover: false, wheelAccum: 0, wheelTimer: 0 };

  function bsCard(p) {
    const name = String(p.name || 'Tema');
    const parts = name.split(' ');
    const first = parts.shift() || name;
    const rest = parts.join(' ');
    return `
    <article class="bs-card" data-bs-id="${C.escapeHTML(p.id)}">
      <div class="product-thumb bs-thumb">
        <span class="badge sage bs-badge">Best Seller</span>
        <div class="thumb-art ${toneClass(p.previewTone)}" data-open-product="${p.id}" role="button" tabindex="0" aria-label="Lihat detail ${C.escapeHTML(name)}">
          ${p.image
            ? `<img class="product-img" src="${C.escapeHTML(p.image)}" alt="${C.escapeHTML(name)}" loading="lazy" draggable="false">`
            : `<div class="mini-invite">
                <p class="mi-label">Undangan Digital</p>
                <div class="mi-name">${C.escapeHTML(first)}<em>${C.escapeHTML(rest || '')}</em></div>
                <div class="mi-line"></div>
                <p class="mi-cat">${C.escapeHTML(p.category || '')}</p>
              </div>`}
        </div>
      </div>
      <div class="product-info bs-info">
        <span class="product-cat">${C.escapeHTML(p.category || '')}</span>
        <h3 class="product-name">${C.escapeHTML(name)}</h3>
        <div class="product-bottom">
          <div class="price"><small>${C.fmtIDR(p.originalPrice)}</small>${C.fmtIDR(p.price)}</div>
          <button class="btn-arrow bs-action" data-open-product="${p.id}" aria-label="Lihat detail ${C.escapeHTML(name)}">
            <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </button>
        </div>
      </div>
    </article>`;
  }

  function bsVisibleCount() {
    const w = window.innerWidth;
    if (w >= 1024) return 5;
    if (w >= 640) return 3;
    return 1;
  }

  function bsLayout(keepRealIndex) {
    const vp = $('#bsViewport');
    const track = $('#bestSellerTrack');
    if (!vp || !track || !bs.items.length) return;
    const n = bs.items.length;
    const w = vp.clientWidth;
    const vis = bsVisibleCount();
    const gap = w >= 1024 ? 20 : 14;
    const peek = vis === 1 ? 0.72 : (vis === 3 ? 2.35 : 4.35);
    bs.cardW = Math.floor(vis === 1 ? Math.min(w * 0.74, 340) : (w - gap * (Math.ceil(peek) - 1)) / peek);
    bs.step = bs.cardW + gap;
    track.style.gap = gap + 'px';
    const tripled = [...bs.items, ...bs.items, ...bs.items];
    track.innerHTML = tripled.map(bsCard).join('');
    $$('.bs-card', track).forEach(card => { card.style.width = bs.cardW + 'px'; });
    const real = ((keepRealIndex % n) + n) % n;
    bs.pos = n + real; // middle copy
    bs.current = bs.target = bs.pos * bs.step;
    bsApply(true);
  }

  function bsMod(n, m) { return ((n % m) + m) % m; }

  function bsNormalize() {
    const n = bs.items.length;
    if (!n) return;
    const total = n * bs.step;
    // keep position in middle copy [n*step, 2*n*step)
    while (bs.current < n * bs.step - bs.step * 0.5) { bs.current += total; bs.target += total; bs.pos += n; }
    while (bs.current >= 2 * n * bs.step - bs.step * 0.5) { bs.current -= total; bs.target -= total; bs.pos -= n; }
  }

  function bsApply() {
    const vp = $('#bsViewport');
    const track = $('#bestSellerTrack');
    if (!vp || !track || !bs.items.length) return;
    bsNormalize();
    const n = bs.items.length;
    const center = vp.clientWidth / 2;
    const offset = center - bs.cardW / 2;
    track.style.transform = `translate3d(${(-bs.current + offset).toFixed(2)}px,0,0)`;

    // ringan: transform + opacity (interpolasi halus, tanpa lompatan tier)
    const cards = track.children;
    const centerPos = bs.current;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const d = Math.min(Math.abs((i * bs.step) - centerPos) / bs.step, 3);
      const t1 = Math.max(0, 1 - d);       // pengaruh pusat
      const t2 = Math.max(0, 1 - d / 2);   // pengaruh tengah
      const e1 = t1 * t1 * (3 - 2 * t1);   // smoothstep
      const e2 = t2 * t2 * (3 - 2 * t2);
      const scale = 0.86 + 0.08 * e2 + 0.06 * e1;
      const op    = 0.58 + 0.26 * e2 + 0.16 * e1;
      const y     = 12   - 9 * e2    - 9 * e1;
      const z     = d < 0.5 ? 3 : d < 1.5 ? 2 : 1;
      card.style.transform = `translate3d(0,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`;
      card.style.opacity = op.toFixed(3);
      card.style.zIndex = String(z);
      if (d < 0.55) card.classList.add('is-center'); else card.classList.remove('is-center');
    }

    const real = bsMod(Math.round(bs.current / bs.step), n);
    const dots = $('#bsDots');
    if (dots) {
      const dotBtns = dots.children;
      for (let i = 0; i < dotBtns.length; i++) {
        const on = i === real;
        dotBtns[i].classList.toggle('active', on);
        dotBtns[i].setAttribute('aria-selected', on ? 'true' : 'false');
      }
    }
  }

  function bsEnsureRAF() {
    if (bs.raf) return;
    const tick = () => {
      bs.raf = 0;
      if (!bs.dragging) {
        const diff = bs.target - bs.current;
        bs.current += diff * 0.14; // smooth flow
        if (Math.abs(diff) < 0.4) bs.current = bs.target;
      }
      bsApply();
      if (bs.dragging || Math.abs(bs.target - bs.current) > 0.4) {
        bs.raf = requestAnimationFrame(tick);
      }
    };
    bs.raf = requestAnimationFrame(tick);
  }

  function bsSnap() {
    bs.pos = Math.round(bs.target / bs.step);
    bs.target = bs.pos * bs.step;
    bsEnsureRAF();
  }

  function bsMoveSteps(dir) {
    bs.target += dir * bs.step;
    bsSnap();
  }

  function bsBuildDots() {
    const dots = $('#bsDots');
    if (!dots) return;
    dots.innerHTML = bs.items.map((p, i) =>
      `<button type="button" class="bs-dot ${i === 0 ? 'active' : ''}" data-bs-dot="${i}" aria-label="Lihat ${C.escapeHTML(p.name)}" aria-selected="${i===0?'true':'false'}" role="tab"></button>`
    ).join('');
  }

  function bsBind() {
    const vp = $('#bsViewport');
    if (!vp || vp.dataset.bound) return;
    vp.dataset.bound = '1';

    // Geser/swipe (mobile & desktop pointer drag) - bukan klik untuk navigasi
    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.bs-action')) return;
      bs.dragging = true; bs.dragMoved = false;
      bs.pid = e.pointerId;
      bs.startX = e.clientX;
      bs.startPos = bs.current;
      bs.lastX = e.clientX; bs.lastT = performance.now(); bs.velocity = 0;
      vp.classList.add('dragging');
      try { vp.setPointerCapture(e.pointerId); } catch {}
      bsEnsureRAF();
    });
    vp.addEventListener('pointermove', (e) => {
      if (!bs.dragging || e.pointerId !== bs.pid) return;
      const dx = e.clientX - bs.startX;
      if (!bs.dragMoved && Math.abs(dx) < 6) return;
      bs.dragMoved = true;
      const now = performance.now();
      const dt = Math.max(1, now - bs.lastT);
      bs.velocity = (e.clientX - bs.lastX) / dt * 16;
      bs.lastX = e.clientX; bs.lastT = now;
      bs.current = bs.startPos - dx;
      bs.target = bs.current;
      bsEnsureRAF();
      e.preventDefault();
    });
    const endDrag = () => {
      if (!bs.dragging) return;
      const moved = bs.dragMoved;
      bs.dragging = false;
      vp.classList.remove('dragging');
      try { vp.releasePointerCapture(bs.pid); } catch {}
      if (moved) {
        const momentum = Math.max(-bs.step * 1.6, Math.min(bs.step * 1.6, -bs.velocity * 14));
        bs.target = bs.current + momentum;
        bsSnap();
        vp._dragJustEnded = Date.now();
      } else {
        bs.target = bs.startPos; bs.current = bs.startPos; bsEnsureRAF();
      }
    };
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);
    vp.addEventListener('dragstart', (e) => e.preventDefault());

    // Cegah klik tak sengaja setelah drag
    vp.addEventListener('click', (e) => {
      if (Date.now() - (vp._dragJustEnded || 0) < 260) {
        e.preventDefault(); e.stopPropagation();
      }
    }, true);

    // Desktop: geser pakai roda mouse/trackpad (looping, mengalir)
    vp.addEventListener('wheel', (e) => {
      if (!bs.items.length) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      const scaled = Math.max(-bs.step * 1.2, Math.min(bs.step * 1.2, delta * 1.1));
      bs.target += scaled;
      bsEnsureRAF();
      clearTimeout(bs.wheelTimer);
      bs.wheelTimer = setTimeout(() => { bsSnap(); }, 140);
    }, { passive: false });

    window.addEventListener('resize', () => {
      clearTimeout(bs._resizeTimer);
      bs._resizeTimer = setTimeout(() => {
        const n = bs.items.length; if (!n) return;
        const real = bsMod(Math.round(bs.current / bs.step), n);
        bsLayout(real);
      }, 120);
    });
  }

  function renderBestSellers() {
    const track = $('#bestSellerTrack');
    const vp = $('#bsViewport');
    if (!track || !vp) return;
    try {
      bs.items = getBestSellerProducts();
      if (!bs.items.length) {
        track.innerHTML = '<div class="empty-state" style="padding:30px 0;">Belum ada produk.</div>';
        const dots = $('#bsDots'); if (dots) dots.innerHTML = '';
        return;
      }
      bsBuildDots();
      bsLayout(0);
      bsBind();
      bsApply(true);
    } catch (err) {
      console.error('Best seller render error:', err);
      track.innerHTML = (products || []).slice(0, 4).map(bsCard).join('');
    }
  }

  function renderCategoryOptions() {
    const container = $('#catOptions');
    if (!container) return;
    container.innerHTML = CATEGORIES.map((cat, i) => {
      const count = cat.value === 'Semua' ? products.length : products.filter(p => p.category === cat.value).length;
      const selected = activeFilter === cat.value;
      return `
        <button type="button" class="cat-option" id="cat-opt-${i}" role="option" aria-selected="${selected}" data-category="${C.escapeHTML(cat.value)}">
          <span class="cat-opt-icon">${iconSvg(cat.icon)}</span>
          <span class="cat-opt-name">${cat.label}</span>
          <span class="cat-opt-count">${count}</span>
          ${CHECK_SVG}
        </button>`;
    }).join('');
    syncFilterUI();
  }

  function syncFilterUI() {
    const cat = CATEGORIES.find(c => c.value === activeFilter) || CATEGORIES[0];
    setText('catTriggerText', cat.label);
    const triggerIcon = $('#catTriggerIcon');
    if (triggerIcon) triggerIcon.innerHTML = iconSvg(cat.icon);
    $$('.cat-option').forEach(opt => {
      opt.setAttribute('aria-selected', String(opt.getAttribute('data-category') === activeFilter));
    });
    $$('.occasion-card[data-filter]').forEach(card => {
      card.classList.toggle('active', card.dataset.filter === activeFilter);
    });
    $$('.mobile-cat-chip').forEach(chip => {
      const on = chip.getAttribute('data-category') === activeFilter;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-selected', String(on));
      if (on) chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    });
  }

  function setFilter(cat, scroll = true) {
    activeFilter = cat;
    showAll = false;
    syncFilterUI();
    renderProducts();
    if (scroll && els.koleksi) els.koleksi.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let focusedCatIndex = -1;
  const catDropdownEl = () => $('#categoryDropdown');
  const catTriggerEl = () => $('#catTrigger');

  function openCatDropdown() {
    const dd = catDropdownEl();
    if (!dd) return;
    dd.classList.add('open');
    catTriggerEl().setAttribute('aria-expanded', 'true');
    focusedCatIndex = CATEGORIES.findIndex(c => c.value === activeFilter);
    setFocusedCatOption(focusedCatIndex);
  }

  function closeCatDropdown(returnFocus = false) {
    const dd = catDropdownEl();
    if (!dd) return;
    dd.classList.remove('open');
    catTriggerEl().setAttribute('aria-expanded', 'false');
    $$('.cat-option', dd).forEach(o => o.classList.remove('focused'));
    const listbox = $('#catOptions');
    if (listbox) listbox.setAttribute('aria-activedescendant', '');
    focusedCatIndex = -1;
    if (returnFocus) catTriggerEl().focus();
  }

  function setFocusedCatOption(index) {
    const opts = $$('.cat-option');
    if (!opts.length) return;
    focusedCatIndex = (index + opts.length) % opts.length;
    opts.forEach((o, i) => o.classList.toggle('focused', i === focusedCatIndex));
    const listbox = $('#catOptions');
    if (listbox) listbox.setAttribute('aria-activedescendant', opts[focusedCatIndex].id);
    opts[focusedCatIndex].scrollIntoView({ block: 'nearest' });
  }

  let mobileKoleksiBound = false;
  function bindMobileKoleksi() {
    if (mobileKoleksiBound) return;
    mobileKoleksiBound = true;
    const mobileChips = $('#mobileCatChips');
    if (mobileChips) {
      mobileChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.mobile-cat-chip');
        if (chip) setFilter(chip.getAttribute('data-category'), false);
      });
    }
    const mkDots = $('#mkDots');
    if (mkDots) {
      mkDots.addEventListener('click', (e) => {
        const dot = e.target.closest('.mk-dot');
        if (dot) mkGoIndex(Number(dot.getAttribute('data-mk-index')));
      });
    }
  }

  function bindFilters() {
    renderCategoryOptions();
    renderMobileCatChips();
    bindMobileKoleksi();
    const trigger = catTriggerEl();
    if (trigger) {
      trigger.addEventListener('click', () => {
        if (catDropdownEl().classList.contains('open')) closeCatDropdown();
        else openCatDropdown();
      });
      trigger.addEventListener('keydown', (e) => {
        const isOpen = catDropdownEl().classList.contains('open');
        if (e.key === 'Escape') {
          if (isOpen) { closeCatDropdown(true); e.preventDefault(); }
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isOpen) {
            openCatDropdown();
          } else {
            setFocusedCatOption(focusedCatIndex + (e.key === 'ArrowDown' ? 1 : -1));
          }
        } else if (e.key === 'Enter' || e.key === ' ') {
          if (isOpen) {
            e.preventDefault();
            const opt = $$('.cat-option')[focusedCatIndex];
            if (opt) {
              setFilter(opt.getAttribute('data-category'), false);
              closeCatDropdown(true);
            }
          }
        }
      });
    }
    $$('.cat-option').forEach(opt => {
      opt.addEventListener('click', () => {
        setFilter(opt.getAttribute('data-category'), false);
        closeCatDropdown(true);
      });
    });
    document.addEventListener('click', (e) => {
      const dd = catDropdownEl();
      if (dd && dd.classList.contains('open') && !dd.contains(e.target)) closeCatDropdown();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeCatDropdown();
    });
    $$('.occasion-card[data-filter]').forEach(card => {
      card.addEventListener('click', () => setFilter(card.dataset.filter));
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter') setFilter(card.dataset.filter); });
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
    });
    if (els.loadMoreBtn) {
      els.loadMoreBtn.addEventListener('click', () => {
        showAll = !showAll;
        renderProducts();
        if (showAll) {
          els.loadMoreBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else if (els.koleksi) {
          els.koleksi.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  function bindSearch() {
    const inputs = ['#searchInput', '#searchInputMobile'].map(s => $(s)).filter(Boolean);
    inputs.forEach(inp => {
      inp.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        inputs.forEach(other => { if (other !== e.target) other.value = searchQuery; });
        renderProducts();
      });
    });
  }

  const normalizePreviewUrl = (raw) => {
    let value = String(raw || '').trim();
    if (!value) return '';
    if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
    try {
      const parsed = new URL(value);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
    } catch { return ''; }
  };
  function openPreview(id) {
    const product = id === 'current' ? currentProduct : products.find(x => x.id === id);
    if (!product) return;
    const url = normalizePreviewUrl(product.previewUrl);
    if (!url) {
      C.toast('Link preview pada tema ini belum diatur.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  // Product modal
  const pModal = $('#productModal');
  const DEFAULT_REGULAR_FEATURES = ['Edit Nama Tamu Undangan'];
  const DEFAULT_PREMIUM_FEATURES = [
    'Dapat Custom : Nama Mempelai',
    'Foto Kedua Mempelai',
    'Informasi Mempelai',
    'Kisah Mempelai',
    'Event dan maps',
    'Album',
    'Wedding Gift',
    'dll'
  ];
  const getPackageFeatures = (p, pkgId) => {
    if (!p) return [];
    if (pkgId === 'premium') {
      return Array.isArray(p.premiumFeatures) && p.premiumFeatures.length
        ? p.premiumFeatures : DEFAULT_PREMIUM_FEATURES;
    }
    if (Array.isArray(p.regularFeatures) && p.regularFeatures.length) return p.regularFeatures;
    if (Array.isArray(p.features) && p.features.length) return p.features;
    return DEFAULT_REGULAR_FEATURES;
  };
  const hasPremium = (p) => !!(p && p.premiumEnabled !== false && Number(p.premiumPrice) > 0);
  const getPremiumPrice = (p) => hasPremium(p) ? Number(p.premiumPrice) : 0;
  const getPremiumAdd = (p) => hasPremium(p)
    ? Number(p.premiumAdd != null ? p.premiumAdd : Math.max(0, Number(p.premiumPrice) - Number(p.price)))
    : 0;
  const getSelectedPackage = () => {
    const pkgId = (document.querySelector('input[name="invitePackage"]:checked') || {}).value || 'standar';
    if (pkgId === 'premium' && hasPremium(currentProduct)) {
      return {
        id: 'premium', name: 'Undangan Paket Premium', price: getPremiumPrice(currentProduct),
        premiumAdd: getPremiumAdd(currentProduct),
        premiumCommissionPct: Number(currentProduct.premiumCommissionPct || 0)
      };
    }
    return { id: 'standar', name: 'Undangan Paket Standar', price: currentProduct ? currentProduct.price : 0 };
  };
  const updateModalPackageUI = () => {
    if (!currentProduct) return;
    const pkg = getSelectedPackage();
    $('#modalPrice').innerHTML = pkg.id === 'standar'
      ? `${C.fmtIDR(pkg.price)} <small>${C.fmtIDR(currentProduct.originalPrice)}</small>`
      : C.fmtIDR(pkg.price);
    $$('.package-option').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-package') === pkg.id);
    });
    $('#modalFeatures').innerHTML = getPackageFeatures(currentProduct, pkg.id)
      .map(f => `<span class="feature-tag">${C.escapeHTML(f)}</span>`).join('');
  };
  function trackProductClick(id) {
    if (!id) return;
    try {
      const key = `connvite_product_metrics_${id}`;
      const m = JSON.parse(localStorage.getItem(key) || '{}') || {};
      m.clicks = Number(m.clicks || 0) + 1;
      m.lastClickedAt = new Date().toISOString();
      localStorage.setItem(key, JSON.stringify(m));
    } catch {}
  }

  function openProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    trackProductClick(id);
    currentProduct = p;
    setText('modalCat', p.category);
    setText('modalName', p.name);
    setText('modalDesc', p.description);
    setText('pkgStandarPrice', C.fmtIDR(p.price));
    setText('pkgPremiumPrice', hasPremium(p) ? C.fmtIDR(getPremiumPrice(p)) : '-');
    setText('pkgStandarFeatures', getPackageFeatures(p, 'standar').join(' · '));
    setText('pkgPremiumFeatures', getPackageFeatures(p, 'premium').join(' · '));
    $('#premiumPackageOption').style.display = hasPremium(p) ? '' : 'none';
    const standarRadio = document.querySelector('input[name="invitePackage"][value="standar"]');
    if (standarRadio) standarRadio.checked = true;
    const prev = $('#modalPreview');
    prev.className = 'modal-preview thumb-art ' + toneClass(p.previewTone);
    prev.innerHTML = `
      ${p.image ? `<img class="product-img" src="${C.escapeHTML(p.image)}" alt="${C.escapeHTML(p.name)}">` : ''}
      <div class="mini-invite" ${p.image ? 'style="display:none;"' : ''}>
        <p class="mi-label">Undangan Digital</p>
        <div class="mi-name" id="modalPreviewName">${C.escapeHTML(p.name.split(' ')[0])}<em>${C.escapeHTML(p.name.split(' ').slice(1).join(' ') || '')}</em></div>
        <div class="mi-line"></div>
        <p class="mi-cat" id="modalPreviewCat">${C.escapeHTML(p.category)}</p>
      </div>`;
    updateModalPackageUI();
    pModal.classList.add('open');
    pModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeProductModal() {
    pModal.classList.remove('open');
    pModal.setAttribute('aria-hidden', 'true');
    if (!$('#checkoutModal').classList.contains('open') && !els.cartDrawer.classList.contains('open')) document.body.style.overflow = '';
  }
  $$('input[name="invitePackage"]').forEach(radio => radio.addEventListener('change', updateModalPackageUI));
  $('#modalAddCart').addEventListener('click', () => {
    if (!currentProduct) return;
    const pkg = getSelectedPackage();
    C.addToCart(slug, currentProduct, 1, pkg);
    updateCartUI();
    C.toast(`"${currentProduct.name}" (${pkg.name}) ditambahkan ke keranjang.`);
  });
  $('#modalOrderNow').addEventListener('click', () => {
    if (!currentProduct) return;
    const pkg = getSelectedPackage();
    const cart = C.getCart(slug);
    const key = `${currentProduct.id}:${pkg.id}`;
    if (!cart.find(i => (i.key || i.productId) === key)) {
      C.addToCart(slug, currentProduct, 1, pkg);
      updateCartUI();
    }
    closeProductModal();
    openCheckout();
  });
  $$('[data-close-product]').forEach(b => b.addEventListener('click', closeProductModal));
  pModal.addEventListener('click', (e) => { if (e.target === pModal) closeProductModal(); });

  $('#modalPreviewBtn').addEventListener('click', () => openPreview('current'));

  document.addEventListener('click', (e) => {
    const preview = e.target.closest('[data-preview-product]');
    if (preview) {
      e.stopPropagation();
      openPreview(preview.getAttribute('data-preview-product'));
      return;
    }
    const opener = e.target.closest('[data-open-product]');
    if (opener) { openProduct(opener.getAttribute('data-open-product')); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeProductModal(); closeCheckout(); closeCart(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open-product].thumb-art')) {
      e.preventDefault(); openProduct(e.target.getAttribute('data-open-product'));
    }
  });
  // Cart
  function updateCartUI() {
    const cart = C.getCart(slug);
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    els.cartCount.textContent = count;
    els.cartCount.setAttribute('data-count', String(count));
    els.cartTotal.textContent = C.fmtIDR(total);
    els.cartStoreLabel.textContent = store ? store.name : 'toko ini';

    if (!cart.length) {
      els.cartItems.innerHTML = '<div class="cart-empty">Keranjang masih kosong.<br>Pilih tema undangan favoritmu dulu ya.</div>';
      return;
    }
    els.cartItems.innerHTML = cart.map(item => `
      <div class="cart-item">
        <div class="cart-item-thumb thumb-art ${toneClass(item.tone)}">
          <span style="font-size:11px;text-align:center;padding:6px;line-height:1.4;">${C.escapeHTML(item.name.split(' ')[0])}</span>
        </div>
        <div class="cart-item-info">
          <h4>${C.escapeHTML(item.name)}</h4>
          <p>${C.escapeHTML(item.packageName || 'Undangan Paket Standar')} &middot; Qty ${item.qty}</p>
          <div class="cart-item-price">${C.fmtIDR(item.price * item.qty)}</div>
          <button class="cart-remove" data-remove-item="${C.escapeHTML(item.key || item.productId)}">Hapus</button>
        </div>
      </div>
    `).join('');
  }

  function openCart() {
    els.cartDrawer.classList.add('open');
    els.cartDrawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeCart() {
    els.cartDrawer.classList.remove('open');
    els.cartDrawer.setAttribute('aria-hidden', 'true');
    if (!pModal.classList.contains('open') && !$('#checkoutModal').classList.contains('open')) document.body.style.overflow = '';
  }

  $('#cartBtn').addEventListener('click', openCart);
  $('#cartClose').addEventListener('click', closeCart);
  $('#cartOverlay').addEventListener('click', closeCart);
  els.cartItems.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-item]');
    if (!btn) return;
    C.removeFromCart(slug, btn.getAttribute('data-remove-item'));
    updateCartUI();
  });

  // Checkout
  const cModal = $('#checkoutModal');
  const cForm = $('#checkoutForm');
  const cPayment = $('#checkoutPayment');
  const cSuccess = $('#checkoutSuccess');
  let pendingOrder = null;
  let selectedPayMethod = 'SeaBank';
  function openCheckout() {
    const cart = C.getCart(slug);
    if (!cart.length) { C.toast('Keranjang masih kosong.', 'error'); return; }
    closeCart();
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const itemsHtml = cart.map(i => `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;"><span>${C.escapeHTML(i.name)} <span style="color:#8A8F85;">(${C.escapeHTML(i.packageName || 'Undangan Paket Standar')}) x${i.qty}</span></span><span style="font-weight:600;">${C.fmtIDR(i.price * i.qty)}</span></div>`).join('');
    $('#checkoutSummary').innerHTML = `
      <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#A0604A;margin-bottom:10px;">Ringkasan Pesanan</div>
      ${itemsHtml}
      <div style="display:flex;justify-content:space-between;gap:12px;padding-top:10px;margin-top:8px;border-top:1px dashed #DDD5CD;font-weight:700;"><span>Total</span><span style="color:var(--sage);">${C.fmtIDR(total)}</span></div>
      <div style="margin-top:10px;font-size:12px;color:var(--muted);">Toko: <strong style="color:var(--ink);">${C.escapeHTML(store ? store.name : 'Connvite')}</strong></div>
    `;
    $('#orderStoreSlug').value = slug;
    pendingOrder = null;
    selectedPayMethod = 'SeaBank';
    cForm.style.display = 'block';
    cPayment.style.display = 'none';
    cSuccess.style.display = 'none';
    cForm.reset();
    cModal.classList.add('open');
    cModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeCheckout() {
    cModal.classList.remove('open');
    cModal.setAttribute('aria-hidden', 'true');
    if (!pModal.classList.contains('open') && !els.cartDrawer.classList.contains('open')) document.body.style.overflow = '';
  }
  $$('[data-close-checkout]').forEach(b => b.addEventListener('click', closeCheckout));
  cModal.addEventListener('click', (e) => { if (e.target === cModal) closeCheckout(); });
  $('#cartCheckoutBtn').addEventListener('click', openCheckout);

  cForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#orderName').value.trim();
    const wa = $('#orderWhatsApp').value.trim();
    const eventDate = $('#orderEventDate').value;
    const note = $('#orderNote').value.trim();
    const cart = C.getCart(slug);
    if (!name || !wa || !eventDate) { C.toast('Lengkapi nama, WhatsApp, dan tanggal acara.', 'error'); return; }
    if (!cart.length) { C.toast('Keranjang kosong.', 'error'); return; }

    const orders = await C.seedOrders();
    const seq = 1000 + orders.length + 1 + Math.floor(Math.random() * 20);
    const orderId = 'ORD-' + seq;
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const productNames = cart.map(i => `${i.name} — ${i.packageName || 'Undangan Paket Standar'}` + (i.qty > 1 ? ` (x${i.qty})` : '')).join(', ');
    const commissionRate = (store && store.commissionRate != null) ? store.commissionRate : 0;
    const regularBase = cart.reduce((s, i) => s + Number(i.basePrice != null
      ? i.basePrice : (i.price - Number(i.premiumAdd || 0))) * i.qty, 0);
    const premiumExtraCommission = cart.reduce((sum, i) => sum + (i.packageId === 'premium'
      ? Math.round(Number(i.premiumAdd || 0) * (Number(i.premiumCommissionPct || 0) / 100) * i.qty) : 0), 0);
    const commission = slug === 'officialstore'
      ? 0 : Math.round(regularBase * commissionRate) + premiumExtraCommission;

    const order = {
      id: orderId,
      date: new Date().toISOString().slice(0, 10),
      storeSlug: slug,
      storeName: store ? store.name : 'Connvite Official Store',
      customerName: name,
      whatsapp: wa,
      eventDate: eventDate,
      productName: productNames,
      qty: cart.reduce((s, i) => s + i.qty, 0),
      total: total,
      commission: commission,
      status: 'Menunggu Pembayaran',
      note: note
    };
    await C.addOrder(order);
    C.clearCart(slug);
    updateCartUI();

    pendingOrder = order;
    cForm.style.display = 'none';
    cPayment.style.display = 'block';
    cSuccess.style.display = 'none';
    updateWaConfirm();
    C.toast('Pesanan berhasil dicatat. Lanjutkan ke pembayaran & konfirmasi WhatsApp.');
  });

  const formatWaNumber = (raw) => {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('0')) d = '62' + d.slice(1);
    return d;
  };
  function updateWaConfirm() {
    if (!pendingOrder) return;
    const adminWa = slug === 'officialstore' ? C.getAdminWhatsapp() : (store && store.phone ? store.phone : '');
    const btn = $('#checkoutWaBtn');
    const warn = $('#checkoutWaWarning');
    const method = selectedPayMethod;
    const message = [
      `Halo ${slug === 'officialstore' ? 'Admin Connvel' : (store ? store.name : 'Admin')}, saya ingin konfirmasi pembayaran pesanan:`,
      `ID Pesanan: ${pendingOrder.id}`,
      `Toko: ${pendingOrder.storeName}`,
      `Nama Pemesan: ${pendingOrder.customerName}`,
      `No. WhatsApp: ${pendingOrder.whatsapp}`,
      `Tanggal Acara: ${C.fmtDate(pendingOrder.eventDate)}`,
      `Produk: ${pendingOrder.productName}`,
      `Total: ${C.fmtIDR(pendingOrder.total)}`,
      `Metode Pembayaran: ${method}`,
      'Harap sertakan bukti pembayaran berupa foto transaksi/struk agar produk dapat segera diproses.'
    ].join('\n');
    const wa = formatWaNumber(adminWa);
    if (wa) {
      btn.href = `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
      btn.style.pointerEvents = '';
      btn.style.opacity = '';
      warn.style.display = 'none';
    } else {
      btn.removeAttribute('href');
      btn.style.pointerEvents = 'none';
      btn.style.opacity = '.55';
      warn.style.display = 'block';
      warn.textContent = slug === 'officialstore'
        ? 'Nomor WhatsApp Admin Utama belum diatur. Silakan atur di Dashboard Admin Utama → Manajemen Produk → Nomor WhatsApp Admin Utama.'
        : 'Nomor WhatsApp mitra belum tersedia.';
    }
    $$('.pay-option').forEach(el => {
      const active = el.getAttribute('data-pay-method') === method;
      el.style.borderColor = active ? 'var(--sage)' : 'var(--line)';
      el.style.background = active ? '#F1F5ED' : '#FAF6F2';
    });
  }
  $$('.pay-option').forEach(el => el.addEventListener('click', (e) => {
    if (e.target.closest('[data-copy]')) return;
    selectedPayMethod = el.getAttribute('data-pay-method');
    updateWaConfirm();
  }));
  $('#checkoutEditBtn').addEventListener('click', async () => {
    if (pendingOrder) {
      const orders = await C.seedOrders();
      C.saveOrders(orders.filter(o => o.id !== pendingOrder.id));
      pendingOrder = null;
    }
    cPayment.style.display = 'none';
    cForm.style.display = 'block';
  });
  $('#checkoutWaBtn').addEventListener('click', () => {
    if (!pendingOrder) return;
    cPayment.style.display = 'none';
    cSuccess.style.display = 'block';
    $('#checkoutOrderId').textContent = 'Nomor pesanan: ' + pendingOrder.id;
  });

  // Newsletter (kabar terbaru)
  $('#newsletterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('#newsletterEmail').value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { C.toast('Masukkan email yang valid.', 'error'); return; }
    const key = 'connvite_newsletter';
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch { list = []; }
    if (list.some(x => (x.email || '').toLowerCase() === email)) {
      C.toast('Email ini sudah terdaftar untuk kabar terbaru.');
      $('#newsletterEmail').value = '';
      return;
    }
    list.unshift({
      id: 'NEWS-' + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      email,
      source: 'store',
      storeSlug: slug,
      storeName: (store && store.name) ? store.name : 'Connvite Store',
      status: 'Baru'
    });
    localStorage.setItem(key, JSON.stringify(list));
    $('#newsletterEmail').value = '';
    C.toast('Terima kasih! Email kamu sudah terdaftar untuk kabar terbaru.');
  });
  async function resolveStore() {
    if (slug === 'officialstore') {
      return {
        slug: 'officialstore',
        name: 'Connvite Official Store',
        owner: 'Connvel Team',
        isOfficial: true,
        commissionRate: 0
      };
    }
    const localAff = C.getAffiliatesLS();
    let affiliates = (localAff && Array.isArray(localAff)) ? localAff : [];
    if (!affiliates.length) {
      try { affiliates = await C.loadAffiliates(); } catch { affiliates = []; }
    }
    const found = affiliates.find(a => a.slug === slug);
    if (found) {
      return {
        slug: found.slug,
        name: found.name,
        owner: found.owner,
        isOfficial: false,
        commissionRate: found.commissionRate != null ? found.commissionRate : 0.09,
        status: found.status,
        phone: found.phone,
        bio: found.bio
      };
    }
    // Fallback aman: jangan blokir toko hanya karena data lokal/fetch bermasalah.
    return {
      slug,
      name: slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      owner: 'Mitra Connvite',
      isOfficial: false,
      commissionRate: 0.09,
      bio: ''
    };
  }

  function applyStoreIdentity() {
    const isOfficial = store.isOfficial;
    document.title = `${store.name} — Connvite Store`;
    setText('brandName', isOfficial ? 'Connvite' : store.name);
    setText('brandSub', isOfficial ? 'by Connvel Team' : 'Powered by Connvite');
    setText('storeLabel', isOfficial ? 'Official Store' : 'Toko Affiliate Mitra');
    setText('storeName', store.name);
    setText('storeAvatar', (store.name || 'C').trim().charAt(0).toUpperCase());

    const pill = $('#storePill');
    if (isOfficial) {
      pill.style.display = 'none';
      setText('heroBadgeText', 'Koleksi Undangan Digital Connvite');
      $('#heroTitle').innerHTML = 'Bagikan kabar bahagia dengan cara yang <span class="italic">lebih indah.</span>';
      setText('heroDesc', 'Pilih tema undangan digital favoritmu, personalisasi detail acara, dan sebarkan ke tamu dengan mudah. Dibuat hangat oleh Connvel Team.');
      setText('announceText', 'Gratis panduan personalisasi nama tamu untuk setiap pemesanan undangan digital Connvite.');
    } else {
      pill.style.display = 'inline-flex';
      pill.textContent = 'Mitra Affiliate Connvite';
      setText('heroBadgeText', `Toko milik ${store.name}`);
      $('#heroTitle').innerHTML = `Rayakan momen spesial dengan undangan dari <span class="italic">${C.escapeHTML(store.name)}.</span>`;
      setText('heroDesc', `${store.bio ? C.escapeHTML(store.bio) + ' ' : ''}Pilih tema undangan digital favoritmu dan pesan langsung melalui halaman toko ini. Setiap pesanan tercatat aman untuk toko ${C.escapeHTML(store.name)}.`);
      setText('announceText', `Kamu sedang berbelanja di toko affiliate ${store.name}. Pesananmu akan tercatat untuk toko ini.`);
    }

    // Footer/store label
    els.cartStoreLabel.textContent = store.name;
  }

  function showNotFound() {
    document.title = 'Toko Tidak Ditemukan — Connvite';
    els.main.style.display = 'none';
    els.notFound.style.display = 'block';
    $('#cartBtn').style.display = 'none';
    setText('brandName', 'Connvite');
    setText('brandSub', 'by Connvel Team');
  }

  window.addEventListener('connvite:sync', async () => {
    try { products = await C.loadProducts(); }
    catch { return; }
    if (!Array.isArray(products)) return;
    bindFilters();
    renderProducts();
    renderBestSellers();
    updateCartUI();
  });

  async function init() {
    await C.syncReady;
    C.initMobileNav();
    C.bindCopyButtons();

    store = await resolveStore();
    if (!store) {
      showNotFound();
      return;
    }

    applyStoreIdentity();
    try { products = await C.loadProducts(); }
    catch (e) { console.error('loadProducts failed:', e); products = []; }
    if (!Array.isArray(products)) products = [];
    bindFilters();
    bindSearch();
    renderProducts();
    renderBestSellers();
    updateCartUI();
  }

  init().catch((err) => {
    console.error(err);
    C.toast('Gagal memuat toko. Coba muat ulang halaman.', 'error');
  });
})();
