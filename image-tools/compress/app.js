/* Target-size image compressor — canvas + binary search, all local. */
(function () {
  'use strict';
  var L = window.Looda;
  var t = function (k, vars) {
    var s = L.t(k);
    if (vars) Object.keys(vars).forEach(function (key) { s = s.replace(new RegExp('\\{' + key + '\\}', 'g'), vars[key]); });
    return s;
  };

  var MAX_BYTES = 25 * 1024 * 1024;
  var $ = function (id) { return document.getElementById(id); };
  var els = {
    dropWrap: $('dropWrap'), drop: $('drop'), file: $('file'), work: $('work'),
    targetSeg: $('targetSeg'), customKB: $('customKB'), formatSeg: $('formatSeg'),
    runAll: $('runAll'), dlZip: $('dlZip'), clear: $('clear'),
    status: $('status'), bar: $('bar'), list: $('list'), summary: $('summary'),
    smN: $('smN'), smBefore: $('smBefore'), smAfter: $('smAfter'), smSaved: $('smSaved'),
    errBox: $('errBox'), sampleBtn: $('sampleBtn'),
    compareCard: $('compareCard'), cmpBefore: $('cmpBefore'), cmpAfter: $('cmpAfter'),
    cmpAfterWrap: $('cmpAfterWrap'), cmpDivider: $('cmpDivider'), cmpRange: $('cmpRange'), cmpInfo: $('cmpInfo')
  };

  var S = { items: [], targetKB: 500, type: 'image/jpeg', busy: false, seq: 0 };

  function say(msg, cls) {
    els.status.textContent = msg || '';
    els.status.className = 'status' + (cls ? ' ' + cls : '');
  }
  function bar(p) { els.bar.style.width = (p == null ? 0 : Math.max(0, Math.min(100, p))) + '%'; }
  function fail(msg) { els.errBox.textContent = msg; els.errBox.classList.remove('hidden'); }
  function clearFail() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }

  /* ---------- target / format controls ---------- */
  function setTarget(kb) {
    S.targetKB = kb;
    var btns = els.targetSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', Number(btns[i].getAttribute('data-kb')) === kb ? 'true' : 'false');
    if (kb >= 1024 && kb % 1024 === 0) els.customKB.value = '';
    renderList();
  }
  els.targetSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-kb]');
    if (!b) return;
    els.customKB.value = '';
    setTarget(Number(b.getAttribute('data-kb')));
  });
  els.customKB.addEventListener('input', function () {
    var v = Number(this.value);
    if (!v || v < 10) return;
    S.targetKB = Math.round(v);
    var btns = els.targetSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', 'false');
  });

  els.formatSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (!b) return;
    S.type = b.getAttribute('data-type');
    var btns = els.formatSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    renderList();
  });

  /* ---------- file intake ---------- */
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
      if (!/^image\//.test(f.type || '')) { item.state = 'fail'; item.reason = t('s-fail-type'); done(); return; }
      if (f.size > MAX_BYTES) { item.state = 'fail'; item.reason = t('s-fail-big'); done(); return; }
      S.items.push(item);
      L.fileToImage(f).then(function (r) {
        item.img = r.img;
        item.srcURL = r.url;
        item.w0 = r.img.naturalWidth;
        item.h0 = r.img.naturalHeight;
        done();
      }).catch(function () {
        item.state = 'fail';
        item.reason = t('s-fail-decode');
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

  els.sampleBtn.addEventListener('click', async function () {
    var paths = ['../samples/portrait.jpg', '../samples/product.jpg'];
    var files = [];
    for (var i = 0; i < paths.length; i++) {
      try {
        var r = await fetch(paths[i]);
        if (!r.ok) continue;
        var b = await r.blob();
        files.push(new File([b], paths[i].split('/').pop(), { type: b.type || 'image/jpeg' }));
      } catch (e) {}
    }
    if (files.length) addFiles(files);
    else fail(t('s-fail-decode'));
  });

  els.clear.addEventListener('click', function () {
    S.items.forEach(function (it) {
      if (it.srcURL) URL.revokeObjectURL(it.srcURL);
      if (it.outURL) URL.revokeObjectURL(it.outURL);
    });
    S.items = [];
    els.work.classList.add('hidden');
    els.dropWrap.classList.remove('hidden');
    els.compareCard.classList.add('hidden');
    els.summary.classList.add('hidden');
    els.dlZip.disabled = true;
    els.list.innerHTML = '';
    say(''); bar(0); clearFail();
  });

  /* ---------- encoding ---------- */
  function canvasFor(img, w, h) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    if (S.type !== 'image/png') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return cv;
  }

  async function encode(img, scaleF, quality) {
    var w = Math.max(1, Math.round(img.naturalWidth * scaleF));
    var h = Math.max(1, Math.round(img.naturalHeight * scaleF));
    var cv = canvasFor(img, w, h);
    var blob = await L.canvasToBlob(cv, S.type, quality);
    return { blob: blob, w: w, h: h, quality: quality, scale: scaleF };
  }

  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  async function fitTarget(img, target, srcFile) {
    // The original already fits the target. Same format: keep the untouched file.
    // Different format: convert, but never let the conversion grow past the original.
    if (srcFile && srcFile.size <= target) {
      if ((srcFile.type || '') === S.type) {
        return { blob: srcFile, w: img.naturalWidth, h: img.naturalHeight, quality: 1, scale: 1, kept: true };
      }
      target = Math.min(target, srcFile.size);
    }
    var q = 0.95;
    var first = await encode(img, 1, q);
    if (first.blob.size <= target) return first;
    if (S.type !== 'image/png') {
      var lo = 0.28, hi = 0.95, best = null;
      for (var i = 0; i < 8; i++) {
        var mid = (lo + hi) / 2;
        var r = await encode(img, 1, mid);
        await tick();
        if (r.blob.size <= target) { best = r; lo = mid; } else { hi = mid; }
      }
      if (best) return best;
    }
    // resolution fallback
    var q2 = S.type === 'image/png' ? undefined : 0.82;
    var slo = 0.1, shi = 0.98, bestS = null;
    for (var j = 0; j < 9; j++) {
      var sm = (slo + shi) / 2;
      var rr = await encode(img, sm, q2);
      await tick();
      if (rr.blob.size <= target) { bestS = rr; slo = sm; } else { shi = sm; }
    }
    if (bestS) return bestS;
    return await encode(img, 0.1, S.type === 'image/png' ? undefined : 0.6);
  }

  /* ---------- run ---------- */
  els.runAll.addEventListener('click', async function () {
    if (S.busy) return;
    var todo = S.items.filter(function (it) { return it.img && it.state !== 'fail'; });
    if (!todo.length) { fail(t('zip-none')); return; }
    S.busy = true;
    els.runAll.disabled = true;
    clearFail();
    var target = S.targetKB * 1024;
    var ok = 0, bad = 0;
    for (var i = 0; i < todo.length; i++) {
      var it = todo[i];
      say(t('s-working', { i: i + 1, n: todo.length, name: it.name }));
      bar(Math.round((i / todo.length) * 100));
      try {
        var res = await fitTarget(it.img, target, it.file);
        if (it.outURL) URL.revokeObjectURL(it.outURL);
        it.outBlob = res.blob;
        it.outURL = URL.createObjectURL(res.blob);
        it.ow = res.w; it.oh = res.h;
        it.quality = res.quality; it.scale = res.scale; it.kept = !!res.kept;
        it.state = 'done';
        ok++;
      } catch (e) {
        console.error(e);
        it.state = 'fail';
        it.reason = String(e && e.message || e);
        bad++;
      }
      renderList();
    }
    bar(100);
    say(t('s-done', { ok: ok, fail: bad }), bad ? 'err' : 'ok');
    updateSummary();
    els.dlZip.disabled = !S.items.some(function (x) { return x.state === 'done'; });
    S.busy = false;
    els.runAll.disabled = false;
  });

  /* ---------- rendering ---------- */
  function extOf(blob) {
    var type = (blob && blob.type) || S.type;
    return /webp/i.test(type) ? 'webp' : /png/i.test(type) ? 'png' : 'jpg';
  }

  function outName(it) {
    var kb = Math.max(1, Math.round(it.outBlob.size / 1024));
    return L.baseName(it.name) + '-' + kb + 'KB.' + extOf(it.outBlob);
  }

  function renderList() {
    els.list.innerHTML = '';
    S.items.forEach(function (it, idx) {
      var row = document.createElement('div');
      row.className = 'fileitem';

      var thumb = document.createElement('img');
      thumb.className = 'thumb';
      thumb.alt = '';
      thumb.src = it.srcURL || '';
      row.appendChild(thumb);

      var meta = document.createElement('div');
      meta.className = 'meta';

      var name = document.createElement('div');
      name.className = 'name';
      name.textContent = it.name;
      meta.appendChild(name);

      var sub = document.createElement('div');
      sub.className = 'sub';
      var targetTxt = (S.targetKB >= 1024 ? (S.targetKB / 1024).toFixed(S.targetKB % 1024 ? 1 : 0) + 'MB' : S.targetKB + 'KB');
      if (it.state === 'fail') {
        sub.innerHTML = '<span class="pill bad">' + (it.reason || 'error') + '</span>';
      } else if (it.state === 'done') {
        if (it.kept) {
          sub.textContent = L.fmtBytes(it.size) + ' · ' + it.ow + '×' + it.oh + ' · ' + t('f-keep');
        } else {
          var pct = Math.round((1 - it.outBlob.size / it.size) * 100);
          sub.textContent = L.fmtBytes(it.size) + ' → ' + L.fmtBytes(it.outBlob.size) + ' (' + pct + '%) · '
            + it.ow + '×' + it.oh + ' · ' + t('f-quality', { q: Math.round((it.quality || 1) * 100) })
            + (it.scale < 0.999 ? ' · ' + t('f-scaled', { p: Math.round(it.scale * 100) }) : '');
        }
      } else if (it.img) {
        sub.textContent = L.fmtBytes(it.size) + ' · ' + it.w0 + '×' + it.h0 + ' · ' + targetTxt;
      } else {
        sub.textContent = L.fmtBytes(it.size);
      }
      meta.appendChild(sub);

      if (it.state === 'done') {
        var acts = document.createElement('div');
        acts.className = 'acts';
        var dl = document.createElement('button');
        dl.type = 'button'; dl.className = 'btn btn-sm'; dl.textContent = t('btn-dl');
        dl.setAttribute('data-dl', String(idx));
        acts.appendChild(dl);
        var cmp = document.createElement('button');
        cmp.type = 'button'; cmp.className = 'btn btn-sm btn-ghost'; cmp.textContent = t('btn-cmp');
        cmp.setAttribute('data-cmp', String(idx));
        acts.appendChild(cmp);
        meta.appendChild(acts);
      }

      row.appendChild(meta);
      els.list.appendChild(row);
    });
  }

  els.list.addEventListener('click', function (e) {
    var dl = e.target.closest('[data-dl]');
    if (dl) {
      var it = S.items[Number(dl.getAttribute('data-dl'))];
      if (it && it.outBlob) L.download(it.outBlob, outName(it));
      return;
    }
    var cmp = e.target.closest('[data-cmp]');
    if (cmp) showCompare(S.items[Number(cmp.getAttribute('data-cmp'))]);
  });

  function showCompare(it) {
    if (!it || !it.outURL) return;
    els.compareCard.classList.remove('hidden');
    els.cmpBefore.src = it.srcURL;
    els.cmpAfter.src = it.outURL;
    els.cmpRange.value = 50;
    setSplit(50);
    var pct = Math.round((1 - it.outBlob.size / it.size) * 100);
    els.cmpInfo.textContent = t('cmp-info', {
      b: L.fmtBytes(it.size), a: L.fmtBytes(it.outBlob.size), p: pct,
      w: it.ow, h: it.oh, q: Math.round((it.quality || 1) * 100)
    });
    els.compareCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setSplit(v) {
    els.cmpAfterWrap.style.width = v + '%';
    els.cmpDivider.style.left = v + '%';
    var h = els.compareCard.querySelector('.handle');
    if (h) h.style.left = v + '%';
  }
  els.cmpRange.addEventListener('input', function () { setSplit(Number(this.value)); });

  function updateSummary() {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    if (!done.length) { els.summary.classList.add('hidden'); return; }
    els.summary.classList.remove('hidden');
    var before = 0, after = 0;
    done.forEach(function (x) { before += x.size; after += x.outBlob.size; });
    els.smN.textContent = done.length + '/' + S.items.length;
    els.smBefore.textContent = L.fmtBytes(before);
    els.smAfter.textContent = L.fmtBytes(after);
    els.smSaved.textContent = Math.round((1 - after / before) * 100) + '%';
  }

  /* ---------- ZIP (store, no external library) ---------- */
  function crc32(bytes) {
    if (!crc32.table) {
      crc32.table = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        crc32.table[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = crc32.table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function dosTime(d) {
    return ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() / 2)) & 0xFFFF;
  }
  function dosDate(d) {
    return (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  }

  async function buildZip(entries) {
    var enc = new TextEncoder();
    var chunks = [];
    var central = [];
    var offset = 0;
    var now = new Date();
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var nameBytes = enc.encode(e.name);
      var data = new Uint8Array(await e.blob.arrayBuffer());
      var crc = crc32(data);

      var lh = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dosTime(now), true);
      dv.setUint16(12, dosDate(now), true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      chunks.push(lh, data);

      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime(now), true);
      cv.setUint16(14, dosDate(now), true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);

      offset += lh.length + data.length;
    }
    var cdSize = central.reduce(function (a, b) { return a + b.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    central.forEach(function (c) { chunks.push(c); });
    chunks.push(eocd);
    return new Blob(chunks, { type: 'application/zip' });
  }

  els.dlZip.addEventListener('click', async function () {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    if (!done.length) { fail(t('zip-none')); return; }
    els.dlZip.disabled = true;
    try {
      var used = {};
      var entries = done.map(function (it) {
        var n = outName(it);
        if (used[n]) { used[n]++; n = L.baseName(n) + '-' + used[n] + '.' + extOf(it.outBlob); }
        else used[n] = 1;
        return { name: n, blob: it.outBlob };
      });
      var zip = await buildZip(entries);
      L.download(zip, 'looda-compressed-' + done.length + 'files.zip');
    } catch (e) {
      console.error(e);
      fail(String(e && e.message || e));
    } finally {
      els.dlZip.disabled = false;
    }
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
  function compressSummary() {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    var isEn = L.lang() === 'en';
    var targetTxt = S.targetKB >= 1024 ? (S.targetKB / 1024).toFixed(S.targetKB % 1024 ? 1 : 0) + (isEn ? ' MB' : ' MB') : S.targetKB + ' KB';
    var before = 0, after = 0;
    done.forEach(function (x) { before += x.size; after += x.outBlob.size; });
    var out = [];
    out.push(isEn
      ? '[LoodaTools image compressor] target ' + targetTxt + ' · ' + done.length + ' file(s)' + (done.length ? ' · ' + L.fmtBytes(before) + ' → ' + L.fmtBytes(after) + ' (' + Math.round((1 - after / before) * 100) + '% saved)' : '')
      : '[LoodaTools 이미지 압축] 목표 ' + targetTxt + ' · ' + done.length + '장' + (done.length ? ' · 원본 ' + L.fmtBytes(before) + ' → 결과 ' + L.fmtBytes(after) + ' (' + Math.round((1 - after / before) * 100) + '% 절감)' : ''));
    done.slice(0, 8).forEach(function (x) {
      out.push('- ' + x.name + ': ' + L.fmtBytes(x.size) + ' → ' + L.fmtBytes(x.outBlob.size) + (x.kept ? (isEn ? ' (original kept)' : ' (원본 유지)') : (isEn ? ' · quality ' : ' · 화질 ') + Math.round((x.quality || 1) * 100) + '%'));
    });
    if (done.length > 8) out.push(isEn ? '… and ' + (done.length - 8) + ' more' : '… 외 ' + (done.length - 8) + '장');
    out.push(isEn ? '※ Processed only in your browser · https://loodatools.com/image-tools/compress/' : '※ 사진은 브라우저 안에서만 처리 · https://loodatools.com/image-tools/compress/');
    return out.join('\n');
  }
  var copyBtn = $('copySummaryBtn'), shareBtn = $('shareLinkBtn');
  if (copyBtn) copyBtn.addEventListener('click', function () { copyText(compressSummary(), t('copy-done')); });
  if (shareBtn) shareBtn.addEventListener('click', function () { copyText(location.origin + location.pathname, t('share-done')); });

  /* ---------- language ---------- */
  L.onLang(function () { renderList(); updateSummary(); });
  setTarget(500);
})();
