/* Bulk image format converter (JPG · PNG · WebP · AVIF input) — canvas only, no upload. */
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
    dropWrap: $('dropWrap'), drop: $('drop'), file: $('file'), work: $('work'),
    formatSeg: $('formatSeg'), quality: $('quality'), qVal: $('qVal'), qWrap: $('qWrap'),
    sizeSeg: $('sizeSeg'), customDim: $('customDim'),
    bgWrap: $('bgWrap'), bgColor: $('bgColor'), bgSeg: $('bgSeg'),
    run: $('run'), zip: $('zip'), clear: $('clear'),
    status: $('status'), bar: $('bar'), list: $('list'), summary: $('summary'),
    smN: $('smN'), smBefore: $('smBefore'), smAfter: $('smAfter'), smTime: $('smTime'),
    errBox: $('errBox'), sample: $('sampleBtn'), avifNote: $('avifNote')
  };

  var S = {
    items: [], type: 'image/jpeg', quality: 0.9, maxDim: 0, bg: '#ffffff',
    busy: false, seq: 0, timing: 0
  };

  function say(msg, cls) { els.status.textContent = msg || ''; els.status.className = 'status' + (cls ? ' ' + cls : ''); }
  function bar(p) { els.bar.style.width = (p == null ? 0 : Math.max(0, Math.min(100, p))) + '%'; }
  function fail(msg) { els.errBox.textContent = msg; els.errBox.classList.remove('hidden'); }
  function clearFail() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }

  /* ---------- formats available in this browser ---------- */
  var FORMATS = [
    { type: 'image/jpeg', label: 'JPG' },
    { type: 'image/png', label: 'PNG' },
    { type: 'image/webp', label: 'WebP' },
    { type: 'image/avif', label: 'AVIF' }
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
    if (FORMATS.some(function (f) { return f.type === 'image/avif'; })) els.avifNote.classList.add('hidden');
    if (FORMATS.length === 1) els.avifNote.textContent = '';
  }

  /* ---------- options ---------- */
  els.formatSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (!b) return;
    S.type = b.getAttribute('data-type');
    var btns = els.formatSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    els.qWrap.classList.toggle('hidden', S.type === 'image/png');
    els.bgWrap.classList.toggle('hidden', S.type === 'image/png');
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
    els.customDim.value = '';
    var btns = els.sizeSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    renderList();
  });
  els.customDim.addEventListener('input', function () {
    var v = Math.round(Number(this.value));
    if (!v || v < 16) return;
    S.maxDim = Math.min(v, 12000);
    var btns = els.sizeSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
    renderList();
  });
  els.bgSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-bg]');
    if (!b) return;
    S.bg = b.getAttribute('data-bg');
    els.bgColor.value = S.bg;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
  });
  els.bgColor.addEventListener('input', function () {
    S.bg = this.value;
    var btns = els.bgSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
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
      var item = { id: ++S.seq, file: f, name: f.name || ('image-' + S.seq), size: f.size, state: 'idle' };
      if (f.size > MAX_BYTES) { item.state = 'fail'; item.reason = t('s-fail-big'); S.items.push(item); done(); return; }
      S.items.push(item);
      U.decode(f).then(function (dec) {
        item.dec = dec; item.w = dec.w; item.h = dec.h;
        item.srcType = labelOf(f.type || '');
        done();
      }).catch(function () {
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
  function labelOf(type) {
    if (/jpe?g/i.test(type)) return 'JPG';
    if (/png/i.test(type)) return 'PNG';
    if (/webp/i.test(type)) return 'WebP';
    if (/avif/i.test(type)) return 'AVIF';
    if (/hei[cf]/i.test(type)) return 'HEIC';
    if (/gif/i.test(type)) return 'GIF';
    if (/bmp/i.test(type)) return 'BMP';
    return (type || '?').replace('image/', '').toUpperCase();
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
    var paths = [['../samples/portrait.jpg', 'sample-portrait.jpg'], ['../samples/product.jpg', 'sample-product.jpg']];
    var files = [];
    for (var i = 0; i < paths.length; i++) {
      try {
        var r = await fetch(paths[i][0]);
        if (!r.ok) continue;
        var b = await r.blob();
        files.push(new File([b], paths[i][1], { type: b.type || 'image/jpeg' }));
      } catch (e) {}
    }
    if (files.length) addFiles(files); else fail(t('s-fail-decode'));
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

  /* ---------- convert ---------- */
  els.run.addEventListener('click', async function () {
    if (S.busy) return;
    var todo = S.items.filter(function (it) { return it.dec && it.state !== 'fail'; });
    if (!todo.length) { fail(t('s-none')); return; }
    S.busy = true; els.run.disabled = true; clearFail();
    var ok = 0, bad = 0, t0 = performance.now();
    for (var i = 0; i < todo.length; i++) {
      var it = todo[i];
      say(t('s-working', { i: i + 1, n: todo.length, name: it.name }));
      bar(Math.round((i / todo.length) * 100));
      try {
        var size = U.fitSize(it.w, it.h, S.maxDim);
        var cv = U.drawTo(it.dec.img, size.w, size.h, S.type, S.bg);
        var blob = await U.encodeAs(cv, S.type, S.type === 'image/png' ? undefined : S.quality);
        if (!blob) throw new Error('ENCODE_FAIL');
        if (it.outURL) URL.revokeObjectURL(it.outURL);
        it.outBlob = blob;
        it.outURL = URL.createObjectURL(blob);
        it.ow = size.w; it.oh = size.h;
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
  function outName(it) { return L.baseName(it.name) + '.' + U.extOfType(S.type); }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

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
      sub.textContent = (it.srcType || '?') + ' ' + L.fmtBytes(it.size) + ' → ' + labelOf(S.type) + ' ' + L.fmtBytes(it.outBlob.size)
        + ' (' + (pct >= 0 ? '−' + pct + '%' : '+' + Math.abs(pct) + '%') + ') · ' + it.ow + '×' + it.oh;
    } else if (it.dec) {
      sub.innerHTML = '<span class="pill ok">' + (it.srcType || '?') + '</span> '
        + L.fmtBytes(it.size) + ' · ' + it.w + '×' + it.h + ' → ' + labelOf(S.type);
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
      meta.appendChild(acts);
    }
    row.appendChild(meta);
    return row;
  }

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
      var entries = done.map(function (it) { return { name: U.uniqueName(outName(it), used), blob: it.outBlob }; });
      var zip = await U.zipStore(entries);
      L.download(zip, 'looda-converted-' + done.length + 'files-' + U.extOfType(S.type) + '.zip');
    } catch (e) {
      console.error(e); fail(String((e && e.message) || e));
    } finally { els.zip.disabled = false; }
  });

  L.onLang(function () { renderList(); updateSummary(); });
  buildFormatSeg();
})();
