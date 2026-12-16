/* ID photo cropper — canvas only, no upload. */
(function () {
  'use strict';
  var L = window.Looda;
  var t = function (k, vars) {
    var s = L.t(k);
    if (vars) Object.keys(vars).forEach(function (key) { s = s.replace(new RegExp('\\{' + key + '\\}', 'g'), vars[key]); });
    return s;
  };

  var MAX_BYTES = 25 * 1024 * 1024;
  var DPI = 300;

  var PRESETS = [
    { id: 'kr-passport', label: { ko: '한국 여권 35×45mm', en: 'Korean passport 35×45 mm' }, mm: [35, 45], px: [413, 531], g: { crown: 0.10, eye: [0.38, 0.50], chin: 0.88 } },
    { id: 'kr-id', label: { ko: '주민등록·운전면허 35×45mm', en: 'Korea ID / licence 35×45 mm' }, mm: [35, 45], px: [413, 531], g: { crown: 0.10, eye: [0.38, 0.50], chin: 0.88 } },
    { id: 'half', label: { ko: '반명함·이력서 30×40mm', en: 'Résumé / badge 30×40 mm' }, mm: [30, 40], px: [354, 472], g: { crown: 0.10, eye: [0.38, 0.50], chin: 0.88 } },
    { id: 'us-visa', label: { ko: '미국 비자·여권 2×2인치', en: 'US visa & passport 2×2 in' }, mm: [50.8, 50.8], px: [600, 600], g: { crown: 0.16, eye: [0.31, 0.44], chin: 0.82 } },
    { id: 'jp-passport', label: { ko: '일본 여권 35×45mm', en: 'Japanese passport 35×45 mm' }, mm: [35, 45], px: [413, 531], g: { crown: 0.10, eye: [0.38, 0.50], chin: 0.86 } },
    { id: 'cn-visa', label: { ko: '중국 비자 33×48mm', en: 'Chinese visa 33×48 mm' }, mm: [33, 48], px: [390, 567], g: { crown: 0.10, eye: [0.36, 0.48], chin: 0.86 } },
    { id: 'eu-visa', label: { ko: 'EU 셍겐 비자 35×45mm', en: 'EU Schengen visa 35×45 mm' }, mm: [35, 45], px: [413, 531], g: { crown: 0.10, eye: [0.38, 0.50], chin: 0.88 } }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    dropWrap: $('dropWrap'), drop: $('drop'), file: $('file'), work: $('work'),
    preset: $('preset'), presetInfo: $('presetInfo'), zoom: $('zoom'), tilt: $('tilt'),
    rotL: $('rotL'), rotR: $('rotR'), center: $('center'),
    bgSeg: $('bgSeg'), bgColor: $('bgColor'), guides: $('guides'),
    dlPhoto: $('dlPhoto'), dlSheet: $('dlSheet'), outInfo: $('outInfo'),
    preview: $('preview'), stOut: $('stOut'), stMm: $('stMm'), stSheet: $('stSheet'), stSize: $('stSize'),
    errBox: $('errBox'), samplePortrait: $('samplePortrait'), again: $('again'), againRow: $('againRow')
  };

  var S = {
    img: null, url: null, preset: PRESETS[0], zoom: 1, rot90: 0, tilt: 0,
    ox: 0, oy: 0, fit: 1, cssW: 340, cssH: 437, bg: '#ffffff', sizeTimer: null
  };

  /* ---------- presets ---------- */
  function fillPresets() {
    els.preset.innerHTML = '';
    PRESETS.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.label[L.lang()] || p.label.en;
      els.preset.appendChild(o);
    });
    els.preset.value = S.preset.id;
  }

  function setPreset(id) {
    var p = PRESETS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    S.preset = p;
    S.ox = 0; S.oy = 0;
    if (S.img) computeFit();
    layout();
    updateInfo();
    render();
    queueSize();
  }

  function mmText(p) {
    var w = p.mm[0], h = p.mm[1];
    var f = function (v) { return Number.isInteger(v) ? v : v.toFixed(1); };
    return f(w) + ' × ' + f(h) + ' mm';
  }

  function sheetGrid() {
    var p = S.preset, margin = 30, gap = 24;
    function fit(W, H) {
      var cols = Math.max(1, Math.floor((W - 2 * margin + gap) / (p.px[0] + gap)));
      var rows = Math.max(1, Math.floor((H - 2 * margin + gap) / (p.px[1] + gap)));
      return { W: W, H: H, cols: cols, rows: rows, count: cols * rows, margin: margin, gap: gap };
    }
    var portraitSheet = fit(1200, 1800), landscapeSheet = fit(1800, 1200);
    return landscapeSheet.count > portraitSheet.count ? landscapeSheet : portraitSheet;
  }

  function updateInfo() {
    var p = S.preset, g = sheetGrid();
    els.presetInfo.textContent = p.px[0] + ' × ' + p.px[1] + ' px · 300dpi';
    els.outInfo.textContent = t('o-info', { px: p.px[0] + '×' + p.px[1], mm: mmText(p), n: g.count });
  }

  /* ---------- loading ---------- */
  function showErr(m) { els.errBox.textContent = m; els.errBox.classList.remove('hidden'); }
  function clearErr() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }

  function loadBlob(blob) {
    clearErr();
    if (!/^image\//.test(blob.type || '')) { showErr(t('o-fail-type')); return; }
    if (blob.size > MAX_BYTES) { showErr(t('o-fail-big')); return; }
    if (S.url) URL.revokeObjectURL(S.url);
    S.url = URL.createObjectURL(blob);
    var img = new Image();
    img.onload = function () {
      S.img = img;
      S.zoom = 1; S.rot90 = 0; S.tilt = 0; S.ox = 0; S.oy = 0;
      els.zoom.value = 100; els.tilt.value = 0;
      els.dropWrap.classList.add('hidden');
      els.work.classList.remove('hidden');
      els.againRow.classList.remove('hidden');
      computeFit();
      layout();
      updateInfo();
      render();
      queueSize();
    };
    img.onerror = function () { showErr(t('o-fail-load')); };
    img.src = S.url;
  }

  els.file.addEventListener('change', function () {
    if (this.files && this.files[0]) loadBlob(this.files[0]);
    this.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.add('is-over'); });
  });
  ['dragleave', 'dragend'].forEach(function (ev) {
    els.drop.addEventListener(ev, function () { els.drop.classList.remove('is-over'); });
  });
  els.drop.addEventListener('drop', function (e) {
    e.preventDefault(); els.drop.classList.remove('is-over');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) loadBlob(e.dataTransfer.files[0]);
  });
  els.samplePortrait.addEventListener('click', async function () {
    try {
      var r = await fetch('../samples/portrait.jpg');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var b = await r.blob();
      loadBlob(new File([b], 'portrait.jpg', { type: b.type || 'image/jpeg' }));
    } catch (e) { showErr(t('o-fail-load')); }
  });
  els.again.addEventListener('click', function () {
    els.work.classList.add('hidden');
    els.dropWrap.classList.remove('hidden');
    els.againRow.classList.add('hidden');
    clearErr();
  });

  /* ---------- geometry ---------- */
  function rotatedBox(img, deg) {
    var r = (deg % 180) * Math.PI / 180;
    var w = img.naturalWidth, h = img.naturalHeight;
    return { w: Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r)), h: Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r)) };
  }

  function computeFit() {
    if (!S.img) return;
    var box = rotatedBox(S.img, totalDeg());
    S.fit = Math.max(S.cssW / box.w, S.cssH / box.h) * 1.02;
  }

  function totalDeg() { return S.rot90 * 90 + S.tilt; }
  function scale() { return S.fit * S.zoom; }

  function layout() {
    var p = S.preset;
    var ratio = p.px[1] / p.px[0];
    var avail = Math.min(400, Math.max(220, window.innerWidth - 90));
    S.cssW = avail;
    S.cssH = Math.round(avail * ratio);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    els.preview.style.width = S.cssW + 'px';
    els.preview.style.height = S.cssH + 'px';
    els.preview.width = Math.round(S.cssW * dpr);
    els.preview.height = Math.round(S.cssH * dpr);
    computeFit();
  }

  function clampPan() {
    if (!S.img) return;
    var box = rotatedBox(S.img, totalDeg());
    var sc = scale();
    var maxX = Math.max(0, (box.w * sc - S.cssW) / 2);
    var maxY = Math.max(0, (box.h * sc - S.cssH) / 2);
    S.ox = Math.max(-maxX, Math.min(maxX, S.ox));
    S.oy = Math.max(-maxY, Math.min(maxY, S.oy));
  }

  function drawPhoto(ctx, w, h, k) {
    if (!S.img) return;
    var sc = scale() * k;
    ctx.save();
    ctx.translate(w / 2 + S.ox * k, h / 2 + S.oy * k);
    ctx.rotate(totalDeg() * Math.PI / 180);
    ctx.scale(sc, sc);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(S.img, -S.img.naturalWidth / 2, -S.img.naturalHeight / 2);
    ctx.restore();
  }

  function drawGuides(ctx, w, h) {
    var g = S.preset.g;
    ctx.save();
    ctx.lineWidth = 1.5;
    // crown
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath(); ctx.moveTo(0, h * g.crown); ctx.lineTo(w, h * g.crown); ctx.stroke();
    // chin
    ctx.strokeStyle = '#10b981';
    ctx.beginPath(); ctx.moveTo(0, h * g.chin); ctx.lineTo(w, h * g.chin); ctx.stroke();
    // eye band
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(37,99,235,.12)';
    ctx.fillRect(0, h * g.eye[0], w, h * (g.eye[1] - g.eye[0]));
    ctx.strokeStyle = 'rgba(37,99,235,.75)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(0, h * g.eye[0]); ctx.lineTo(w, h * g.eye[0]);
    ctx.moveTo(0, h * g.eye[1]); ctx.lineTo(w, h * g.eye[1]);
    ctx.stroke();
    ctx.restore();
  }

  var raf = null;
  function render() {
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = null;
      var cv = els.preview;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = S.bg;
      ctx.fillRect(0, 0, S.cssW, S.cssH);
      drawPhoto(ctx, S.cssW, S.cssH, 1);
      if (els.guides.checked) drawGuides(ctx, S.cssW, S.cssH);
    });
  }

  /* ---------- interaction ---------- */
  var drag = null;
  var pointers = new Map();

  els.preview.addEventListener('pointerdown', function (e) {
    if (!S.img) return;
    els.preview.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY, ox: S.ox, oy: S.oy };
      els.preview.classList.add('dragging');
    }
  });
  els.preview.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    var prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (e.type === 'pointermove' && S._pinch) {
        var ratio = dist / S._pinch;
        setZoom(S.zoom * ratio);
      }
      S._pinch = dist;
      return;
    }
    if (!drag) return;
    var rect = els.preview.getBoundingClientRect();
    var k = S.cssW / rect.width;
    S.ox = drag.ox + (e.clientX - drag.x) * k;
    S.oy = drag.oy + (e.clientY - drag.y) * k;
    clampPan();
    render();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) S._pinch = null;
    if (pointers.size === 0) { drag = null; els.preview.classList.remove('dragging'); }
  }
  els.preview.addEventListener('pointerup', endPointer);
  els.preview.addEventListener('pointercancel', endPointer);

  els.preview.addEventListener('wheel', function (e) {
    if (!S.img) return;
    e.preventDefault();
    setZoom(S.zoom * (e.deltaY < 0 ? 1.08 : 0.926));
  }, { passive: false });

  function setZoom(z) {
    S.zoom = Math.max(1, Math.min(3.2, z));
    els.zoom.value = Math.round(S.zoom * 100);
    clampPan();
    render();
  }

  els.zoom.addEventListener('input', function () { setZoom(Number(this.value) / 100); });
  els.tilt.addEventListener('input', function () { S.tilt = Number(this.value); clampPan(); render(); });
  els.rotL.addEventListener('click', function () { S.rot90 -= 1; clampPan(); render(); });
  els.rotR.addEventListener('click', function () { S.rot90 += 1; clampPan(); render(); });
  els.center.addEventListener('click', function () {
    S.ox = 0; S.oy = 0; S.tilt = 0; S.rot90 = 0;
    els.tilt.value = 0; setZoom(1);
    render();
  });
  els.preset.addEventListener('change', function () { setPreset(this.value); });
  els.guides.addEventListener('change', render);

  els.bgSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-bg]');
    if (!b) return;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    S.bg = b.getAttribute('data-bg');
    els.bgColor.value = S.bg;
    render(); queueSize();
  });
  els.bgColor.addEventListener('input', function () {
    S.bg = this.value;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
    render(); queueSize();
  });

  window.addEventListener('resize', function () {
    if (!S.img) return;
    layout(); clampPan(); render();
  });

  /* ---------- export ---------- */
  function photoCanvas() {
    var p = S.preset;
    var cv = document.createElement('canvas');
    cv.width = p.px[0]; cv.height = p.px[1];
    var ctx = cv.getContext('2d');
    ctx.fillStyle = S.bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    var k = cv.width / S.cssW;
    drawPhoto(ctx, cv.width, cv.height, k);
    return cv;
  }

  function queueSize() {
    if (!S.img) return;
    clearTimeout(S.sizeTimer);
    S.sizeTimer = setTimeout(function () {
      var cv = photoCanvas();
      cv.toBlob(function (b) {
        if (b) {
          els.stSize.textContent = L.fmtBytes(b.size);
          els.stOut.textContent = S.preset.px[0] + '×' + S.preset.px[1];
          els.stMm.textContent = mmText(S.preset);
          els.stSheet.textContent = sheetGrid().count + '';
        }
      }, 'image/jpeg', 0.95);
    }, 350);
  }

  els.dlPhoto.addEventListener('click', function () {
    if (!S.img) return;
    var p = S.preset;
    photoCanvas().toBlob(function (b) {
      L.download(b, 'id-photo-' + p.id + '-' + p.px[0] + 'x' + p.px[1] + '.jpg');
    }, 'image/jpeg', 0.95);
  });

  els.dlSheet.addEventListener('click', function () {
    if (!S.img) return;
    var p = S.preset, gr = sheetGrid();
    var cv = document.createElement('canvas');
    cv.width = gr.W; cv.height = gr.H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    var cell = photoCanvas();
    var totalW = gr.cols * p.px[0] + (gr.cols - 1) * gr.gap;
    var totalH = gr.rows * p.px[1] + (gr.rows - 1) * gr.gap;
    var startX = Math.round((gr.W - totalW) / 2);
    var startY = Math.round((gr.H - totalH) / 2);
    var n = 0;
    for (var r = 0; r < gr.rows; r++) {
      for (var c = 0; c < gr.cols; c++) {
        var x = startX + c * (p.px[0] + gr.gap);
        var y = startY + r * (p.px[1] + gr.gap);
        ctx.drawImage(cell, x, y);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.setLineDash([7, 7]);
        ctx.strokeRect(x + 0.5, y + 0.5, p.px[0] - 1, p.px[1] - 1);
        n++;
      }
    }
    ctx.setLineDash([]);
    cv.toBlob(function (b) {
      L.download(b, 'id-photo-sheet-4x6-' + p.id + '-' + n + 'up.jpg');
    }, 'image/jpeg', 0.95);
  });

  /* ---------- boot / language ---------- */
  fillPresets();
  updateInfo();
  L.onLang(function () {
    fillPresets();
    updateInfo();
  });
  // first paint of the empty canvas so the frame shows before a photo is chosen
  els.work.classList.remove('hidden');
  S.cssW = 340; S.cssH = 437;
  els.work.classList.add('hidden');
})();
