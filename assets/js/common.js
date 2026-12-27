/* Connvite shared utilities */
window.Connvite = (() => {
  const fmtIDR = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
  const fmtDate = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const escapeHTML = (str) => String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const toast = (msg, type = 'success') => {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  };

  const getStoreSlug = () => {
    const m = window.location.pathname.match(/^\/store\/([^\/?#]+)/);
    return m ? decodeURIComponent(m[1]).toLowerCase() : null;
  };

  const cartKey = (slug) => `connvite_cart_${slug}`;

  const getCart = (slug) => {
    try { return JSON.parse(localStorage.getItem(cartKey(slug)) || '[]'); }
    catch { return []; }
  };
  const saveCart = (slug, items) => localStorage.setItem(cartKey(slug), JSON.stringify(items));
  const addToCart = (slug, product, qty = 1, pkg = null) => {
    const cart = getCart(slug);
    const packageId = pkg ? pkg.id : 'standar';
    const key = `${product.id}:${packageId}`;
    const found = cart.find(i => (i.key || i.productId) === key);
    if (found) found.qty += qty;
    else cart.push({
      key,
      productId: product.id,
      packageId,
      packageName: pkg ? pkg.name : 'Undangan Paket Standar',
      name: product.name,
      price: pkg ? pkg.price : product.price,
      basePrice: product.price,
      premiumAdd: pkg && pkg.id === 'premium' ? Number(pkg.premiumAdd || 0) : 0,
      premiumCommissionPct: pkg && pkg.id === 'premium' ? Number(pkg.premiumCommissionPct || 0) : 0,
      category: product.category,
      tone: product.previewTone || 'sage',
      qty: qty,
      storeSlug: slug
    });
    saveCart(slug, cart);
    return cart;
  };
  const removeFromCart = (slug, key) => {
    const cart = getCart(slug).filter(i => (i.key || i.productId) !== key);
    saveCart(slug, cart);
    return cart;
  };
  const cartCount = (slug) => getCart(slug).reduce((s, i) => s + i.qty, 0);
  const cartTotal = (slug) => getCart(slug).reduce((s, i) => s + i.price * i.qty, 0);
  const clearCart = (slug) => saveCart(slug, []);

  const getOrders = () => {
    try { return JSON.parse(localStorage.getItem('connvite_orders') || 'null'); }
    catch { return null; }
  };
  const saveOrders = (orders) => localStorage.setItem('connvite_orders', JSON.stringify(orders));
  const seedOrders = async () => {
    await syncReady;
    const existing = getOrders();
    if (existing && Array.isArray(existing)) return existing;
    const res = await fetch('/data/orders.json');
    const data = await res.json();
    saveOrders(data);
    return data;
  };
  const addOrder = async (order) => {
    const orders = await seedOrders();
    orders.unshift(order);
    saveOrders(orders);
    return orders;
  };

  const currentWibPeriod = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);
  const periodOf = (dateStr) => {
    const s = String(dateStr || '');
    return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : currentWibPeriod();
  };

  const COMMISSION_LEDGER_KEY = 'connvite_commission_ledger';
  const getCommissionLedger = () => {
    try {
      const v = JSON.parse(localStorage.getItem(COMMISSION_LEDGER_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const saveCommissionLedger = (list) => localStorage.setItem(COMMISSION_LEDGER_KEY, JSON.stringify(list));
  const addCommissionEntry = (entry) => {
    if (entry && entry.storeSlug === 'officialstore') return getCommissionLedger();
    const list = getCommissionLedger();
    const item = { ...entry, period: periodOf(entry.confirmedAt || entry.date) };
    const idx = list.findIndex(e => e.orderId === entry.orderId);
    if (idx !== -1) list[idx] = item;
    else list.unshift(item);
    saveCommissionLedger(list);
    return list;
  };
  const removeCommissionEntry = (orderId) => {
    const list = getCommissionLedger().filter(e => e.orderId !== orderId);
    saveCommissionLedger(list);
    return list;
  };
  const confirmedCommissions = (orders, slug, period = currentWibPeriod()) => {
    const ledger = getCommissionLedger();
    const seen = new Set(ledger.map(e => e.orderId));
    let total = ledger
      .filter(e => e.storeSlug === slug && e.storeSlug !== 'officialstore' && periodOf(e.confirmedAt || e.date || e.period) === period)
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    orders.forEach(o => {
      if (o.storeSlug === slug && o.storeSlug !== 'officialstore' && o.commissionConfirmed && !seen.has(o.id)
        && periodOf(o.paymentConfirmedAt || o.date) === period) {
        total += Number(o.commission || 0);
      }
    });
    return total;
  };

  const WITHDRAWALS_KEY = 'connvite_withdrawals';
  const getWithdrawals = () => {
    try { return JSON.parse(localStorage.getItem(WITHDRAWALS_KEY) || '[]'); }
    catch { return []; }
  };
  const saveWithdrawals = (list) => localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(list));
  const addWithdrawal = (item) => {
    const list = getWithdrawals();
    list.unshift({ ...item, period: periodOf(item.date) });
    saveWithdrawals(list);
    return list;
  };

  const WITHDRAWAL_DEDUCTIONS_KEY = 'connvite_withdrawal_deductions';
  const getWithdrawalDeductions = () => {
    try {
      const v = JSON.parse(localStorage.getItem(WITHDRAWAL_DEDUCTIONS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const addWithdrawalDeduction = (w) => {
    const list = getWithdrawalDeductions();
    if (list.some(d => d.id === w.id)) return list;
    const entry = {
      id: w.id,
      storeSlug: w.storeSlug,
      amount: Number(w.amount || 0),
      date: w.date || new Date().toISOString().slice(0, 10),
      period: periodOf(w.date)
    };
    list.unshift(entry);
    localStorage.setItem(WITHDRAWAL_DEDUCTIONS_KEY, JSON.stringify(list));
    return list;
  };

  const commissionBalances = (orders, slug, period = currentWibPeriod()) => {
    const confirmed = confirmedCommissions(orders, slug, period);
    const mine = getWithdrawals().filter(w => w.storeSlug === slug && periodOf(w.date || w.period) === period);
    const paid = mine.filter(w => w.status === 'Dibayar' || w.status === 'Dihapus Admin')
      .reduce((s, w) => s + Number(w.amount || 0), 0);
    const pending = mine.filter(w => w.status === 'Menunggu').reduce((s, w) => s + Number(w.amount || 0), 0);
    const removed = getWithdrawalDeductions()
      .filter(d => d.storeSlug === slug && periodOf(d.date || d.period) === period)
      .reduce((s, d) => s + Number(d.amount || 0), 0);
    return { confirmed, paid, pending, removed, available: Math.max(0, confirmed - paid - pending - removed) };
  };

  const PRODUCTS_KEY = 'connvite_products_v2';
  const getProductsLS = () => {
    try { return JSON.parse(localStorage.getItem(PRODUCTS_KEY) || 'null'); }
    catch { return null; }
  };
  const saveProductsLS = (p) => localStorage.setItem(PRODUCTS_KEY, JSON.stringify(p));
  const loadProducts = async () => {
    await syncReady;
    const local = getProductsLS();
    if (local && Array.isArray(local) && local.length) return local;
    try {
      const res = await fetch('/data/products.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      if (list.length) saveProductsLS(list);
      return list;
    } catch (e) {
      if (local && Array.isArray(local)) return local;
      console.warn('loadProducts fallback:', e);
      return [];
    }
  };

  const getAffiliatesLS = () => {
    try { return JSON.parse(localStorage.getItem('connvite_affiliates') || 'null'); }
    catch { return null; }
  };
  const saveAffiliatesLS = (a) => localStorage.setItem('connvite_affiliates', JSON.stringify(a));
  const loadAffiliates = async () => {
    await syncReady;
    const local = getAffiliatesLS();
    if (local && Array.isArray(local)) return local;
    try {
      const res = await fetch('/data/affiliates.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      saveAffiliatesLS(list);
      return list;
    } catch (e) {
      if (local && Array.isArray(local)) return local;
      console.warn('loadAffiliates fallback:', e);
      return [];
    }
  };

  const initMobileNav = () => {
    const btn = document.querySelector('[data-menu-toggle]');
    const menu = document.querySelector('[data-mobile-menu]');
    if (!btn || !menu) return;
    btn.addEventListener('click', () => {
      menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', menu.classList.contains('open') ? 'true' : 'false');
    });
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => menu.classList.remove('open')));
  };

  const bindCopyButtons = () => {
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-copy]');
      if (!btn) return;
      const text = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(text);
        toast('Berhasil disalin.');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove();
        toast('Berhasil disalin.');
      }
    });
  };

  const ADMIN_WA_KEY = 'connvite_admin_whatsapp';
  const getAdminWhatsapp = () => {
    try { return String(localStorage.getItem(ADMIN_WA_KEY) || '').trim(); } catch { return ''; }
  };
  const saveAdminWhatsapp = (value) => {
    const clean = String(value || '').replace(/[^\d+]/g, '').trim();
    localStorage.setItem(ADMIN_WA_KEY, clean);
    return clean;
  };

  const NAV_SEEN_KEY = 'connvite_nav_seen_v1';
  const getNavSeen = () => {
    try {
      const v = JSON.parse(localStorage.getItem(NAV_SEEN_KEY) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch { return {}; }
  };
  const syncNavDots = (scope, signals, activeTab, markActive = false) => {
    const all = getNavSeen();
    const state = all[scope] || { baseline: {} };
    const baseline = { ...(state.baseline || {}) };
    Object.entries(signals || {}).forEach(([tab, sig]) => {
      const current = String(sig || '');
      const seen = baseline[tab];
      const hasProgress = seen === undefined ? !!current : (seen !== current && !!current);
      const show = hasProgress && tab !== activeTab;
      document.querySelectorAll(`[data-tab="${tab}"]`).forEach(btn => {
        let dot = btn.querySelector('.nav-dot');
        if (!dot) {
          dot = document.createElement('span');
          dot.className = 'nav-dot';
          dot.setAttribute('aria-hidden', 'true');
          btn.appendChild(dot);
        }
        dot.classList.toggle('show', !!show);
      });
      if (markActive && tab === activeTab) baseline[tab] = current;
    });
    all[scope] = { baseline };
    try { localStorage.setItem(NAV_SEEN_KEY, JSON.stringify(all)); } catch {}
  };

  const SHARED_KEYS = [
    'connvite_products_v2', 'connvite_affiliates', 'connvite_orders',
    'connvite_messages', 'connvite_newsletter', 'connvite_affiliate_registrations',
    'connvite_affiliate_users_v1', 'connvite_connvel_users_v1',
    'connvite_commission_ledger', 'connvite_withdrawals',
    'connvite_withdrawal_deductions', 'connvite_admin_whatsapp'
  ];
  const isSharedKey = (key) => SHARED_KEYS.includes(key) || /^connvite_product_metrics_[a-zA-Z0-9_-]+$/.test(key || '');

  let applyingRemote = false;
  const pendingPushes = new Set();
  const pushTimers = new Map();
  const nativeSetItem = Storage.prototype.setItem;

  async function pushKey(key) {
    try {
      const raw = localStorage.getItem(key);
      const value = raw === null ? null : JSON.parse(raw);
      const res = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
      if (!res.ok) console.warn('sync push failed', key, res.status);
    } catch (e) {
      console.warn('sync push error', key, e);
    }
  }

  function schedulePush(key) {
    pendingPushes.add(key);
    if (pushTimers.has(key)) clearTimeout(pushTimers.get(key));
    pushTimers.set(key, setTimeout(() => {
      pushTimers.delete(key);
      pendingPushes.delete(key);
      pushKey(key);
    }, 250));
  }

  Storage.prototype.setItem = function(key, value) {
    nativeSetItem.call(this, key, value);
    if (this === localStorage && !applyingRemote && isSharedKey(key)) schedulePush(key);
  };

  async function pullState(emitEvents = true) {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.ok || !data.state || typeof data.state !== 'object') return null;
      const changedKeys = [];
      applyingRemote = true;
      try {
        Object.entries(data.state).forEach(([key, value]) => {
          if (!isSharedKey(key) || pendingPushes.has(key) || pushTimers.has(key)) return;
          const next = value === null ? null : JSON.stringify(value);
          const prev = localStorage.getItem(key);
          if (prev !== next) {
            if (next === null) localStorage.removeItem(key);
            else nativeSetItem.call(localStorage, key, next);
            if (emitEvents) {
              try { window.dispatchEvent(new StorageEvent('storage', { key, oldValue: prev, newValue: next })); }
              catch {}
              changedKeys.push(key);
            }
          }
        });
      } finally {
        applyingRemote = false;
      }
      if (changedKeys.length) {
        try { window.dispatchEvent(new CustomEvent('connvite:sync', { detail: { keys: changedKeys } })); }
        catch {}
      }
      return data.state;
    } catch (e) {
      console.warn('sync pull error', e);
      return null;
    }
  }

  const syncReady = (async () => {
    const state = await pullState(false);
    if (state) {
      const toSeed = SHARED_KEYS.filter(k => !(k in state) && localStorage.getItem(k) !== null);
      for (const k of toSeed) await pushKey(k);
    }
    setInterval(() => {
      if (document.visibilityState === 'visible') pullState();
    }, 12000);
    window.addEventListener('focus', () => pullState());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') pullState();
    });
  })();

  const TAB_LABELS = {
    summary: 'Ringkasan', overview: 'Ringkasan', official: 'Pesanan', orders: 'Pesanan',
    products: 'Produk', affiliates: 'Affiliate', commissions: 'Komisi',
    settings: 'Akun', messages: 'Pesan', withdraw: 'Cairkan'
  };
  const TAB_PRIORITY = ['summary', 'overview', 'official', 'orders', 'products', 'messages', 'commissions', 'withdraw', 'affiliates', 'settings'];

  const labelTableRows = () => {
    document.querySelectorAll('table.data-table').forEach(table => {
      const heads = Array.from(table.querySelectorAll('thead th')).map(th => th.textContent.trim());
      if (!heads.length) return;
      table.querySelectorAll('tbody tr').forEach(tr => {
        let col = 0;
        Array.from(tr.children).forEach(td => {
          const span = Number(td.getAttribute('colspan') || 1);
          if (span === 1 && heads[col]) td.setAttribute('data-label', heads[col]);
          col += span;
        });
      });
    });
  };

  const initMobileDashNav = () => {
    const shell = document.getElementById('dashboardShell');
    const sidebar = shell && shell.querySelector('.dash-sidebar');
    if (!shell || !sidebar) return;
    const tabs = Array.from(sidebar.querySelectorAll('.dash-nav button[data-tab]'));
    if (!tabs.length) return;
    const info = new Map(tabs.map(b => [b.getAttribute('data-tab'), b]));
    const ordered = [...tabs].sort((a, b) => {
      const ia = TAB_PRIORITY.indexOf(a.getAttribute('data-tab'));
      const ib = TAB_PRIORITY.indexOf(b.getAttribute('data-tab'));
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const mainTabs = ordered.length <= 5 ? ordered : ordered.slice(0, 4);
    const moreTabs = ordered.length <= 5 ? [] : ordered.slice(4);

    const makeBtn = (tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-tab', tab);
      const ic = info.get(tab).querySelector('.nav-ic');
      btn.innerHTML = (ic ? ic.outerHTML : '') + `<span>${TAB_LABELS[tab] || info.get(tab).textContent.trim()}</span>`;
      return btn;
    };

    const nav = document.createElement('nav');
    nav.className = 'mobile-bottom-nav';
    mainTabs.forEach(tab => nav.appendChild(makeBtn(tab.getAttribute('data-tab'))));

    let sheet = null;
    if (moreTabs.length || sidebar.querySelector('a[href]')) {
      sheet = document.createElement('div');
      sheet.className = 'mobile-more-sheet';
      const card = document.createElement('div');
      card.className = 'mobile-more-card';
      card.innerHTML = '<p class="mobile-more-title">Menu lainnya</p>';
      const list = document.createElement('div');
      list.className = 'mobile-more-list';
      moreTabs.forEach(t => list.appendChild(makeBtn(t.getAttribute('data-tab'))));
      sidebar.querySelectorAll('a[href]').forEach(a => {
        const clone = document.createElement('a');
        clone.href = a.getAttribute('href');
        if (a.getAttribute('target')) clone.target = a.getAttribute('target');
        const ic = a.querySelector('.nav-ic');
        clone.innerHTML = (ic ? ic.outerHTML : '') + `<span>${a.textContent.trim()}</span>`;
        list.appendChild(clone);
      });
      if (document.getElementById('logoutBtn')) {
        const lb = document.createElement('button');
        lb.type = 'button';
        lb.id = 'mobileLogoutBtn';
        lb.textContent = 'Keluar';
        list.appendChild(lb);
      }
      card.appendChild(list);
      sheet.appendChild(card);
      sheet.addEventListener('click', e => { if (e.target === sheet) sheet.classList.remove('open'); });
      shell.appendChild(sheet);
    }

    if (moreTabs.length) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.innerHTML = '<span class="nav-ic"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg></span><span>Lainnya</span>';
      moreBtn.addEventListener('click', () => sheet.classList.add('open'));
      nav.appendChild(moreBtn);
    }

    shell.appendChild(nav);

    document.addEventListener('click', e => {
      const btn = e.target.closest('.mobile-bottom-nav [data-tab], .mobile-more-list [data-tab], .mobile-more-list a, #mobileLogoutBtn');
      if (!btn) return;
      if (sheet) sheet.classList.remove('open');
      if (btn.id === 'mobileLogoutBtn') {
        const original = document.getElementById('logoutBtn');
        if (original) original.click();
      }
    });
  };

  labelTableRows();
  initMobileDashNav();
  let tableLabelScheduled = false;
  new MutationObserver(() => {
    if (tableLabelScheduled) return;
    tableLabelScheduled = true;
    requestAnimationFrame(() => { tableLabelScheduled = false; labelTableRows(); });
  }).observe(document.body, { childList: true, subtree: true });

  const setupReveal = () => {
    // Simple no-op placeholder for future; kept light
  };

  return {
    fmtIDR, fmtDate, escapeHTML, toast, getStoreSlug,
    getCart, saveCart, addToCart, removeFromCart, cartCount, cartTotal, clearCart,
    getOrders, saveOrders, seedOrders, addOrder,
    getWithdrawals, saveWithdrawals, addWithdrawal,
    getWithdrawalDeductions, addWithdrawalDeduction, commissionBalances,
    getCommissionLedger, saveCommissionLedger, addCommissionEntry, removeCommissionEntry, confirmedCommissions,
    currentWibPeriod, periodOf,
    getAdminWhatsapp, saveAdminWhatsapp, syncNavDots,
    getProductsLS, saveProductsLS, loadProducts,
    getAffiliatesLS, saveAffiliatesLS, loadAffiliates,
    initMobileNav, bindCopyButtons, syncReady, syncNow: () => pullState()
  };
})();
