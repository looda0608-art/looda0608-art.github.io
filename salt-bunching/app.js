/* SALT + Charitable Bunching 2-Year Optimizer — UI (no dependencies) */
(function () {
  'use strict';
  var E = window.SBEngine;
  var YEARS = [2026, 2027];
  var CARD_FONT = "'Liberation Sans', 'Helvetica Neue', Arial, 'Segoe UI', Roboto, 'Noto Sans', sans-serif";
  var lastResult = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function fmt(n) {
    var v = Math.round(Number(n) || 0);
    var s = Math.abs(v).toLocaleString('en-US');
    return (v < 0 ? '\u2212$' : '$') + s;
  }
  function fmtSigned(n) {
    var v = Math.round(Number(n) || 0);
    if (v > 0) return '+$' + v.toLocaleString('en-US');
    if (v < 0) return '\u2212$' + Math.abs(v).toLocaleString('en-US');
    return '$0';
  }
  function pct(r) { return Math.round(r * 100) + '%'; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(el) {
    var v = parseFloat(String(el.value).replace(/[$,]/g, ''));
    return isFinite(v) && v > 0 ? v : 0;
  }
  function fsLabel(fs) { return E.FILING_LABEL[fs] || fs; }

  function yearCard(y) { return $('.year-card[data-year="' + y + '"]'); }
  function field(y, name) { return $('[data-field="' + name + '"]', yearCard(y)); }

  function readInput() {
    var years = {};
    YEARS.forEach(function (y) {
      years[y] = {
        fs: field(y, 'fs').value,
        agi: num(field(y, 'agi')),
        magi: num(field(y, 'magi')),
        salt: num(field(y, 'salt')),
        prop: num(field(y, 'prop')),
        mortgage: num(field(y, 'mortgage')),
        cash: num(field(y, 'cash')),
        stock: num(field(y, 'stock')),
        other: num(field(y, 'other'))
      };
    });
    return E.normalizeInput({ years: years, rateMode: $('#rateMode').value });
  }

  function applyInput(input) {
    YEARS.forEach(function (y) {
      var o = input.years[y];
      field(y, 'fs').value = o.fs;
      ['agi', 'magi', 'salt', 'prop', 'mortgage', 'cash', 'stock', 'other'].forEach(function (k) {
        field(y, k).value = o[k] ? String(o[k]) : '';
      });
    });
    $('#rateMode').value = input.rateMode;
  }

  /* ----------------------------------------------------------- URL */
  function toQuery(input) {
    var p = new URLSearchParams();
    YEARS.forEach(function (y, i) {
      var k = i + 1, o = input.years[y];
      p.set('fs' + k, o.fs);
      p.set('agi' + k, String(o.agi));
      p.set('salt' + k, String(o.salt));
      p.set('mort' + k, String(o.mortgage));
      p.set('cash' + k, String(o.cash));
      p.set('stock' + k, String(o.stock));
      if (o.prop) p.set('prop' + k, String(o.prop));
      if (o.magi) p.set('magi' + k, String(o.magi));
      if (o.other) p.set('other' + k, String(o.other));
    });
    if (input.rateMode !== 'auto') p.set('rate', input.rateMode);
    return p;
  }

  function fromQuery(q) {
    var def = E.defaultInput();
    function g(key, dflt) {
      var v = q.get(key);
      if (v == null || v === '') return dflt;
      var n = parseFloat(String(v).replace(/[$,]/g, ''));
      return isFinite(n) ? n : dflt;
    }
    YEARS.forEach(function (y, i) {
      var k = i + 1, d = def.years[y], o = def.years[y];
      o.fs = q.get('fs' + k) || d.fs;
      o.agi = g('agi' + k, d.agi);
      o.magi = g('magi' + k, d.magi);
      o.salt = g('salt' + k, d.salt);
      o.prop = g('prop' + k, d.prop);
      o.mortgage = g('mort' + k, d.mortgage);
      o.cash = g('cash' + k, d.cash);
      o.stock = g('stock' + k, d.stock);
      o.other = g('other' + k, d.other);
    });
    def.rateMode = q.get('rate') || 'auto';
    return E.normalizeInput(def);
  }

  function currentShareUrl(input) {
    return location.origin + location.pathname + '?' + toQuery(input).toString();
  }

  function syncUrl(input) {
    try {
      var qs = toQuery(input).toString();
      history.replaceState(null, '', location.pathname + '#' + qs);
    } catch (err) { /* file:// or sandbox */ }
  }

  /* ----------------------------------------------------------- rendering */
  function detailRow(label, cells, cls) {
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td>' + cells.map(function (c) {
      return typeof c === 'object' ? '<td class="' + (c.cls || '') + '">' + c.html + '</td>' : '<td>' + c + '</td>';
    }).join('') + '</tr>';
  }

  function methodText(y) {
    return y.itemizes ? 'Itemize' : 'Standard';
  }

  function render(r) {
    lastResult = r;
    var sp = r.spread.sim, bb = r.bestBunch ? r.bestBunch.sim : null;
    var s26 = sp.years[2026], s27 = sp.years[2027];
    var b26 = bb ? bb.years[2026] : s26, b27 = bb ? bb.years[2027] : s27;
    var taxSaved = r.taxSaved;              // positive = bunching lowers tax
    var modeNote = r.manualRate == null
      ? 'Exact 2026 + 2027 brackets (auto)'
      : 'Flat ' + pct(r.manualRate) + ' marginal rate (manual)';

    /* ---- verdict ---- */
    var v = $('#verdict');
    v.className = 'verdict';
    var kicker = r.manualRate == null ? '2-YEAR RESULT · 2026 + 2027 FEDERAL INCOME TAX' : '2-YEAR RESULT · AT A ' + pct(r.manualRate) + ' MARGINAL RATE';
    var big, sub, planline;
    if (taxSaved > 0.5) {
      big = 'Bunching saves ' + fmt(Math.round(taxSaved));
      sub = 'Best bunch plan: ' + esc(r.bestBunch.shortLabel) + '. It adds ' + fmt(r.deductionGain) + ' of deductions over two years and cuts your combined 2026 + 2027 federal income tax by ' + fmt(Math.round(taxSaved)) + ' versus spreading the same gifts and taxes across both years.';
      planline = 'Optimizer pick: ' + r.bestBunch.label + ' · vs. spreading: ' + fmtSigned(r.deductionGain) + ' deduction';
    } else if (taxSaved < -0.5) {
      v.className = 'verdict neg';
      big = 'Spreading is already the better plan';
      sub = 'The best bunching plan (' + esc(r.bestBunch.shortLabel) + ') would raise your 2-year federal income tax by ' + fmt(Math.round(-taxSaved)) + '. Your two-year deduction would ' + (r.deductionGain < 0 ? 'fall' : 'change') + ' by ' + fmt(r.deductionGain) + '. Bunching wins only when the empty year drops to the standard deduction (or when the 0.5% floor you save beats what you give up).';
      planline = 'Best bunch attempt: ' + r.bestBunch.label + ' · vs. spreading: ' + fmtSigned(r.deductionGain) + ' deduction';
    } else {
      v.className = 'verdict flat';
      big = 'Spreading and bunching tie';
      sub = 'Under these numbers every timing plan lands on the same 2-year federal income tax. Spreading is simpler, so there is no reason to bunch.';
      planline = 'No timing gain: ' + fmtSigned(r.deductionGain) + ' deduction, $0 tax difference';
    }
    v.innerHTML =
      '<div class="kicker">' + kicker + '</div>' +
      '<div class="big" id="verdictBig">' + big + '</div>' +
      '<div class="sub">' + sub + '</div>' +
      '<div class="planline">' + planline + '</div>';

    /* ---- stat tiles ---- */
    var tiles = [
      {
        cls: r.deductionGain > 0 ? 'pos' : (r.deductionGain < 0 ? 'neg' : ''),
        k: 'Extra deduction from bunching',
        v: fmtSigned(r.deductionGain),
        s: 'Spread ' + fmt(sp.totalDeduction) + ' → Bunch ' + fmt(bb ? bb.totalDeduction : sp.totalDeduction) + ' (2 yrs)'
      },
      {
        cls: taxSaved > 0 ? 'pos' : (taxSaved < 0 ? 'neg' : ''),
        k: 'Federal tax saved over 2 years',
        v: (taxSaved > 0 ? '' : (taxSaved < 0 ? '\u2212' : '')) + fmt(Math.abs(Math.round(taxSaved))),
        s: (r.manualRate == null
          ? 'Spread ' + fmt(sp.totalTax) + ' → Bunch ' + fmt(bb ? bb.totalTax : sp.totalTax)
          : 'At ' + pct(r.manualRate) + ' on the deduction change')
      },
      {
        cls: '',
        k: 'Spread · 2-year deduction',
        v: fmt(sp.totalDeduction),
        s: '2026 ' + fmt(s26.deduction) + ' + 2027 ' + fmt(s27.deduction)
      },
      {
        cls: 'gold',
        k: 'Bunch · 2-year federal tax',
        v: fmt(bb ? bb.totalTax : sp.totalTax),
        s: (bb ? '2026 ' + fmt(b26.tax) + ' + 2027 ' + fmt(b27.tax) : 'Same as spread')
      }
    ];
    $('#statGrid').innerHTML = tiles.map(function (t) {
      return '<div class="stat ' + t.cls + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + t.s + '</div></div>';
    }).join('');

    /* ---- spread vs bunch table ---- */
    function diffCell(d) { // d = bunch tax - spread tax (negative is good)
      var t = Math.round(d);
      if (t === 0) return { html: '$0', cls: '' };
      return { html: fmtSigned(t), cls: t < 0 ? 'pos' : 'neg' };
    }
    var planRows = '';
    planRows += '<tr><td><b>Scenario A — Spread as planned</b></td><td>' + fmt(s26.deduction) + '</td><td>' + fmt(s27.deduction) + '</td><td>' + fmt(sp.totalDeduction) + '</td><td>' + fmt(sp.totalTax) + '</td><td>—</td></tr>';
    if (bb) {
      planRows += '<tr class="win"><td><b>Scenario B — ' + esc(r.bestBunch.shortLabel) + '</b></td><td>' + fmt(b26.deduction) + '</td><td>' + fmt(b27.deduction) + '</td><td>' + fmt(bb.totalDeduction) + '</td><td>' + fmt(bb.totalTax) + '</td>' + (function () {
        var d = diffCell(bb.totalTax - sp.totalTax);
        return '<td class="' + d.cls + '">' + d.html + '</td>';
      })() + '</tr>';
    }
    $('#planTableBody').innerHTML = planRows;

    /* ---- all plans ranked ---- */
    $('#allPlansBody').innerHTML = r.ranked.map(function (p, i) {
      var d = Math.round(p.sim.totalTax - sp.totalTax);
      var dd = d === 0 ? { html: '$0', cls: '' } : { html: fmtSigned(d), cls: d < 0 ? 'pos' : 'neg' };
      return '<tr' + (i === 0 ? ' class="win"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(p.label) + '</td><td>' + fmt(p.sim.totalDeduction) + '</td><td>' + fmt(p.sim.totalTax) + '</td><td class="' + dd.cls + '">' + dd.html + '</td></tr>';
    }).join('');

    /* ---- year-by-year breakdown ---- */
    var cols = [s26, s27, b26, b27];
    var rows = '';
    rows += detailRow('Filing status', cols.map(function (y) { return esc(fsLabel(y.fs)); }));
    rows += detailRow('AGI', cols.map(function (y) { return fmt(y.agi); }));
    rows += detailRow('MAGI (SALT phase-down)', cols.map(function (y) { return fmt(y.magi); }));
    rows += detailRow('SALT paid', cols.map(function (y) { return fmt(y.saltPaid); }));
    rows += detailRow('SALT cap after phase-down', cols.map(function (y) { return fmt(y.saltCap); }));
    rows += detailRow('SALT deducted', cols.map(function (y) { return fmt(y.saltAllowed); }));
    rows += detailRow('Mortgage interest', cols.map(function (y) { return fmt(y.mortgage); }));
    rows += detailRow('Cash gifts made', cols.map(function (y) { return fmt(y.cashGift); }));
    rows += detailRow('Stock / DAF gifts made', cols.map(function (y) { return fmt(y.stockGift); }));
    if (cols.some(function (y) { return y.carryInStock || y.carryInCash || y.stockCarryOut || y.cashCarryOut; })) {
      rows += detailRow('Charitable carry-in (prior year)', cols.map(function (y) { return fmt(y.carryInStock + y.carryInCash); }));
      rows += detailRow('Carry-out to next year (over 30%/60% AGI limit)', cols.map(function (y) { return fmt(y.stockCarryOut + y.cashCarryOut); }), 'sub-row');
    }
    rows += detailRow('0.5% AGI floor', cols.map(function (y) {
      var fl = y.stockFloor + y.cashFloor;
      return { html: fl > 0.005 ? '\u2212' + fmt(fl) : '$0' };
    }));
    rows += detailRow('Charitable deduction after floor', cols.map(function (y) { return fmt(y.charityItemized); }));
    rows += detailRow('Other itemized deductions', cols.map(function (y) { return fmt(y.other); }));
    rows += detailRow('Itemized before \u00a768', cols.map(function (y) { return fmt(y.itemizedRaw); }));
    rows += detailRow('\u00a768 2/37 reduction (37% bracket)', cols.map(function (y) { return { html: y.s68 > 0.005 ? '\u2212' + fmt(y.s68) : '$0' }; }));
    rows += detailRow('Itemized after \u00a768', cols.map(function (y) { return fmt(y.itemizedAfter); }));
    rows += detailRow('Standard deduction', cols.map(function (y) { return fmt(y.standard); }));
    rows += detailRow('Non-itemizer cash deduction <span style="color:var(--dim-2)">(only if not itemizing)</span>', cols.map(function (y) { return fmt(y.itemizes ? 0 : y.nonItemizerDed); }));
    rows += detailRow('Deduction used <span style="color:var(--dim-2)">(itemize vs. standard)</span>', cols.map(function (y) { return { html: fmt(y.deduction) + ' <span class="dimtag">' + methodText(y) + '</span>' }; }), 'hl');
    rows += detailRow('Taxable income', cols.map(function (y) { return fmt(y.taxable); }));
    rows += detailRow('Federal income tax', cols.map(function (y) { return fmt(y.tax); }), 'hl');
    rows += detailRow('Marginal bracket', cols.map(function (y) { return pct(y.marginalRate); }), 'sub-row');
    $('#detailHead').innerHTML =
      '<tr><th>Line</th><th>Spread 2026</th><th>Spread 2027</th><th>Bunch 2026</th><th>Bunch 2027</th></tr>';
    $('#detailBody').innerHTML = rows;

    /* ---- why cards ---- */
    var why = [];
    var floorSpread = (s26.stockFloor + s26.cashFloor) + (s27.stockFloor + s27.cashFloor);
    var floorBunch = (b26.stockFloor + b26.cashFloor) + (b27.stockFloor + b27.cashFloor);
    if (Math.abs(floorSpread - floorBunch) > 0.5) {
      why.push({
        h: 'The 0.5% AGI floor',
        p: floorSpread > floorBunch
          ? 'Each itemized year loses 0.5% of AGI before charity counts. Spread out, those floors cost you ' + fmt(floorSpread) + '; bunched, they cost ' + fmt(floorBunch) + ' \u2014 keeping ' + fmt(floorSpread - floorBunch) + ' more of your gifts deductible.'
          : 'Bunching actually increases the floor you lose: ' + fmt(floorBunch) + ' versus ' + fmt(floorSpread) + ' spread out. That is ' + fmt(floorBunch - floorSpread) + ' less charitable deduction.'
      });
    } else {
      why.push({
        h: 'The 0.5% AGI floor',
        p: 'The floor costs the same either way (' + fmt(floorSpread) + ' over two years). It is 0.5% of AGI in each year you itemize, so a year that takes the standard deduction pays no floor at all.'
      });
    }
    if (bb && r.bestBunch.charityTiming !== 'split' && r.bestBunch.propTiming !== 'split') {
      why.push({
        h: 'Charity + property tax together',
        p: 'The winning plan moves both charitable gifts and shiftable property tax into the same year, pushing that year\u2019s itemized deductions well above the standard deduction. The other year drops back to the standard deduction (and, for cash gifts left in that year, the up-to-$1,000/$2,000 non-itemizer deduction).'
      });
    } else if (bb && r.bestBunch.charityTiming !== 'split') {
      why.push({
        h: 'Why the other year stays itemized',
        p: 'Even with no gift in the empty year, SALT + mortgage interest still beat the standard deduction, so that year keeps itemizing. Bunching still helps \u2014 you pay the 0.5% floor only once \u2014 but the standard deduction is not used.'
      });
    } else if (bb && r.bestBunch.propTiming !== 'split') {
      why.push({
        h: 'Property tax is doing the bunching',
        p: 'The optimizer shifts shiftable property tax into one year; the charitable gifts stay spread. That works when one year falls below the standard deduction and the other year has room under the SALT cap.'
      });
    }
    var saltOver = [s26, s27, b26, b27].reduce(function (m, y) { return Math.max(m, y.saltPaid - y.saltAllowed); }, 0);
    var capNote = 'Your SALT stays inside the cap in the years that matter, so the cap is not the limit here.';
    if (saltOver > 0.5) {
      var worst = [s26, s27, b26, b27].reduce(function (m, y) { return (y.saltPaid - y.saltAllowed) > (m.saltPaid - m.saltAllowed) ? y : m; }, s26);
      var phased = worst.saltCap < (worst.fs === 'mfs' ? E.YEARS[worst.year].salt.mfsCap : E.YEARS[worst.year].salt.cap) - 0.5;
      capNote = 'SALT above the cap is simply lost. In ' + worst.year + ' only ' + fmt(worst.saltAllowed) + ' of ' + fmt(worst.saltPaid) + ' is deductible' +
        (phased ? ' because MAGI is above the phase-down threshold (' + fmt(worst.fs === 'mfs' ? E.YEARS[worst.year].salt.mfsThreshold : E.YEARS[worst.year].salt.threshold) + '), cutting the cap to ' + fmt(worst.saltCap) + '.' : ' (cap ' + fmt(worst.saltCap) + ').');
    }
    why.push({ h: 'SALT cap ' + fmt(E.YEARS[2026].salt.cap) + ' / ' + fmt(E.YEARS[2027].salt.cap), p: capNote });

    var stockTotal = 0; cols.forEach(function (y) { stockTotal += y.stockGift; });
    if (stockTotal > 0) {
      why.push({
        h: 'Stock / DAF gifts only work when you itemize',
        p: 'Appreciated stock or DAF gifts of ' + fmt(stockTotal) + ' are deductible only as an itemized deduction, absorb the 0.5% floor first, and face a 30% of AGI ceiling. They never qualify for the $1,000 / $2,000 non-itemizer cash deduction.'
      });
    } else {
      why.push({
        h: 'Cash vs. stock',
        p: 'No stock/DAF gifts entered. Cash gifts can use the $1,000 ($2,000 joint) non-itemizer deduction in a year you take the standard deduction. A gift of appreciated stock to a DAF is the classic bunching tool, but it counts only when you itemize \u2014 add it above to compare.'
      });
    }
    $('#why').innerHTML = why.slice(0, 4).map(function (w) {
      return '<div class="why-item"><h3>' + w.h + '</h3><p>' + w.p + '</p></div>';
    }).join('');

    /* ---- disclaimer fine print ---- */
    $('#finePrint').textContent = 'Estimates only, for tax years 2026 and 2027, using ' + modeNote.toLowerCase() + '. Not tax or legal advice.';
    return r;
  }

  function summaryText(r) {
    var input = r.input, y1 = input.years[2026], y2 = input.years[2027];
    var lines = [];
    lines.push('SALT + Charitable Bunching Optimizer (2026\u20132027)');
    lines.push('2026: ' + fsLabel(y1.fs) + ' \u00b7 AGI ' + fmt(y1.agi) + ' \u00b7 SALT ' + fmt(y1.salt) + ' \u00b7 mortgage ' + fmt(y1.mortgage) + ' \u00b7 cash gifts ' + fmt(y1.cash) + (y1.stock ? ' \u00b7 stock/DAF ' + fmt(y1.stock) : ''));
    lines.push('2027: ' + fsLabel(y2.fs) + ' \u00b7 AGI ' + fmt(y2.agi) + ' \u00b7 SALT ' + fmt(y2.salt) + ' \u00b7 mortgage ' + fmt(y2.mortgage) + ' \u00b7 cash gifts ' + fmt(y2.cash) + (y2.stock ? ' \u00b7 stock/DAF ' + fmt(y2.stock) : ''));
    lines.push('Spread: 2-yr deduction ' + fmt(r.spread.sim.totalDeduction) + ' \u00b7 2-yr federal tax ' + fmt(r.spread.sim.totalTax));
    if (r.bestBunch) {
      lines.push('Best bunch plan (' + r.bestBunch.shortLabel + '): 2-yr deduction ' + fmt(r.bestBunch.sim.totalDeduction) + ' \u00b7 2-yr federal tax ' + fmt(r.bestBunch.sim.totalTax));
    }
    if (r.taxSaved > 0.5) lines.push('\u2192 Bunching saves ' + fmt(Math.round(r.taxSaved)) + ' over 2 years (extra deduction ' + fmtSigned(r.deductionGain) + ').');
    else if (r.taxSaved < -0.5) lines.push('\u2192 Spreading wins: the best bunching plan costs ' + fmt(Math.round(-r.taxSaved)) + ' more over 2 years.');
    else lines.push('\u2192 Tie: bunching does not change the 2-year federal tax.');
    lines.push('Estimate only, not tax advice. ' + currentShareUrl(r.input));
    return lines.join('\n');
  }

  /* ----------------------------------------------------------- clipboard */
  function copyText(text, msgEl) {
    window.SB.lastCopy = text;
    function done() { if (msgEl) { msgEl.textContent = 'Copied!'; setTimeout(function () { msgEl.textContent = ''; }, 2200); } }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (msgEl) msgEl.textContent = ok ? 'Copied!' : 'Copy failed \u2014 select the text instead';
      if (ok) setTimeout(function () { msgEl.textContent = ''; }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  /* ----------------------------------------------------------- canvas card */
  function fitText(ctx, text, maxWidth, size, weight, family) {
    var s = size;
    do {
      ctx.font = weight + ' ' + s + 'px ' + (family || CARD_FONT);
      if (ctx.measureText(text).width <= maxWidth) break;
      s -= 2;
    } while (s > 14);
    return s;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function drawCard(r) {
    var W = 1200, H = 675;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var input = r.input, y1 = input.years[2026], y2 = input.years[2027];

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#07111e'); g.addColorStop(0.55, '#0b1b30'); g.addColorStop(1, '#103046');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(1010, 60, 10, 1010, 60, 420);
    glow.addColorStop(0, 'rgba(79,209,197,0.20)'); glow.addColorStop(1, 'rgba(79,209,197,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    var glow2 = ctx.createRadialGradient(90, 640, 10, 90, 640, 380);
    glow2.addColorStop(0, 'rgba(246,196,83,0.12)'); glow2.addColorStop(1, 'rgba(246,196,83,0)');
    ctx.fillStyle = glow2; ctx.fillRect(0, 0, W, H);

    // header label
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#4fd1c5';
    ctx.font = '700 21px ' + CARD_FONT + '';
    ctx.fillText('SALT + CHARITABLE BUNCHING OPTIMIZER', 64, 70);
    ctx.fillStyle = '#7f95ae';
    ctx.font = '600 19px ' + CARD_FONT + '';
    ctx.textAlign = 'right';
    ctx.fillText('2026 + 2027 \u00b7 OBBBA RULES', W - 64, 70);
    ctx.textAlign = 'left';

    // headline
    var headline, color;
    if (r.taxSaved > 0.5) { headline = 'Bunching saves ' + fmt(Math.round(r.taxSaved)); color = '#3ddc97'; }
    else if (r.taxSaved < -0.5) { headline = 'Spreading saves ' + fmt(Math.round(-r.taxSaved)); color = '#ff8a80'; }
    else { headline = 'Spreading and bunching tie'; color = '#f6c453'; }
    ctx.fillStyle = color;
    var hs = fitText(ctx, headline, W - 128, 86, '800');
    ctx.fillText(headline, 64, 170);

    var subline = r.taxSaved > 0.5
      ? 'estimated federal income tax over two years, versus spreading the same gifts each year'
      : (r.taxSaved < -0.5 ? 'more federal income tax over two years if you bunch instead of spreading' : 'the same two-year federal income tax under every timing plan');
    ctx.fillStyle = '#a5b9d0';
    var ss = fitText(ctx, subline, W - 128, 25, '500');
    ctx.fillText(subline, 64, 214);

    // two panels
    function panel(x, title, sim, accent, tag) {
      ctx.fillStyle = 'rgba(9,20,36,0.82)';
      roundRect(ctx, x, 252, 520, 250, 18); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = accent; ctx.stroke();
      ctx.fillStyle = accent; ctx.font = '700 18px ' + CARD_FONT + '';
      ctx.fillText(title, x + 26, 290);
      ctx.fillStyle = '#7f95ae'; ctx.font = '600 15px ' + CARD_FONT + '';
      ctx.fillText('2-YEAR DEDUCTION', x + 26, 330);
      ctx.fillStyle = '#e8f1fb'; ctx.font = '800 40px ' + CARD_FONT + '';
      ctx.fillText(fmt(sim.totalDeduction), x + 26, 376);
      ctx.fillStyle = '#7f95ae'; ctx.font = '600 15px ' + CARD_FONT + '';
      ctx.fillText('2-YEAR FEDERAL INCOME TAX', x + 26, 418);
      ctx.fillStyle = '#e8f1fb'; ctx.font = '800 40px ' + CARD_FONT + '';
      ctx.fillText(fmt(sim.totalTax), x + 26, 464);
      if (tag) {
        ctx.fillStyle = accent; ctx.font = '700 16px ' + CARD_FONT + '';
        ctx.textAlign = 'right';
        ctx.fillText(tag, x + 520 - 24, 464);
        ctx.textAlign = 'left';
      }
    }
    panel(64, 'SCENARIO A \u00b7 SPREAD EACH YEAR', r.spread.sim, '#6cb6ff', '');
    var tagB = '';
    if (r.bestBunch) {
      var d = Math.round(r.bestBunch.sim.totalTax - r.spread.sim.totalTax);
      tagB = d === 0 ? 'same tax' : (d < 0 ? fmtSigned(d) + ' tax' : '+' + fmt(d) + ' tax');
    }
    panel(616, 'SCENARIO B \u00b7 ' + (r.bestBunch ? r.bestBunch.shortLabel.toUpperCase() : 'BUNCH'), r.bestBunch ? r.bestBunch.sim : r.spread.sim, '#3ddc97', tagB);

    // inputs line
    ctx.fillStyle = '#c4d5e8'; ctx.font = '600 21px ' + CARD_FONT + '';
    var inputsLine = (y1.fs === y2.fs ? fsLabel(y1.fs) : fsLabel(y1.fs) + ' \u2192 ' + fsLabel(y2.fs)) +
      '  \u00b7  AGI ' + fmt(y1.agi) + (y2.agi !== y1.agi ? ' / ' + fmt(y2.agi) : '') +
      '  \u00b7  SALT ' + fmt(y1.salt) + (y2.salt !== y1.salt ? ' / ' + fmt(y2.salt) : '') +
      '  \u00b7  Mortgage ' + fmt(y1.mortgage) + (y2.mortgage !== y1.mortgage ? ' / ' + fmt(y2.mortgage) : '') +
      '  \u00b7  Cash gifts ' + fmt(y1.cash) + (y2.cash !== y1.cash ? ' / ' + fmt(y2.cash) : '') + '/yr' +
      ((y1.stock + y2.stock) > 0 ? '  \u00b7  Stock/DAF ' + fmt((y1.stock + y2.stock) / 2) + '/yr' : '');
    fitText(ctx, inputsLine, W - 128, 21, '600');
    ctx.fillText(inputsLine, 64, 552);

    // divider + footer
    ctx.strokeStyle = 'rgba(120,150,180,0.28)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(64, 584); ctx.lineTo(W - 64, 584); ctx.stroke();
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 21px ' + CARD_FONT + '';
    ctx.fillText('loodatools.com/salt-bunching/', 64, 628);
    ctx.fillStyle = '#7f95ae'; ctx.font = '500 18px ' + CARD_FONT + '';
    ctx.textAlign = 'right';
    ctx.fillText('Estimate only \u00b7 Not tax or legal advice', W - 64, 628);
    ctx.textAlign = 'left';

    return cv;
  }

  function saveCard() {
    if (!lastResult) return;
    var cv = drawCard(lastResult);
    window.SB.lastCard = cv;
    function download(url, revoke) {
      var a = document.createElement('a');
      a.href = url; a.download = 'salt-bunching-result.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      if (window.gtag) { try { window.gtag('event', 'card_download', { source: 'salt_bunching' }); } catch (e) {} }
    }
    if (cv.toBlob) {
      cv.toBlob(function (blob) {
        if (blob) download(URL.createObjectURL(blob), true);
        else download(cv.toDataURL('image/png'), false);
      }, 'image/png');
    } else download(cv.toDataURL('image/png'), false);
  }

  /* ----------------------------------------------------------- events */
  function refresh(opts) {
    var input = readInput();
    var r = E.evalResult(input);
    render(r);
    if (!opts || opts.url !== false) syncUrl(input);
    return r;
  }

  function init() {
    window.SB = { lastCopy: '', lastCard: null, getResult: function () { return lastResult; }, refresh: refresh };

    // URL parameters -> form
    var q = new URLSearchParams((location.hash || '').replace(/^#/, '') || location.search);
    if (q.toString()) {
      try { applyInput(fromQuery(q)); } catch (e) { /* fall back to defaults */ }
    }

    $$('.field input, .field select, #rateMode').forEach(function (el) {
      el.addEventListener('input', function () { refresh(); });
      el.addEventListener('change', function () { refresh(); });
    });

    $('#btnCopyYear1').addEventListener('click', function () {
      ['fs', 'agi', 'magi', 'salt', 'prop', 'mortgage', 'cash', 'stock', 'other'].forEach(function (k) {
        field(2027, k).value = field(2026, k).value;
      });
      refresh();
    });

    $('#btnExample').addEventListener('click', function () {
      applyInput(E.defaultInput());
      refresh();
    });

    $('#btnReset').addEventListener('click', function () {
      applyInput(E.normalizeInput({ years: { 2026: {}, 2027: {} }, rateMode: 'auto' }));
      refresh();
    });

    $('#btnCopySummary').addEventListener('click', function () {
      if (lastResult) copyText(summaryText(lastResult), $('#copyMsg'));
    });
    $('#btnCopyLink').addEventListener('click', function () {
      if (!lastResult) return;
      copyText(currentShareUrl(lastResult.input), $('#copyMsg'));
      if (window.gtag) { try { window.gtag('event', 'share_link', { source: 'salt_bunching' }); } catch (e) {} }
    });
    $('#btnSaveCard').addEventListener('click', saveCard);

    refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
