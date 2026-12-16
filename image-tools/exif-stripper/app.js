/* EXIF / metadata reader + one-click stripper — reads, shows, then removes. Canvas only, no upload. */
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
    run: $('run'), zip: $('zip'), clear: $('clear'),
    status: $('status'), bar: $('bar'), list: $('list'), summary: $('summary'),
    smN: $('smN'), smFound: $('smFound'), smClean: $('smClean'), smSaved: $('smSaved'),
    errBox: $('errBox'), sample: $('sampleBtn')
  };

  var S = { items: [], type: 'image/jpeg', quality: 0.92, busy: false, seq: 0 };

  function say(msg, cls) { els.status.textContent = msg || ''; els.status.className = 'status' + (cls ? ' ' + cls : ''); }
  function bar(p) { els.bar.style.width = (p == null ? 0 : Math.max(0, Math.min(100, p))) + '%'; }
  function fail(msg) { els.errBox.textContent = msg; els.errBox.classList.remove('hidden'); }
  function clearFail() { els.errBox.classList.add('hidden'); els.errBox.textContent = ''; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- options ---------- */
  els.formatSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (!b) return;
    S.type = b.getAttribute('data-type');
    var btns = els.formatSeg.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i] === b ? 'true' : 'false');
    els.qWrap.classList.toggle('hidden', S.type === 'image/png');
    renderList();
  });
  els.quality.addEventListener('input', function () {
    S.quality = Number(this.value) / 100;
    els.qVal.textContent = this.value;
  });

  /* ---------- intake: read metadata + decode ---------- */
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
        id: ++S.seq, file: f, name: f.name || ('photo-' + S.seq), size: f.size,
        state: 'idle', meta: null, dec: null
      };
      if (f.size > MAX_BYTES) {
        item.state = 'fail'; item.reason = t('s-fail-big'); S.items.push(item);
        pending--; if (!pending) doneAll(); renderList(); return;
      }
      S.items.push(item);
      var readMeta = f.arrayBuffer ? f.arrayBuffer().then(function (buf) {
        item.meta = U.readMeta(buf);
      }).catch(function () { item.meta = null; }) : Promise.resolve();
      readMeta.then(function () {
        return U.decode(f).then(function (dec) {
          item.dec = dec; item.w = dec.w; item.h = dec.h;
          item.state = 'ready';
        }).catch(function () {
          item.state = 'fail';
          item.reason = U.isHeic(f) ? t('s-fail-heic') : t('s-fail-decode');
        });
      }).then(function () {
        pending--;
        if (!pending) doneAll(); else renderList();
      });
    });
    function doneAll() { say(''); bar(0); renderList(); updateSummary(); }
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
    var paths = [['../samples/photo-with-exif.jpg', 'sample-photo-with-exif.jpg']];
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
    say(''); bar(0); clearFail();
  });

  /* ---------- strip + verify ---------- */
  async function stripOne(it) {
    var cv = U.drawTo(it.dec.img, it.w, it.h, S.type);
    var blob = await U.encodeAs(cv, S.type, S.type === 'image/png' ? undefined : S.quality);
    if (!blob) throw new Error('ENCODE_FAIL');
    var check = U.readMeta(await blob.arrayBuffer());
    return { blob: blob, check: check };
  }

  function isClean(m) {
    return m && m.exifCount === 0 && m.tags === 0 && !m.xmp && !m.iptc && !m.makerNote
      && m.comments === 0 && m.textChunks === 0;
  }

  async function runAll() {
    if (S.busy) return;
    var todo = S.items.filter(function (it) { return it.dec && it.state !== 'fail'; });
    if (!todo.length) { fail(t('s-none')); return; }
    S.busy = true; els.run.disabled = true; clearFail();
    var ok = 0, bad = 0;
    for (var i = 0; i < todo.length; i++) {
      var it = todo[i];
      say(t('s-working', { i: i + 1, n: todo.length, name: it.name }));
      bar(Math.round((i / todo.length) * 100));
      try {
        var res = await stripOne(it);
        if (it.outURL) URL.revokeObjectURL(it.outURL);
        it.outBlob = res.blob;
        it.outURL = URL.createObjectURL(res.blob);
        it.check = res.check;
        it.clean = isClean(res.check);
        it.state = 'done';
        it.ow = it.w; it.oh = it.h;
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
    bar(100);
    say(t('s-done', { ok: ok, fail: bad }), bad ? 'err' : 'ok');
    updateSummary();
    els.zip.disabled = !S.items.some(function (x) { return x.state === 'done'; });
    S.busy = false; els.run.disabled = false;
  }
  els.run.addEventListener('click', runAll);

  /* ---------- rendering ---------- */
  function outName(it) { return L.baseName(it.name) + '-clean.' + U.extOfType(S.type); }

  function fieldsOf(m) {
    var out = [];
    var v = m.values || {};
    var dev = [v.Make, v.Model].filter(Boolean).join(' ');
    if (dev) out.push([t('m-device'), dev]);
    if (v.DateTimeOriginal || v.DateTime) out.push([t('m-shot'), v.DateTimeOriginal || v.DateTime]);
    if (v.LensModel) out.push([t('m-lens'), v.LensModel]);
    var expo = [];
    if (typeof v.FNumber === 'number') expo.push('f/' + (Math.round(v.FNumber * 10) / 10));
    if (typeof v.ExposureTime === 'number') expo.push(v.ExposureTime >= 1 ? v.ExposureTime + 's' : '1/' + Math.round(1 / v.ExposureTime) + 's');
    if (v.ISOSpeedRatings) expo.push('ISO ' + v.ISOSpeedRatings);
    if (typeof v.FocalLength === 'number') expo.push(Math.round(v.FocalLength) + 'mm');
    if (expo.length) out.push([t('m-exposure'), expo.join(' · ')]);
    if (v.Software) out.push([t('m-software'), v.Software]);
    if (v.CameraOwnerName) out.push([t('m-owner'), v.CameraOwnerName]);
    if (v.BodySerialNumber) out.push([t('m-serial'), v.BodySerialNumber]);
    if (v.Orientation && v.Orientation !== 1) out.push([t('m-orient'), String(v.Orientation)]);
    if (v.UserComment) out.push([t('m-comment'), v.UserComment]);
    return out;
  }

  function analysis(m, removed) {
    var wrap = document.createElement('div');
    wrap.className = 'an';
    if (!m) {
      wrap.innerHTML = '<p class="small muted">' + esc(t('meta-unknown')) + '</p>';
      return wrap;
    }
    var gps = U.gpsDecimal(m.gps);
    var rows = [];
    if (gps) {
      var link = 'https://www.google.com/maps?q=' + gps.lat.toFixed(6) + ',' + gps.lon.toFixed(6);
      rows.push([t('m-gps'),
        '<a href="' + link + '" target="_blank" rel="noopener noreferrer">'
        + gps.lat.toFixed(6) + ', ' + gps.lon.toFixed(6) + '</a>'
        + (gps.alt != null ? ' · ' + t('m-alt', { a: Math.round(gps.alt) + 'm' }) : '')
        + (gps.date ? ' · ' + gps.date : '')]);
    }
    var f = fieldsOf(m);
    for (var i = 0; i < f.length; i++) rows.push([f[i][0], esc(f[i][1])]);
    var extra = [];
    if (m.makerNote) extra.push('MakerNote');
    if (m.xmp) extra.push('XMP');
    if (m.icc) extra.push('ICC');
    if (m.iptc) extra.push('IPTC');
    if (m.comments) extra.push(t('m-comments', { n: m.comments }));
    if (m.textChunks) extra.push(t('m-text', { n: m.textChunks }));
    if (extra.length) rows.push([t('m-other'), esc(extra.join(' · '))]);

    var head = document.createElement('div');
    head.className = 'row';
    head.style.cssText = 'gap:6px;margin-bottom:2px';
    if (gps || f.length || extra.length) {
      head.innerHTML = '<span class="pill ' + (removed ? 'bad' : 'warn') + '">'
        + esc(removed ? t('meta-removed') : t('meta-found')) + '</span>'
        + '<span class="small muted">' + esc(t('tag-count', { n: m.tags || (f.length + (gps ? 4 : 0)) })) + '</span>';
    } else {
      head.innerHTML = '<span class="pill ok">' + esc(t('meta-none')) + '</span>'
        + '<span class="small muted">' + esc(t('meta-none-hint')) + '</span>';
    }
    wrap.appendChild(head);

    if (rows.length) {
      var dl = document.createElement('dl');
      dl.className = 'kv';
      rows.forEach(function (r) {
        var dt = document.createElement('dt'); dt.textContent = r[0];
        var dd = document.createElement('dd'); dd.innerHTML = r[1];
        dl.appendChild(dt); dl.appendChild(dd);
      });
      wrap.appendChild(dl);
    }
    return wrap;
  }

  /* Blocks left in a freshly encoded file: format markers and colour profiles,
     which carry no personal information. */
  function benignBlock(name) {
    return /ICC|Adobe|iCCP|pHYs|^APP0$|sRGB/.test(name);
  }

  function verifyLine(it) {
    var box = document.createElement('div');
    box.className = 'vline';
    var c = it.check;
    if (!c) { box.textContent = ''; return box; }
    if (it.clean) {
      var rest = c.blocks.filter(function (b) { return !benignBlock(b.name); });
      box.innerHTML = '<span class="pill ok">\u2713 ' + esc(t('v-ok')) + '</span>'
        + '<span class="small muted">' + esc(t('v-detail', {
          exif: c.exifCount, tags: c.tags,
          blocks: rest.length ? rest.map(function (b) { return b.name; }).join(', ') : t('v-none')
        })) + '</span>';
    } else {
      box.innerHTML = '<span class="pill bad">' + esc(t('v-fail')) + '</span>'
        + '<span class="small muted">EXIF ' + c.exifCount + ' \u00b7 tags ' + c.tags + '</span>';
    }
    return box;
  }

  function rowEl(it, idx) {
    var row = document.createElement('div');
    row.className = 'fileitem tall';
    var thumb = document.createElement('img');
    thumb.className = 'thumb'; thumb.alt = ''; thumb.src = (it.dec && it.dec.url) || '';
    row.appendChild(thumb);

    var meta = document.createElement('div');
    meta.className = 'meta';
    var name = document.createElement('div');
    name.className = 'name'; name.textContent = it.name;
    meta.appendChild(name);

    var sub = document.createElement('div');
    sub.className = 'sub';
    if (it.state === 'fail') {
      sub.innerHTML = '<span class="pill bad">' + esc(it.reason || 'error') + '</span>';
    } else if (it.state === 'done') {
      var pct = it.size ? Math.round((1 - it.outBlob.size / it.size) * 100) : 0;
      sub.textContent = L.fmtBytes(it.size) + ' → ' + L.fmtBytes(it.outBlob.size)
        + ' (' + (pct >= 0 ? '−' + pct + '%' : '+' + Math.abs(pct) + '%') + ') · '
        + it.ow + '×' + it.oh;
    } else if (it.dec) {
      sub.textContent = (it.meta ? it.meta.container : 'IMG') + ' · ' + L.fmtBytes(it.size)
        + ' · ' + it.w + '×' + it.h;
    } else {
      sub.textContent = L.fmtBytes(it.size) + ' · ' + t('s-decoding');
    }
    meta.appendChild(sub);

    if (it.state !== 'fail' && it.meta) meta.appendChild(analysis(it.meta, it.state === 'done'));
    if (it.state === 'done') meta.appendChild(verifyLine(it));

    if (it.state === 'ready' || it.state === 'done') {
      var acts = document.createElement('div');
      acts.className = 'acts';
      var one = document.createElement('button');
      one.type = 'button'; one.className = 'btn btn-sm';
      one.textContent = it.state === 'done' ? t('btn-again') : t('btn-clean');
      one.setAttribute('data-one', String(idx));
      acts.appendChild(one);
      if (it.state === 'done') {
        var dl = document.createElement('button');
        dl.type = 'button'; dl.className = 'btn btn-sm btn-primary'; dl.textContent = t('btn-dl');
        dl.setAttribute('data-dl', String(idx));
        acts.appendChild(dl);
      }
      meta.appendChild(acts);
    }
    row.appendChild(meta);
    return row;
  }

  function renderList() {
    els.list.innerHTML = '';
    S.items.forEach(function (it, idx) { els.list.appendChild(rowEl(it, idx)); });
  }

  els.list.addEventListener('click', async function (e) {
    var one = e.target.closest('[data-one]');
    if (one) {
      var it = S.items[Number(one.getAttribute('data-one'))];
      if (!it || !it.dec || S.busy) return;
      S.busy = true; els.run.disabled = true;
      say(t('s-one', { name: it.name }));
      try {
        var res = await stripOne(it);
        if (it.outURL) URL.revokeObjectURL(it.outURL);
        it.outBlob = res.blob;
        it.outURL = URL.createObjectURL(res.blob);
        it.check = res.check; it.clean = isClean(res.check);
        it.state = 'done'; it.ow = it.w; it.oh = it.h;
        say(t('s-one-done'), 'ok');
      } catch (err) {
        console.error(err);
        it.state = 'fail'; it.reason = String((err && err.message) || err);
      }
      renderList(); updateSummary();
      S.busy = false; els.run.disabled = false;
      els.zip.disabled = !S.items.some(function (x) { return x.state === 'done'; });
      return;
    }
    var dl = e.target.closest('[data-dl]');
    if (dl) {
      var d = S.items[Number(dl.getAttribute('data-dl'))];
      if (d && d.outBlob) L.download(d.outBlob, outName(d));
    }
  });

  function updateSummary() {
    var done = S.items.filter(function (x) { return x.state === 'done'; });
    var withMeta = S.items.filter(function (x) { return x.meta && x.meta.tags > 0; });
    els.smFound.textContent = withMeta.length + '/' + S.items.length;
    if (!done.length) {
      els.summary.classList.remove('hidden');
      els.smN.textContent = '0';
      els.smClean.textContent = '—';
      els.smSaved.textContent = '—';
      return;
    }
    els.summary.classList.remove('hidden');
    var clean = done.filter(function (x) { return x.clean; });
    var before = 0, after = 0;
    done.forEach(function (x) { before += x.size; after += x.outBlob.size; });
    els.smN.textContent = done.length + '/' + S.items.length;
    els.smClean.textContent = clean.length + '/' + done.length;
    els.smSaved.textContent = (before ? Math.round((1 - after / before) * 100) : 0) + '%';
  }

  els.zip.addEventListener('click', async function () {
    var done = S.items.filter(function (x) { return x.state === 'done' && x.outBlob; });
    if (!done.length) { fail(t('zip-none')); return; }
    els.zip.disabled = true;
    try {
      var used = {};
      var entries = done.map(function (it) { return { name: U.uniqueName(outName(it), used), blob: it.outBlob }; });
      var zip = await U.zipStore(entries);
      L.download(zip, 'looda-exif-clean-' + done.length + 'photos.zip');
    } catch (e) {
      console.error(e); fail(String((e && e.message) || e));
    } finally { els.zip.disabled = false; }
  });

  L.onLang(function () { renderList(); updateSummary(); });
  updateSummary();
})();
