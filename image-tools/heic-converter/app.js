/* HEIC → JPG / PNG / WebP bulk converter — libheif (WASM) in the tab, no upload. */
(function () {
  'use strict';
  var L = window.Looda, U = window.ImgUtil;
  var t = function (k, vars) {
    var s = L.t(k);
    if (vars) Object.keys(vars).forEach(function (key) {
      s = s.replace(new RegExp('\\{' + key + '\\}', 'g'), vars[key]);
    });
    return s;
  };
  var MAX_BYTES = 60 * 1024 * 1024;
  var $ = function (id) { return document.getElementById(id); };
  var els = {
    dropWrap: $('dropWrap'), drop: $('drop'), file: $('file'),
    work: $('work'), formatSeg: $('formatSeg'), quality: $('quality'), qVal: $('qVal'),
    qWrap: $('qWrap'), sizeSeg: $('sizeSeg'),
    run: $('run'), zip: $('zip'), clear: $('clear'),
    status: $('status'), bar: $('bar'), list: $('list'), summary: $('summary'),
    smN: $('smN'), smBefore: $('smBefore'), smAfter: $('smAfter'), smTime: $('smTime'),
    errBox: $('errBox'), libNote: $('libNote'), sample: $('sampleBtn')
  };

  var S = {
    items: [], type: 'image/jpeg', quality: 0.9, maxDim: 0, busy: false, seq: 0,
    libPromise: null, timing: 0
  };

  function say(msg, cls) { els.status.textContent = msg || ''; els.status.className = 'status' + (cls ? ' ' + cls : ''); }
  function bar(p) { els.bar.style.width = (p == null ? 0 : Math.max(0, Math.min(100, p))) + '%'; }
  function fail(msg) { els.errBox.textContent = msg; els.errBox.classList.remove('hidden'); }
  function clearFail() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }

  /* ---------- options ---------- */
  var FORMATS = [
    { type: 'image/jpeg', label: 'JPG' },
    { type: 'image/png', label: 'PNG' },
    { type: 'image/webp', label: 'WebP' }
  ].filter(function (f) { return U.canEncode(f.type); });

  function buildFormatSeg() {
    els.formatSeg.innerHTML = '';
    FORMATS.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-type', f.type);
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.textContent = f.label;
      els.formatSeg.appendChild(b);
    });
    S.type = FORMATS[0].type;
  }

  els.formatSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (!b) return;
    S.type = b.getAttribute('data-type');
    var btns = els.formatSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    var lossy = S.type !== 'image/png';
    els.qWrap.classList.toggle('hidden', !lossy);
    renderList(); updateSummary();
  });
  els.quality.addEventListener('input', function () {
    S.quality = Number(this.value) / 100;
    els.qVal.textContent = this.value;
  });
  els.sizeSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-dim]');
    if (!b) return;
    S.maxDim = Number(b.getAttribute('data-dim'));
    var btns = els.sizeSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    renderList();
  });

  /* ---------- intake ---------- */
  function addFiles(files) {
    clearFail();
    var arr = Array.prototype.slice.call(files || []);
    if (!arr.length) return;
    els.dropWrap.classList.add('hidden');
    els.work.classList.remove('hidden');
    var pending = arr.length;
    say(t('s-reading', { i: 0, n: arr.length }));
    arr.forEach(function (f) {
      var item = {
        id: ++S.seq, file: f, name: f.name || ('photo-' + S.seq + '.heic'),
        size: f.size, state: 'idle', heic: U.isHeic(f)
      };
      if (f.size > MAX_BYTES) { item.state = 'fail'; item.reason = t('s-fail-big'); S.items.push(item); done(); return; }
      S.items.push(item);
      U.decode(f).then(function (dec) {
        item.dec = dec;
        item.w = dec.w; item.h = dec.h; item.viaHeic = dec.viaHeic;
        done();
      }).catch(function (err) {
        item.state = 'fail';
        item.reason = U.isHeic(f) ? t('s-fail-heic') : t('s-fail-decode');
        done();
      });
    });
    function done() {
      pending--;
      if (pending <= 0) { say(''); bar(0); renderList(); updateSummary(); }
    }
    renderList();
  }

  els.file.addEventListener('change', function () { addFiles(this.files); this.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) {
    els.drop.addEventListener(ev, function (e) { e.preventDefault(); els.drop.classList.add('is-over'); });
  });
  ['dragleave', 'dragend'].forEach(function (ev) {
    els.drop.addEventListener(ev, function () { els.drop.classList.remove('is-over'); });
  });
  els.drop.addEventListener('drop', function (e) {
    e.preventDefault(); els.drop.classList.remove('is-over');
    if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  els.sample.addEventListener('click', async function () {
    try {
      var r = await fetch('../samples/iphone-sample.heic');
      if (!r.ok) throw new Error('sample');
      var b = await r.blob();
      addFiles([new File([b], 'iphone-sample.heic', { type: 'image/heic' })]);
    } catch (e) { fail(t('s-fail-decode')); }
  });

  els.clear.addEventListener('click', function () {
    S.items.forEach(function (it) {
      if (it.dec) U.release(it.dec);
      if (it.outURL) URL.revokeObjectURL(it.outURL);
    });
    S.items = [];
    els.work.classList.add('hidden');
    els.dropWrap.classList.remove('hidden');
    els.summary.classList.add('hidden');
    els.zip.disabled = true;
    els.list.innerHTML = '';
    say(''); bar(0); clearFail(); S.timing = 0;
  });

  /* ---------- decode library note ---------- */
  function ensureLib() {
    if (!S.libPromise) {
      S.libPromise = U.loadHeicLib().catch(function (e) {
        S.libPromise = null; throw e;
      });
    }
    return S.libPromise;
  }

  /* ---------- convert ---------- */
  async function convertOne(it) {
    if (!it.dec) throw new Error('NO_DECODE');
    var size = U.fitSize(it.w, it.h, S.maxDim);
    var cv = U.drawTo(it.dec.img, size.w, size.h, S.type);
    var blob = await U.encodeAs(cv, S.type, S.type === 'image/png' ? undefined : S.quality);
    return { blob: blob, w: size.w, h: size.h, scaled: size.scaled };
  }

  els.run.addEventListener('click', async function () {
    if (S.busy) return;
    var todo = S.items.filter(function (it) { return it.dec && it.state !== 'fail'; });
    if (!todo.length) { fail(t('s-none')); return; }
    S.busy = true; els.run.disabled = true; clearFail();

    var needHeic = todo.some(function (it) { return it.heic; });
    if (needHeic) {
      els.libNote.classList.remove('hidden');
      els.libNote.textContent = t('lib-loading');
      try { await ensureLib(); }
      catch (e) {
        els.libNote.textContent = '';
        els.libNote.classList.add('hidden');
        fail(t('s-lib-fail'));
        S.busy = false; els.run.disabled = false;
        return;
      }
      els.libNote.classList.add('hidden');
    }

    var ok = 0, bad = 0;
    var t0 = performance.now();
    for (var i = 0; i < todo.length; i++) {
      var it = todo[i];
      say(t('s-working', { i: i + 1, n: todo.length, name: it.name }));
      bar(Math.round((i / todo.length) * 100));
      try {
        var res = await convertOne(it);
        if (it.outURL) URL.revokeObjectURL(it.outURL);
        it.outBlob = res.blob;
        it.outURL = URL.createObjectURL(res.blob);
        it.ow = res.w; it.oh = res.h; it.scaled = res.scaled;
        it.state = 'done';
        ok++;
      } catch (e) {
        console.error(e);
        it.state = 'fail';
        it.reason = e && e.message === 'ENC_UNSUPPORTED' ? t('s-fail-encode', { f: U.extOfType(S.type).toUpperCase() }) : String((e && e.message) || e);
        bad++;
      }
      renderList();
      await U.tick();
    }
    S.timing = performance.now() - t0;
    bar(100);
    say(t('s-done', { ok: ok, fail: bad }), bad ? 'err' : 'ok');
    updateSummary();
    els.zip.disabled = !S.items.some(function (x) { return x.state === 'done'; });
    S.busy = false; els.run.disabled = false;
  });

  /* ---------- rendering ---------- */
  function outName(it) {
    return L.baseName(it.name) + '.' + U.extOfType(S.type);
  }
  function rowEl(it, idx) {
    var row = document.createElement('div');
    row.className = 'fileitem';
    var thumb = document.createElement('img');
    thumb.className = 'thumb'; thumb.alt = '';
    thumb.src = (it.dec && it.dec.url) || '';
    row.appendChild(thumb);

    var meta = document.createElement('div');
    meta.className = 'meta';
    var name = document.createElement('div');
    name.className = 'name'; name.textContent = it.name;
    meta.appendChild(name);

    var sub = document.createElement('div');
    sub.className = 'sub';
    if (it.state === 'fail') {
      sub.innerHTML = '<span class="pill bad">' + escapeHtml(it.reason || 'error') + '</span>';
    } else if (it.state === 'done') {
      var pct = it.size ? Math.round((1 - it.outBlob.size / it.size) * 100) : 0;
      sub.textContent = L.fmtBytes(it.size) + ' → ' + L.fmtBytes(it.outBlob.size)
        + ' · ' + it.w + '×' + it.h + ' → ' + it.ow + '×' + it.oh
        + ' · ' + (pct >= 0 ? '−' + pct + '%' : '+' + Math.abs(pct) + '%');
    } else if (it.dec) {
      sub.innerHTML = '<span class="pill ok">' + (it.viaHeic ? 'HEIC' : 'IMG') + '</span> '
        + L.fmtBytes(it.size) + ' · ' + it.w + '×' + it.h;
    } else {
      sub.textContent = L.fmtBytes(it.size) + ' · ' + t('s-decoding');
    }
    meta.appendChild(sub);

    if (it.state === 'done') {
      var acts = document.createElement('div');
      acts.className = 'acts';
      var dl = document.createElement('button');
      dl.type = 'button'; dl.className = 'btn btn-sm'; dl.textContent = t('btn-dl');
      dl.setAttribute('data-dl', String(idx));
      acts.appendChild(dl);
      var keep = document.createElement('span');
      keep.className = 'pill warn';
      keep.textContent = t('no-exif');
      acts.appendChild(keep);
      meta.appendChild(acts);
    }
    row.appendChild(meta);
    return row;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function renderList() {
    els.list.innerHTML = '';
    S.items.forEach(function (it, idx) { els.list.appendChild(rowEl(it, idx)); });
  }

  els.list.addEventListener('click', function (e) {
    var dl = e.target.closest('[data-dl]');
    if (!dl) return;
    var it = S.items[Number(dl.getAttribute('data-dl'))];
    if (it && it.outBlob) L.download(it.outBlob, outName(it));
  });

  function updateSummary() {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    if (!done.length) { els.summary.classList.add('hidden'); return; }
    els.summary.classList.remove('hidden');
    var before = 0, after = 0;
    done.forEach(function (x) { before += x.size; after += x.outBlob.size; });
    els.smN.textContent = done.length + '/' + S.items.length;
    els.smBefore.textContent = L.fmtBytes(before);
    els.smAfter.textContent = L.fmtBytes(after);
    els.smTime.textContent = (S.timing / 1000).toFixed(1) + 's';
  }

  els.zip.addEventListener('click', async function () {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    if (!done.length) { fail(t('zip-none')); return; }
    els.zip.disabled = true;
    try {
      var used = {};
      var entries = done.map(function (it) {
        return { name: U.uniqueName(outName(it), used), blob: it.outBlob };
      });
      var zip = await U.zipStore(entries);
      L.download(zip, 'looda-heic-' + done.length + 'photos.' + U.extOfType(S.type) + '.zip');
    } catch (e) {
      console.error(e); fail(String((e && e.message) || e));
    } finally { els.zip.disabled = false; }
  });

  /* ---------- 결과 요약 복사 · 링크 공유 ---------- */
  function copyText(text, doneMsg) {
    var done = function () {
      var m = $('shareMsg');
      if (m) { m.textContent = doneMsg; setTimeout(function () { if (m.textContent === doneMsg) m.textContent = ''; }, 2200); }
    };
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }
  function heicSummary() {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    var isEn = L.lang() === 'en';
    var before = 0, after = 0;
    done.forEach(function (x) { before += x.size; after += x.outBlob.size; });
    var out = [];
    out.push(isEn
      ? '[LoodaTools HEIC converter] ' + U.extOfType(S.type) + ' · ' + done.length + ' file(s)' + (done.length ? ' · ' + L.fmtBytes(before) + ' → ' + L.fmtBytes(after) + ' (' + Math.round((1 - after / before) * 100) + '% saved) · ' + (S.timing / 1000).toFixed(1) + 's' : '')
      : '[LoodaTools HEIC 변환] ' + U.extOfType(S.type) + ' · ' + done.length + '장' + (done.length ? ' · ' + L.fmtBytes(before) + ' → ' + L.fmtBytes(after) + ' (' + Math.round((1 - after / before) * 100) + '% 절감) · ' + (S.timing / 1000).toFixed(1) + 's' : ''));
    done.slice(0, 8).forEach(function (x) {
      out.push('- ' + x.name + ': ' + L.fmtBytes(x.size) + ' → ' + L.fmtBytes(x.outBlob.size) + ' · ' + x.ow + '×' + x.oh + (isEn ? ' · EXIF removed' : ' · EXIF 제거됨'));
    });
    if (done.length > 8) out.push(isEn ? '… and ' + (done.length - 8) + ' more' : '… 외 ' + (done.length - 8) + '장');
    out.push(isEn ? '※ Converted only in your browser · https://loodatools.com/image-tools/heic-converter/' : '※ 사진은 브라우저 안에서만 변환 · https://loodatools.com/image-tools/heic-converter/');
    return out.join('\n');
  }
  var copyBtn = $('copySummaryBtn'), shareBtn = $('shareLinkBtn');
  if (copyBtn) copyBtn.addEventListener('click', function () { copyText(heicSummary(), t('copy-done')); });
  if (shareBtn) shareBtn.addEventListener('click', function () { copyText(location.origin + location.pathname, t('share-done')); });

  /* ---------- language ---------- */
  L.onLang(function () { renderList(); updateSummary(); });
  buildFormatSeg();
})();
