(() => {
  const USERS_URL = '/data/users.json';
  const AFF_USERS_KEY = 'connvite_affiliate_users_v1';
  const CONNVEL_USERS_KEY = 'connvite_connvel_users_v1';
  const SESSION_KEYS = {
    connvel: 'connvite_session_connvel',
    affiliate: 'connvite_session_affiliate',
  };
  const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
  const SESSION_SYNC_KEY = 'connvite_session_sync';
  const ACTIVITY_EVENTS = ['click', 'mousedown', 'keydown', 'touchstart', 'scroll', 'wheel', 'input', 'change'];
  let usersCache = null;

  const getAffiliateOverrides = () => {
    try {
      const v = JSON.parse(localStorage.getItem(AFF_USERS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const saveAffiliateOverrides = (list) => localStorage.setItem(AFF_USERS_KEY, JSON.stringify(list));
  const getConnvelOverrides = () => {
    try {
      const v = JSON.parse(localStorage.getItem(CONNVEL_USERS_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const saveConnvelOverrides = (list) => localStorage.setItem(CONNVEL_USERS_KEY, JSON.stringify(list));

  window.addEventListener('connvite:sync', () => { usersCache = null; });

  async function loadUsers() {
    await window.Connvite.syncReady;
    if (!usersCache) {
      const res = await fetch(USERS_URL);
      if (!res.ok) throw new Error('Gagal memuat data akun.');
      usersCache = await res.json();
    }
    const merged = {
      connvel: [...(usersCache.connvel || [])],
      affiliate: [...(usersCache.affiliate || [])],
    };
    getConnvelOverrides().forEach((u) => {
      const idx = merged.connvel.findIndex(x => x.id === u.id || x.username === u.username || x.email === u.email);
      if (idx !== -1) merged.connvel[idx] = u;
      else merged.connvel.push(u);
    });
    const overrides = getAffiliateOverrides();
    overrides.forEach((u) => {
      const idx = merged.affiliate.findIndex(x => x.slug === u.slug || x.id === u.id);
      if (idx !== -1) merged.affiliate[idx] = u;
      else merged.affiliate.push(u);
    });
    return merged;
  }

  function saveAffiliateUser(user) {
    const list = getAffiliateOverrides();
    const idx = list.findIndex(x => x.slug === user.slug || x.id === user.id);
    if (idx !== -1) list[idx] = user;
    else list.push(user);
    saveAffiliateOverrides(list);
    usersCache = null;
  }

  function saveConnvelUser(user) {
    const list = getConnvelOverrides();
    const idx = list.findIndex(x => x.id === user.id || x.username === user.username || x.email === user.email);
    if (idx !== -1) list[idx] = user;
    else list.push(user);
    saveConnvelOverrides(list);
    usersCache = null;
  }

  async function updateAdminAccount(currentPassword, { username, password } = {}) {
    const session = getSession('connvel');
    const data = await loadUsers();
    const list = data.connvel || [];
    const idx = session
      ? list.findIndex(u => (session.id && u.id === session.id)
        || (session.username && u.username === session.username)
        || (session.email && u.email === session.email))
      : -1;
    const user = idx !== -1 ? list[idx] : list[0];
    if (!user || user.password !== currentPassword) throw new Error('Kata sandi saat ini tidak sesuai.');
    const nextUsername = String(username || '').trim();
    const nextPassword = password ? String(password) : '';
    if (!nextUsername && !nextPassword) throw new Error('Isi username baru atau kata sandi baru.');
    let updated = { ...user };
    if (nextUsername) {
      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(nextUsername)) {
        throw new Error('Username hanya boleh huruf, angka, titi, garis bawah, atau tanda hubung (3-30 karakter).');
      }
      if (nextUsername.toLowerCase() !== String(user.username || '').toLowerCase()
        && list.some(u => u !== user && String(u.username || '').toLowerCase() === nextUsername.toLowerCase())) {
        throw new Error('Username tersebut sudah digunakan.');
      }
      updated.username = nextUsername;
    }
    if (nextPassword) {
      if (nextPassword.length < 6) throw new Error('Kata sandi baru minimal 6 karakter.');
      if (nextPassword === currentPassword) throw new Error('Kata sandi baru harus berbeda dari kata sandi saat ini.');
      updated.password = nextPassword;
    }
    saveConnvelUser(updated);
    if (session) {
      const { password: _ignored, ...safe } = updated;
      setSession('connvel', safe);
    }
    return true;
  }

  async function changeAdminPassword(currentPassword, newPassword) {
    return updateAdminAccount(currentPassword, { password: newPassword });
  }

  function removeAffiliateUser(slug) {
    saveAffiliateOverrides(getAffiliateOverrides().filter(x => x.slug !== slug));
    usersCache = null;
  }

  async function findAffiliateUser(slug) {
    const data = await loadUsers();
    return (data.affiliate || []).find(u => u.slug === slug) || null;
  }

  const parseTimestamp = (v) => typeof v === 'number' ? v : (typeof v === 'string' ? Date.parse(v) : NaN);
  const remainingMs = (session) => {
    if (!session) return 0;
    const last = parseTimestamp(session.lastActivityAt) || parseTimestamp(session.loginAt);
    if (!Number.isFinite(last)) return 0;
    return Math.max(0, IDLE_TIMEOUT_MS - (Date.now() - last));
  };

  function getSession(type) {
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEYS[type]) || 'null');
      if (session && remainingMs(session) > 0) return session;
      if (session) localStorage.removeItem(SESSION_KEYS[type]);
    } catch {}
    return null;
  }

  const broadcast = (type) => {
    try { localStorage.setItem(SESSION_SYNC_KEY, JSON.stringify({ type, at: Date.now(), nonce: Math.random() })); }
    catch {}
  };

  function setSession(type, user) {
    localStorage.setItem(SESSION_KEYS[type], JSON.stringify({
      ...user,
      loginAt: new Date().toISOString(),
      lastActivityAt: Date.now(),
    }));
    broadcast(type);
  }

  function logout(type) {
    localStorage.removeItem(SESSION_KEYS[type]);
    broadcast(type);
  }

  async function login(type, identifier, password) {
    const data = await loadUsers();
    const normalized = String(identifier || '').trim().toLowerCase();
    const found = (data[type] || []).find(u =>
      (String(u.email || '').toLowerCase() === normalized || String(u.username || '').toLowerCase() === normalized)
      && u.password === password
    );
    if (!found) throw new Error('Username/email atau kata sandi tidak sesuai.');
    const { password: _ignored, ...safe } = found;
    setSession(type, safe);
    return safe;
  }

  function bindGate(type, onAuthenticated) {
    const gate = document.getElementById('loginGate');
    const shell = document.getElementById('dashboardShell');
    if (!gate || !shell) return;

    const form = document.getElementById('authForm');
    const errEl = document.getElementById('authError');
    const submitBtn = document.getElementById('authSubmit');
    const logoutBtn = document.getElementById('logoutBtn');

    let isRevealed = false;
    let guardTimer = null;
    let lastPersisted = 0;

    const stopGuard = () => {
      if (guardTimer) { clearInterval(guardTimer); guardTimer = null; }
      ACTIVITY_EVENTS.forEach(evt => window.removeEventListener(evt, onActivity, true));
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };

    const expire = (fromSync = false) => {
      if (!isRevealed) return;
      stopGuard();
      logout(type);
      showGate();
      if (!fromSync && window.Connvite && window.Connvite.toast) {
        window.Connvite.toast('Sesi berakhir setelah 10 menit tanpa aktivitas. Silakan masuk kembali.', 'error');
      }
    };

    const touchActivity = (now = Date.now()) => {
      const current = getSession(type);
      if (!current) { expire(); return; }
      current.lastActivityAt = now;
      try { localStorage.setItem(SESSION_KEYS[type], JSON.stringify(current)); } catch {}
      lastPersisted = now;
    };

    function onActivity() {
      if (!isRevealed) return;
      const now = Date.now();
      if (now - lastPersisted >= 2000) touchActivity(now);
    }

    function onStorage(e) {
      if (!isRevealed) return;
      if (e.key === SESSION_KEYS[type] && !e.newValue) expire(true);
    }

    function onVisibility() {
      if (!isRevealed || document.visibilityState !== 'visible') return;
      if (!getSession(type)) expire();
      else touchActivity();
    }

    function onPageHide() {
      if (isRevealed && Date.now() - lastPersisted >= 2000) touchActivity();
    }

    const startGuard = () => {
      stopGuard();
      lastPersisted = Date.now();
      ACTIVITY_EVENTS.forEach(evt => window.addEventListener(evt, onActivity, true));
      window.addEventListener('storage', onStorage);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('pagehide', onPageHide);
      guardTimer = setInterval(() => {
        if (isRevealed && !getSession(type)) expire();
      }, 2000);
    };

    const reveal = (user) => {
      isRevealed = true;
      gate.style.display = 'none';
      shell.style.display = '';
      const nameEl = document.getElementById('authUserName');
      if (nameEl) nameEl.textContent = user.name;
      startGuard();
      if (onAuthenticated) onAuthenticated(user);
    };

    const showGate = () => {
      isRevealed = false;
      stopGuard();
      shell.style.display = 'none';
      gate.style.display = '';
      form.reset();
      if (errEl) errEl.textContent = '';
      const firstInput = form.querySelector('input');
      if (firstInput) firstInput.focus();
    };

    const session = getSession(type);
    if (session) reveal(session);
    else showGate();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errEl) errEl.textContent = '';
      submitBtn.disabled = true;
      submitBtn.textContent = 'Masuk...';
      try {
        const user = await login(type, form.elements.email.value, form.elements.password.value);
        reveal(user);
        if (window.Connvite && window.Connvite.toast) window.Connvite.toast(`Selamat datang, ${user.name}.`);
      } catch (err) {
        if (errEl) errEl.textContent = err.message || 'Gagal masuk. Coba lagi.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Masuk Dashboard';
      }
    });

    document.querySelectorAll('[data-fill-email]').forEach(btn => {
      btn.addEventListener('click', () => {
        form.elements.email.value = btn.getAttribute('data-fill-email');
        form.elements.password.value = btn.getAttribute('data-fill-password') || '';
        if (errEl) errEl.textContent = '';
        form.elements.password.focus();
      });
    });

    const togglePw = document.getElementById('authTogglePw');
    if (togglePw) {
      togglePw.addEventListener('click', () => {
        const input = form.elements.password;
        input.type = input.type === 'password' ? 'text' : 'password';
        togglePw.textContent = input.type === 'password' ? 'Tampilkan' : 'Sembunyikan';
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        logout(type);
        showGate();
      });
    }
  }

  window.ConnviteAuth = {
    login, logout, getSession, bindGate,
    loadUsers, findAffiliateUser, saveAffiliateUser, removeAffiliateUser, saveConnvelUser, updateAdminAccount, changeAdminPassword
  };
})();
