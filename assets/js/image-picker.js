(() => {
  let overlay = null;
  let state = null;

  const fmtKB = (bytes) => (bytes / 1024).toFixed(1) + ' KB';
  const dataUrlBytes = (url) => Math.round((url.split(',')[1] || '').length * 3 / 4);

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'ip-overlay';
    overlay.innerHTML = `
      <div class="ip-modal" role="dialog" aria-modal="true" aria-labelledby="ipTitle">
        <div class="ip-head">
          <div>
            <p class="eyebrow">Unggah Gambar</p>
            <h3 id="ipTitle">Pilih &amp; Potong Gambar</h3>
          </div>
          <button type="button" class="ip-close" id="ipClose" aria-label="Tutup">&times;</button>
        </div>
        <div class="ip-body">
          <div class="ip-step" id="ipStepChoose">
            <label class="ip-drop" id="ipDrop">
              <input type="file" id="ipFile" accept="image/jpeg,image/png,image/webp" hidden>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0L7 9m5-5l5 5"/><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3"/></svg>
              <strong>Klik untuk memilih file gambar</strong>
              <span>JPG, PNG, atau WebP &middot; maksimal <b id="ipMaxLabel">500 KB</b></span>
            </label>
            <p class="ip-error" id="ipError" role="alert"></p>
          </div>
          <div class="ip-step" id="ipStepCrop" style="display:none;">
            <div class="ip-crop-wrap">
              <canvas id="ipCanvas" class="ip-canvas"></canvas>
            </div>
            <p class="ip-hint">Geser gambar untuk mengatur posisi &amp; gunakan slider untuk memperbesar.</p>
            <div class="ip-zoom-row">
              <span>Zoom</span>
              <input type="range" id="ipZoom" min="1" max="3" step="0.02" value="1">
              <span id="ipZoomVal">100%</span>
            </div>
            <div class="ip-actions">
              <button type="button" class="btn btn-outline btn-sm" id="ipReplace">Ganti Gambar</button>
              <button type="button" class="btn btn-primary btn-sm" id="ipToConfirm">Lanjut Konfirmasi</button>
            </div>
          </div>
          <div class="ip-step" id="ipStepConfirm" style="display:none;">
            <div class="ip-confirm-layout">
              <img id="ipPreview" class="ip-preview" alt="Hasil potongan gambar">
              <div class="ip-confirm-info">
                <p class="ip-confirm-title">Siap diunggah?</p>
                <p id="ipMeta" class="ip-hint"></p>
                <p class="ip-hint">Pastikan gambar sudah sesuai sebelum dikonfirmasi.</p>
              </div>
            </div>
            <div class="ip-actions">
              <button type="button" class="btn btn-outline btn-sm" id="ipBackCrop">Ulangi Potong</button>
              <button type="button" class="btn btn-primary btn-sm" id="ipConfirm">Konfirmasi Upload</button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    bindBaseEvents();
    return overlay;
  }

  function bindBaseEvents() {
    $('#ipClose').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) close(); });
    $('#ipFile').addEventListener('change', (e) => handleFile(e.target.files[0]));
    $('#ipDrop').addEventListener('dragover', (e) => e.preventDefault());
    $('#ipDrop').addEventListener('drop', (e) => {
      e.preventDefault();
      handleFile(e.dataTransfer.files[0]);
    });
    $('#ipReplace').addEventListener('click', () => showStep('choose'));
    $('#ipToConfirm').addEventListener('click', buildConfirm);
    $('#ipBackCrop').addEventListener('click', () => showStep('crop'));
    $('#ipConfirm').addEventListener('click', () => {
      if (state && state.onConfirm && state.result) {
        const cb = state.onConfirm;
        const result = state.result;
        close();
        cb(result.url, result);
      }
    });
    const slider = $('#ipZoom');
    slider.addEventListener('input', () => {
      if (!state || !state.img) return;
      state.zoom = Number(slider.value);
      clampPan();
      drawCrop();
      $('#ipZoomVal').textContent = Math.round(state.zoom * 100) + '%';
    });
    const canvas = $('#ipCanvas');
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (!state || !state.img) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, dx: state.dx, dy: state.dy };
      canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || !state) return;
      state.dx = drag.dx + (e.clientX - drag.x);
      state.dy = drag.dy + (e.clientY - drag.y);
      clampPan();
      drawCrop();
    });
    const endDrag = () => { drag = null; canvas.classList.remove('dragging'); };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  const $ = (s) => overlay.querySelector(s);
  const showStep = (step) => {
    ['choose', 'crop', 'confirm'].forEach(s => {
      $('#ipStep' + s.charAt(0).toUpperCase() + s.slice(1)).style.display = s === step ? 'block' : 'none';
    });
  };

  function open(opts = {}) {
    ensureOverlay();
    state = {
      maxKB: opts.maxKB || 500,
      aspect: opts.aspect || 4 / 5,
      outputWidth: opts.outputWidth || 640,
      onConfirm: opts.onConfirm,
      img: null, zoom: 1, dx: 0, dy: 0, result: null,
      W: 320, H: Math.round(320 / (opts.aspect || 4 / 5)),
    };
    $('#ipTitle').textContent = opts.title || 'Pilih & Potong Gambar';
    $('#ipMaxLabel').textContent = state.maxKB + ' KB';
    $('#ipFile').value = '';
    $('#ipError').textContent = '';
    $('#ipZoom').value = '1';
    $('#ipZoomVal').textContent = '100%';
    const canvas = $('#ipCanvas');
    canvas.width = state.W;
    canvas.height = state.H;
    canvas.style.height = state.H + 'px';
    showStep('choose');
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    state = null;
  }

  function handleFile(file) {
    if (!state || !file) return;
    const err = $('#ipError');
    err.textContent = '';
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      err.textContent = 'Format harus JPG, PNG, atau WebP.';
      return;
    }
    if (file.size > state.maxKB * 1024) {
      err.textContent = `Ukuran file ${fmtKB(file.size)} melebihi batas ${state.maxKB} KB. Silakan kompres gambar terlebih dahulu.`;
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (!state) return;
        state.img = img;
        state.fileName = file.name;
        state.fileSize = file.size;
        state.zoom = 1;
        state.dx = 0;
        state.dy = 0;
        $('#ipZoom').value = '1';
        $('#ipZoomVal').textContent = '100%';
        clampPan();
        drawCrop();
        showStep('crop');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function drawMetrics() {
    const { img, W, H, zoom } = state;
    const base = Math.max(W / img.width, H / img.height);
    return {
      drawW: img.width * base * zoom,
      drawH: img.height * base * zoom,
    };
  }

  function clampPan() {
    if (!state || !state.img) return;
    const { drawW, drawH } = drawMetrics();
    const minX = Math.min(0, state.W - drawW);
    const minY = Math.min(0, state.H - drawH);
    state.dx = Math.max(minX, Math.min(0, state.dx));
    state.dy = Math.max(minY, Math.min(0, state.dy));
  }

  function drawCrop() {
    const canvas = $('#ipCanvas');
    const ctx = canvas.getContext('2d');
    const { img, W, H, dx, dy } = state;
    const { drawW, drawH } = drawMetrics();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#EFE9E3';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  function buildConfirm() {
    if (!state || !state.img) return;
    const { img, W, H, dx, dy, outputWidth, aspect, maxKB } = state;
    const { drawW, drawH } = drawMetrics();
    let outW = outputWidth;
    let outH = Math.round(outW / aspect);
    let quality = 0.84;
    let url = '';
    for (let i = 0; i < 8; i++) {
      const c = document.createElement('canvas');
      c.width = outW;
      c.height = outH;
      const ctx = c.getContext('2d');
      const k = outW / W;
      ctx.drawImage(img, dx * k, dy * k, drawW * k, drawH * k);
      url = c.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(url) <= maxKB * 1024) break;
      quality = Math.max(0.5, quality - 0.08);
      if (quality <= 0.5) outW = Math.round(outW * 0.85);
      outH = Math.round(outW / aspect);
    }
    state.result = { url, sizeKB: fmtKB(dataUrlBytes(url)), bytes: dataUrlBytes(url), name: state.fileName };
    $('#ipPreview').src = url;
    $('#ipMeta').textContent = `${state.fileName} · ${state.result.sizeKB} / ${maxKB} KB · ${outW}×${outH}px`;
    showStep('confirm');
  }

  window.ConnviteImagePicker = { open, close };
})();
