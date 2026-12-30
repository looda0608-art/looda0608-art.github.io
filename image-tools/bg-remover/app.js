/* AI background remover — everything runs in this tab.
   Model: @imgly/background-removal (ISNet) via ESM CDN + onnxruntime-web (import map in index.html). */
(function () {
  'use strict';
  var L = window.Looda;
  var t = function (k, vars) {
    var s = L.t(k);
    if (vars) Object.keys(vars).forEach(function (key) { s = s.replace('{' + key + '}', vars[key]); });
    return s;
  };

  var LIB = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs';
  var MAX_BYTES = 25 * 1024 * 1024;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    dropWrap: $('dropWrap'), drop: $('drop'), file: $('file'), work: $('work'),
    status: $('status'), bar: $('bar'), stage: $('stage'), compare: $('compare'),
    before: $('imgBefore'), after: $('imgAfter'), afterWrap: $('afterWrap'),
    compareRow: $('compareRow'), compareRange: $('compareRange'),
    controls: $('controls'), bgSeg: $('bgSeg'), bgColor: $('bgColor'),
    dlPng: $('dlPng'), dlJpg: $('dlJpg'), run: $('run'), again: $('again'),
    stats: $('stats'), stPix: $('stPix'), stSize: $('stSize'), stClear: $('stClear'), stTime: $('stTime'),
    errBox: $('errBox'), samplePortrait: $('samplePortrait'), sampleProduct: $('sampleProduct')
  };

  var S = {
    srcBlob: null, img: null, srcURL: null, cutBlob: null, cutImg: null,
    cutURL: null, afterURL: null, bg: 'transparent', busy: false,
    pixels: '', clearPct: '', ms: ''
  };

  function setStatus(text, cls) {
    els.status.textContent = text;
    els.status.className = 'status' + (cls ? ' ' + cls : '');
  }
  function setBar(pct) { els.bar.style.width = (pct == null ? 0 : Math.max(0, Math.min(100, pct))) + '%'; }
  function showErr(msg) {
    els.errBox.textContent = msg;
    els.errBox.classList.remove('hidden');
  }
  function clearErr() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }
  /* 파일을 읽기 전에 거부된 오류도 화면에 보이도록: #work 밖의 오류 상자에 함께 표시 */
  function reportLoadError(msg) {
    setStatus(msg, 'err');
    showErr(msg);
    try { els.errBox.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  function statsRender() {
    els.stPix.textContent = S.pixels || '—';
    els.stSize.textContent = S.resultSize || '—';
    els.stClear.textContent = S.clearPct || '—';
    els.stTime.textContent = S.ms || '—';
  }

  /* ---------- loading ---------- */
  function loadBlob(blob, label) {
    clearErr();
    if (!/^image\//.test(blob.type || '')) { reportLoadError(t('s-type')); return; }
    if (blob.size > MAX_BYTES) { reportLoadError(t('s-big')); return; }
    if (S.srcURL) URL.revokeObjectURL(S.srcURL);
    S.srcBlob = blob;
    S.srcURL = URL.createObjectURL(blob);
    setStatus(t('s-load'));
    setBar(0);
    var img = new Image();
    img.onload = function () {
      S.img = img;
      S.cutBlob = null; S.cutImg = null;
      if (S.cutURL) { URL.revokeObjectURL(S.cutURL); S.cutURL = null; }
      if (S.afterURL) { URL.revokeObjectURL(S.afterURL); S.afterURL = null; }
      els.dropWrap.classList.add('hidden');
      els.work.classList.remove('hidden');
      els.controls.classList.add('hidden');
      els.compareRow.classList.add('hidden');
      els.afterWrap.style.display = 'none';
      els.before.src = S.srcURL;
      S.pixels = img.naturalWidth + ' × ' + img.naturalHeight;
      S.resultSize = ''; S.clearPct = ''; S.ms = '';
      els.stats.classList.add('hidden');
      setStatus(t('s-ready'));
      els.run.disabled = false;
      els.run.textContent = t('run');
    };
    img.onerror = function () { reportLoadError(t('s-type')); };
    img.src = S.srcURL;
  }

  function pickFile(f) { if (f) loadBlob(f); }

  els.file.addEventListener('change', function () { pickFile(this.files && this.files[0]); this.value = ''; });

  ['dragenter', 'dragover'].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.add('is-over'); });
  });
  ['dragleave', 'dragend'].forEach(function (ev) {
    els.drop.addEventListener(ev, function () { els.drop.classList.remove('is-over'); });
  });
  els.drop.addEventListener('drop', function (e) {
    e.preventDefault(); els.drop.classList.remove('is-over');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    pickFile(f);
  });
  document.addEventListener('paste', function (e) {
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var f = items[i].getAsFile();
        if (f) { pickFile(f); e.preventDefault(); return; }
      }
    }
  });

  async function loadSample(path) {
    setStatus(t('s-load'));
    try {
      var res = await fetch(path);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var b = await res.blob();
      var f = new File([b], path.split('/').pop(), { type: b.type || 'image/jpeg' });
      loadBlob(f);
    } catch (err) {
      setStatus(t('s-sample-fail'), 'err');
    }
  }
  els.samplePortrait.addEventListener('click', function () { loadSample('../samples/portrait.jpg'); });
  els.sampleProduct.addEventListener('click', function () { loadSample('../samples/product.jpg'); });

  els.again.addEventListener('click', function () {
    els.work.classList.add('hidden');
    els.dropWrap.classList.remove('hidden');
    els.afterWrap.style.display = 'none';
    els.controls.classList.add('hidden');
    els.stats.classList.add('hidden');
    clearErr();
  });

  /* ---------- the model ---------- */
  var libPromise = null;
  function getLib() {
    if (!libPromise) libPromise = import(LIB);
    return libPromise;
  }

  els.run.addEventListener('click', async function () {
    if (S.busy || !S.srcBlob) return;
    S.busy = true;
    els.run.disabled = true;
    clearErr();
    els.controls.classList.add('hidden');
    els.afterWrap.style.display = 'none';
    var started = performance.now();
    try {
      setStatus(t('s-model', { p: 0 }));
      setBar(2);
      var mod = await getLib();
      var out = await mod.removeBackground(S.srcBlob, {
        device: 'cpu',
        progress: function (key, current, total) {
          var pct = total ? Math.round((current / total) * 100) : 0;
          if (key === 'fetch') { setStatus(t('s-model', { p: pct })); setBar(Math.min(88, pct * 0.88)); }
          else { setStatus(t('s-compute', { p: pct })); setBar(88 + pct * 0.1); }
        }
      });
      S.ms = ((performance.now() - started) / 1000).toFixed(1) + ' s';
      S.cutBlob = out;
      var url = URL.createObjectURL(out);
      var im = new Image();
      await new Promise(function (res, rej) { im.onload = res; im.onerror = rej; im.src = url; });
      if (S.cutURL) URL.revokeObjectURL(S.cutURL);
      S.cutURL = url;
      S.cutImg = im;
      measureCutout(im);
      els.afterWrap.style.display = 'block';
      els.compareRow.classList.remove('hidden');
      els.controls.classList.remove('hidden');
      els.stats.classList.remove('hidden');
      els.compareRange.value = 50;
      applyBg();
      setBar(100);
      setStatus(t('s-done'), 'ok');
      els.run.textContent = t('run-again');
    } catch (err) {
      console.error(err);
      setBar(0);
      var msg = String((err && err.message) || err);
      setStatus(t('s-err', { m: msg }), 'err');
      showErr(navigator.onLine ? t('s-err-net') : t('s-err-offline'));
    } finally {
      S.busy = false;
      els.run.disabled = false;
    }
  });

  function measureCutout(im) {
    var w = im.naturalWidth, h = im.naturalHeight;
    var step = Math.max(1, Math.floor(Math.sqrt((w * h) / 120000)));
    var cv = document.createElement('canvas');
    var cw = Math.max(1, Math.floor(w / step)), ch = Math.max(1, Math.floor(h / step));
    cv.width = cw; cv.height = ch;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(im, 0, 0, cw, ch);
    var d = ctx.getImageData(0, 0, cw, ch).data;
    var clear = 0, total = cw * ch;
    for (var i = 3; i < d.length; i += 4) if (d[i] < 16) clear++;
    S.clearPct = Math.round((clear / total) * 100) + '%';
    S.pixels = w + ' × ' + h;
    S.resultSize = L.fmtBytes(S.cutBlob.size);
    statsRender();
  }

  /* ---------- background + compare ---------- */
  function composeCanvas(bg) {
    var im = S.cutImg;
    var cv = document.createElement('canvas');
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    var ctx = cv.getContext('2d');
    if (bg && bg !== 'transparent') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    ctx.drawImage(im, 0, 0);
    return cv;
  }

  function applyBg() {
    if (!S.cutImg) return;
    var cv = composeCanvas(S.bg);
    if (S.afterURL) URL.revokeObjectURL(S.afterURL);
    cv.toBlob(function (b) {
      S.afterURL = URL.createObjectURL(b);
      els.after.src = S.afterURL;
      els.stage.classList.toggle('checker', S.bg === 'transparent');
      setCompare(Number(els.compareRange.value) || 50);
    }, 'image/png');
  }

  function setCompare(v) {
    els.afterWrap.style.width = v + '%';
    document.getElementById('divider').style.left = v + '%';
    var h = els.compare.querySelector('.handle');
    if (h) h.style.left = v + '%';
  }
  els.compareRange.addEventListener('input', function () { setCompare(Number(this.value)); });

  els.bgSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-bg]');
    if (!b) return;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    S.bg = b.getAttribute('data-bg');
    applyBg();
  });
  els.bgColor.addEventListener('input', function () {
    S.bg = this.value;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
    applyBg();
  });

  /* ---------- downloads ---------- */
  function savePng() {
    if (!S.cutImg) return;
    var cv = composeCanvas(S.bg);
    cv.toBlob(function (b) {
      L.download(b, 'looda-cutout-' + cv.width + 'x' + cv.height + '.png');
    }, 'image/png');
  }
  function saveJpg() {
    if (!S.cutImg) return;
    var bg = S.bg === 'transparent' || !S.bg ? '#ffffff' : S.bg;
    var cv = composeCanvas(bg);
    cv.toBlob(function (b) {
      L.download(b, 'looda-cutout-' + cv.width + 'x' + cv.height + '.jpg');
    }, 'image/jpeg', 0.93);
  }
  els.dlPng.addEventListener('click', savePng);
  els.dlJpg.addEventListener('click', saveJpg);

  /* language switch re-renders dynamic copy */
  L.onLang(function () {
    if (S.cutImg) { setStatus(t('s-done'), 'ok'); els.run.textContent = t('run-again'); }
    else if (S.img) { setStatus(t('s-ready')); els.run.textContent = t('run'); }
  });
})();
