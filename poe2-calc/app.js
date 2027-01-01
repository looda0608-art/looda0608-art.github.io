/* POE2 커런시·크래프팅 계산기 — 계산 엔진
   시세는 같은 사이트의 rates.json(1시간 자동 갱신)을 읽고, 실패하면 아래 PRESET을 씁니다.
   모든 계산은 브라우저에서만 실행됩니다. */
(function () {
  'use strict';

  var PRESET = /*RATES_PRESET_START*/{"league":"Conquerors of Wraeclast","fetchedAt":"2027-01-01T18:08:34Z","source":"poe2scout (in-game Currency Exchange)","sourceUrl":"https://poe2scout.com/","goldSource":"poe2db.tw/us/Currency_Exchange (2026-12-17) — per item acquired, in-game window is authoritative","items":[{"id":"mirror","name":"Mirror of Kalandra","ko":"칼란드라의 거울","ex":1274890.0,"qty":71,"gold":25000},{"id":"hinekoraslock","name":"Hinekora's Lock","ko":"히네코라의 자물쇠","ex":246290.89,"qty":269,"gold":6000},{"id":"perfectchaosorb","name":"Perfect Chaos Orb","ko":"완벽한 카오스 오브","ex":1291.1937,"qty":18271,"gold":1500},{"id":"fracturingorb","name":"Fracturing Orb","ko":"분열의 오브","ex":1265.7977,"qty":10846,"gold":1000},{"id":"perfectexaltedorb","name":"Perfect Exalted Orb","ko":"완벽한 엑잘티드 오브","ex":958.3923,"qty":28776,"gold":1000},{"id":"divine","name":"Divine Orb","ko":"신성한 오브","ex":367.9226,"qty":2444954,"gold":800},{"id":"cryptickey","name":"Cryptic Key","ko":"난해한 열쇠","ex":175.5535,"qty":10072,"gold":2500},{"id":"annul","name":"Orb of Annulment","ko":"소멸의 오브","ex":156.9374,"qty":171143,"gold":1000},{"id":"perfectjewellersorb","name":"Perfect Jeweller's Orb","ko":"완벽한 주얼러의 오브","ex":102.9269,"qty":41928,"gold":1000},{"id":"perfectorbofaugmentation","name":"Perfect Orb of Augmentation","ko":"완벽한 확장의 오브","ex":60.4776,"qty":141094,"gold":180},{"id":"greaterchaosorb","name":"Greater Chaos Orb","ko":"상위 카오스 오브","ex":56.7279,"qty":129320,"gold":500},{"id":"chance","name":"Orb of Chance","ko":"기회의 오브","ex":31.8436,"qty":175718,"gold":1000},{"id":"perfectregalorb","name":"Perfect Regal Orb","ko":"완벽한 제왕의 오브","ex":20.2162,"qty":29256,"gold":1000},{"id":"chaos","name":"Chaos Orb","ko":"카오스 오브","ex":18.784,"qty":23927508,"gold":160},{"id":"perfectorboftransmutation","name":"Perfect Orb of Transmutation","ko":"완벽한 변환의 오브","ex":12.8204,"qty":50698,"gold":450},{"id":"greaterexaltedorb","name":"Greater Exalted Orb","ko":"상위 엑잘티드 오브","ex":4.9801,"qty":157424,"gold":360},{"id":"transmutationshard","name":"Transmutation Shard","ko":"변환의 파편","ex":4.821,"qty":14,"gold":4},{"id":"gcp","name":"Gemcutter's Prism","ko":"보석세공사의 프리즘","ex":4.4391,"qty":118277,"gold":1000},{"id":"vaal","name":"Vaal Orb","ko":"바알 오브","ex":4.2492,"qty":482150,"gold":160},{"id":"greaterregalorb","name":"Greater Regal Orb","ko":"상위 제왕의 오브","ex":3.8267,"qty":25170,"gold":360},{"id":"bauble","name":"Glassblower's Bauble","ko":"유리세공사의 구슬","ex":3.0337,"qty":31211,"gold":750},{"id":"scrap","name":"Armourer's Scrap","ko":"갑옷장이의 고철","ex":2.5084,"qty":346893,"gold":250},{"id":"chanceshard","name":"Chance Shard","ko":"기회의 파편","ex":2.3189,"qty":534,"gold":100},{"id":"etcher","name":"Arcanist's Etcher","ko":"비전술사의 에칭","ex":2.26,"qty":42331,"gold":500},{"id":"greaterjewellersorb","name":"Greater Jeweller's Orb","ko":"상위 주얼러의 오브","ex":1.8756,"qty":17117,"gold":600},{"id":"whetstone","name":"Blacksmith's Whetstone","ko":"대장장이의 숫돌","ex":1.7578,"qty":141152,"gold":500},{"id":"alch","name":"Orb of Alchemy","ko":"연금술의 오브","ex":1.5576,"qty":368167,"gold":200},{"id":"regalshard","name":"Regal Shard","ko":"제왕의 파편","ex":1.4449,"qty":40,"gold":12},{"id":"artificers","name":"Artificer's Orb","ko":"장인의 오브","ex":1.3519,"qty":35937,"gold":1000},{"id":"regal","name":"Regal Orb","ko":"제왕의 오브","ex":1.0159,"qty":150427,"gold":120},{"id":"exalted","name":"Exalted Orb","ko":"엑잘티드 오브","ex":1.0,"qty":17181947,"gold":120},{"id":"artificersshard","name":"Artificer's Shard","ko":"장인의 파편","ex":0.4377,"qty":153,"gold":100},{"id":"greaterorbofaugmentation","name":"Greater Orb of Augmentation","ko":"상위 확장의 오브","ex":0.3711,"qty":106468,"gold":60},{"id":"greaterorboftransmutation","name":"Greater Orb of Transmutation","ko":"상위 변환의 오브","ex":0.2891,"qty":60126,"gold":150},{"id":"transmute","name":"Orb of Transmutation","ko":"변환의 오브","ex":0.2773,"qty":146203,"gold":50},{"id":"aug","name":"Orb of Augmentation","ko":"확장의 오브","ex":0.2336,"qty":254034,"gold":20},{"id":"lesserjewellersorb","name":"Lesser Jeweller's Orb","ko":"하위 주얼러의 오브","ex":0.2231,"qty":4608,"gold":200},{"id":"wisdom","name":"Scroll of Wisdom","ko":"지혜의 두루마리","ex":0.0142,"qty":403257,"gold":1}]}/*RATES_PRESET_END*/;

  var LANG = 'ko';
  var RATES = [], BY = {}, META = {}, BASE_EX = {};
  var OVER_KEY = 'poe2calc.rates.v1';
  var usingPreset = true;
  var simToken = 0;

  var state = {
    tab: 'hold',
    rows: [],
    craftMode: 'pct'
  };

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function tx(ko, en) { return LANG === 'en' ? en : ko; }
  function num(v, d) {
    var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '').replace(/[^0-9.eE+\-]/g, ''));
    return isFinite(n) ? n : (d || 0);
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function group(n, dec) {
    if (!isFinite(n)) return '—';
    if (Math.abs(n) >= 1e15) return n.toExponential(2);
    try { return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dec }); }
    catch (e) { return String(Math.round(n)); }
  }
  function fmtEx(n) {
    if (!isFinite(n)) return '—';
    var a = Math.abs(n);
    return group(n, a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : 3);
  }
  function fmtDiv(n) {
    if (!isFinite(n)) return '—';
    var a = Math.abs(n);
    return group(n, a >= 100 ? 0 : a >= 10 ? 1 : a >= 0.1 ? 2 : 4);
  }
  function fmtPct(n) {
    if (!isFinite(n)) return '—';
    var a = Math.abs(n);
    return group(n, a >= 10 ? 0 : a >= 1 ? 1 : 2) + '%';
  }
  function cur(id) { return BY[id] || null; }
  function nameOf(id) { var c = BY[id]; if (!c) return id; return (LANG === 'ko' && c.ko) ? c.ko : c.name; }
  function shortName(id) {
    var c = BY[id];
    if (!c) return id;
    var s = (LANG === 'ko' && c.ko) ? c.ko : c.name;
    return s.replace(/\s*오브$/, '').replace(/\s*Orb$/, '');
  }
  function exOf(id) { var c = BY[id]; return c ? c.ex : 0; }
  function divEx() { return exOf('divine') || 1; }
  function goldOf(id) { var c = BY[id]; return c ? (c.gold || 0) : 0; }
  function toEx(amount, id) { return num(amount) * exOf(id); }
  function kst(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleString(LANG === 'ko' ? 'ko-KR' : 'en-US', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
    } catch (e) { return ''; }
  }
  function ageHours(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return Infinity;
    return (Date.now() - t) / 3600000;
  }
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(tx('복사했어요', 'Copied')); },
        function () { fallbackCopy(text); });
    } else { fallbackCopy(text); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;top:-999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(tx('복사했어요', 'Copied')); } catch (e) { toast(tx('복사 실패 — 직접 선택해 주세요', 'Copy failed')); }
    document.body.removeChild(ta);
  }

  /* ---------- rates ---------- */
  function setRates(data, isLive) {
    if (!data || !data.items || data.items.length < 5) return false;
    META = {
      league: data.league || '',
      fetchedAt: data.fetchedAt || '',
      source: data.source || 'poe2scout',
      sourceUrl: data.sourceUrl || 'https://poe2scout.com/',
      goldSource: data.goldSource || ''
    };
    RATES = data.items.map(function (it) {
      return { id: it.id, name: it.name || it.id, ko: it.ko || '', ex: num(it.ex), gold: num(it.gold), qty: num(it.qty) };
    }).filter(function (c) { return c.id && c.ex > 0; });
    RATES.sort(function (a, b) { return b.ex - a.ex; });
    BY = {}; BASE_EX = {};
    RATES.forEach(function (c) { BY[c.id] = c; BASE_EX[c.id] = c.ex; });
    usingPreset = !isLive;
    loadOverrides();
    buildAllOptions();
    renderRateList();
    updateLive();
    renderAll();
    return true;
  }

  function loadOverrides() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(OVER_KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || raw.league !== META.league || !raw.ex) return;
    Object.keys(raw.ex).forEach(function (id) {
      if (BY[id] && isFinite(raw.ex[id]) && raw.ex[id] > 0) BY[id].ex = raw.ex[id];
    });
    RATES.sort(function (a, b) { return b.ex - a.ex; });
  }
  function saveOverrides() {
    var ex = {}, any = false;
    Object.keys(BY).forEach(function (id) {
      if (Math.abs(BY[id].ex - (BASE_EX[id] || 0)) > 1e-9) { ex[id] = BY[id].ex; any = true; }
    });
    try {
      if (any) localStorage.setItem(OVER_KEY, JSON.stringify({ league: META.league, ex: ex }));
      else localStorage.removeItem(OVER_KEY);
    } catch (e) { /* private mode */ }
  }
  function resetRates() {
    Object.keys(BASE_EX).forEach(function (id) { if (BY[id]) BY[id].ex = BASE_EX[id]; });
    RATES.sort(function (a, b) { return b.ex - a.ex; });
    try { localStorage.removeItem(OVER_KEY); } catch (e) { }
    buildAllOptions(); renderRateList(); renderAll();
    toast(tx('기본 시세로 되돌렸어요', 'Rates reset'));
  }

  function updateLive() {
    var pill = $('livePill'), txt = $('liveText');
    if (!pill || !txt) return;
    var when = META.fetchedAt ? kst(META.fetchedAt) : '';
    var age = META.fetchedAt ? ageHours(META.fetchedAt) : Infinity;
    pill.classList.remove('on', 'off');
    if (usingPreset) {
      pill.classList.add('off');
      txt.textContent = tx('내장 프리셋' + (when ? ' · ' + when : ''), 'Built-in preset' + (when ? ' · ' + when : ''));
      pill.title = tx('rates.json을 불러오지 못해 내장 프리셋으로 계산합니다.', 'rates.json could not be loaded; using the built-in preset.');
    } else if (age > 6) {
      pill.classList.add('off');
      txt.textContent = tx('시세 ' + Math.floor(age) + '시간 전', 'Rates ' + Math.floor(age) + 'h old');
      pill.title = when;
    } else {
      pill.classList.add('on');
      txt.textContent = tx('시세 ' + when + ' 갱신', 'Rates ' + when);
      pill.title = (META.league || '') + ' · ' + (META.source || '');
    }
    var src = $('rateSource');
    if (src) {
      src.innerHTML = tx(
        '리그 <b>' + (META.league || '—') + '</b> · 출처 ' + (META.source || 'poe2scout') + ' · 마지막 갱신 <b>' + (when || '—') + ' KST</b>. ' +
        '골드 수수료 기본값: poe2db 화폐 거래소 표(2026-12-17 확인). 아래 칸을 고치면 이 브라우저에만 저장됩니다.',
        'League <b>' + (META.league || '—') + '</b> · source ' + (META.source || 'poe2scout') + ' · last update <b>' + (when || '—') + ' KST</b>. ' +
        'Gold fees default to the poe2db Currency Exchange table (checked 2026-12-17). Edits below are saved only in this browser.'
      );
    }
  }

  function fetchRates() {
    fetch('rates.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { if (setRates(d, true)) updateLive(); else throw new Error('bad payload'); })
      .catch(function () {
        usingPreset = true;
        updateLive();
        var pill = $('livePill');
        if (pill && !PRESET.items.length) {
          $('liveText').textContent = tx('시세 파일 없음', 'No rate file');
        }
      });
  }

  /* ---------- selects ---------- */
  var SELECTS = ['exFrom', 'exTo', 'hopA', 'hopB', 'hopC', 'lstC1', 'lstC2', 'lstMine', 'crCostCur', 'crBuyCur', 'crBudgetCur'];
  var DEFAULTS = {
    exFrom: 'exalted', exTo: 'divine',
    hopA: 'transmute', hopB: 'exalted', hopC: 'divine',
    lstC1: 'exalted', lstC2: 'divine', lstMine: 'exalted',
    crCostCur: 'exalted', crBuyCur: 'divine', crBudgetCur: 'divine'
  };

  function buildAllOptions() {
    SELECTS.forEach(function (id) {
      var sel = $(id);
      if (!sel) return;
      var prev = sel.value || DEFAULTS[id] || 'exalted';
      if (!BY[prev]) prev = DEFAULTS[id] || (RATES[0] && RATES[0].id) || 'exalted';
      fillSel(sel, prev);
    });
    var lines = [['exFrom', 'exTo'], ['hopA', 'hopB', 'hopC'], ['lstC1', 'lstC2', 'lstMine'], ['crCostCur', 'crBuyCur', 'crBudgetCur']];
    // nothing else
  }
  function fillSel(sel, value) {
    var html = '';
    RATES.forEach(function (c) {
      var label = (LANG === 'ko' && c.ko ? c.ko : c.name) + ' · ' + fmtEx(c.ex) + tx(' ex', ' ex');
      html += '<option value="' + c.id + '">' + label + '</option>';
    });
    sel.innerHTML = html;
    if (BY[value]) sel.value = value;
    else if (sel.options.length) sel.value = sel.options[0].value;
  }

  /* ---------- TAB 1: holdings ---------- */
  function ensureRows() {
    if (!state.rows.length) {
      state.rows = [
        { id: 'divine', qty: 2 }, { id: 'exalted', qty: 150 }, { id: 'chaos', qty: 30 },
        { id: 'regal', qty: 10 }, { id: 'alch', qty: 20 }, { id: 'vaal', qty: 5 }
      ];
    }
    state.rows.forEach(function (r) { if (!BY[r.id]) r.id = 'exalted'; });
  }

  function renderHoldRows() {
    ensureRows();
    var host = $('holdRows');
    if (!host) return;
    var html = '';
    state.rows.forEach(function (r, i) {
      var opts = '';
      RATES.forEach(function (c) {
        opts += '<option value="' + c.id + '"' + (c.id === r.id ? ' selected' : '') + '>' +
          (LANG === 'ko' && c.ko ? c.ko : c.name) + ' (' + fmtEx(c.ex) + ' ex)</option>';
      });
      html += '<div class="row" data-i="' + i + '">' +
        '<select class="cur" aria-label="' + tx('화폐', 'currency') + '">' + opts + '</select>' +
        '<input class="qty" type="number" min="0" step="1" inputmode="decimal" value="' + (r.qty || '') + '" aria-label="' + tx('수량', 'amount') + '">' +
        '<button type="button" class="del" aria-label="' + tx('삭제', 'remove') + '">✕</button>' +
        '</div>';
    });
    host.innerHTML = html;
  }

  function holdTotals() {
    var total = 0, arr = [];
    state.rows.forEach(function (r, i) {
      var ex = exOf(r.id) * num(r.qty);
      total += ex;
      arr.push({ i: i, id: r.id, qty: num(r.qty), unit: exOf(r.id), ex: ex });
    });
    arr.sort(function (a, b) { return b.ex - a.ex; });
    return { total: total, rows: arr };
  }

  function renderHoldOut() {
    var host = $('holdOut');
    if (!host) return;
    var t = holdTotals(), total = t.total, dx = divEx();
    var rows = t.rows.filter(function (r) { return r.qty > 0; });
    var html = '';
    html += '<div class="big">' + fmtDiv(total / dx) + '<small>div</small></div>';
    html += '<p class="subline">= <b style="color:var(--text)">' + fmtEx(total) + '</b> ' + tx('엑잘티드 오브', 'Exalted Orbs') +
      ' · ' + tx('1 div = ', '1 div = ') + fmtEx(dx) + ' ex</p>';
    var top = rows[0];
    html += '<div class="kpi">' +
      '<div><div class="k">' + tx('총 엑잘 환산', 'Total in Exalted') + '</div><div class="v">' + fmtEx(total) + '<small>ex</small></div></div>' +
      '<div><div class="k">' + tx('가장 큰 비중', 'Largest holding') + '</div><div class="v" style="font-size:13.5px">' +
      (top ? (nameOf(top.id) + ' <small>' + fmtPct(total > 0 ? top.ex / total * 100 : 0) + '</small>') : '—') + '</div></div>' +
      '<div><div class="k">' + tx('보유 종류', 'Currencies') + '</div><div class="v">' + rows.length + '<small>' + tx('종', 'kinds') + '</small></div></div>' +
      '</div>';
    if (rows.length) {
      html += '<div class="tscroll"><table><thead><tr>' +
        '<th>' + tx('화폐', 'Currency') + '</th><th>' + tx('수량', 'Qty') + '</th><th>' + tx('개당 ex', 'Each (ex)') + '</th>' +
        '<th>' + tx('합계 ex', 'Total ex') + '</th><th>' + tx('합계 div', 'Total div') + '</th><th>' + tx('비중', 'Share') + '</th>' +
        '</tr></thead><tbody>';
      rows.forEach(function (r) {
        html += '<tr><td><span class="ic">◆</span>' + nameOf(r.id) + '</td><td>' + group(r.qty, 2) + '</td><td>' + fmtEx(r.unit) +
          '</td><td>' + fmtEx(r.ex) + '</td><td>' + fmtDiv(r.ex / dx) + '</td><td>' + fmtPct(total > 0 ? r.ex / total * 100 : 0) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    } else {
      html += '<p class="note">' + tx('수량을 넣으면 화폐별 기여도와 총액이 바로 계산됩니다. 오른쪽 위 “예시로 시작”을 눌러 보세요.', 'Enter amounts to see each currency’s share and the total. Try “Try a sample” above.') + '</p>';
    }
    html += '<p class="note">' + tx(
      '거래는 보통 엑잘 단위로 하지만, 10디바인을 넘는 지출은 디바인으로 판단하는 편이 빠릅니다. 반올림 오차를 줄이려고 개당 가격은 엑잘 소수점 셋째 자리까지 씁니다.',
      'Small trades are quoted in Exalted and anything above ~10 Divine is judged in Divine. Unit prices keep three decimals to limit rounding drift.'
    ) + '</p>';
    host.innerHTML = html;
  }

  /* ---------- TAB 2A: exchange order ---------- */
  function marketRateOf() {
    var f = $('exFrom').value, t = $('exTo').value;
    var ef = exOf(f), et = exOf(t);
    return { f: f, t: t, market: ef > 0 ? et / ef : 0, ef: ef, et: et };
  }
  function syncExRate() {
    var m = marketRateOf();
    var el = $('exMyRate');
    if (!el) return;
    el.step = 'any';
    if (m.market > 0) el.value = +(m.market).toFixed(m.market >= 1 ? 4 : 6);
    var g = $('exGoldEach');
    if (g) g.value = goldOf(m.t);
    renderEx();
  }

  function renderEx() {
    var out = $('exOut');
    if (!out) return;
    var m = marketRateOf();
    var qty = num($('exQty').value);
    var my = num($('exMyRate').value);
    var goldEach = $('exGoldEach') ? num($('exGoldEach').value) : goldOf(m.t);
    var gv = num($('goldVal').value);

    $('exUnitLabel').textContent = '(' + shortName(m.f) + ' / ' + shortName(m.t) + ')';
    $('exMarketLine').innerHTML = m.market > 0 ? tx(
      '시장 기준: <b>' + nameOf(m.t) + ' 1개 = ' + nameOf(m.f) + ' ' + fmtEx(m.market) + '개</b> · 반대 방향(1 ' + shortName(m.f) + ' = ' + shortName(m.t) + ' ' + fmtEx(1 / m.market) + '개)은 다른 값입니다.',
      'Market: <b>1 ' + nameOf(m.t) + ' = ' + fmtEx(m.market) + ' ' + nameOf(m.f) + '</b> · the reverse direction (1 ' + shortName(m.f) + ' = ' + fmtEx(1 / m.market) + ' ' + shortName(m.t) + ') is a different number.'
    ) : '';

    var pct = (m.market > 0 && my > 0) ? (my / m.market - 1) * 100 : NaN;
    var costFrom = qty * my, marketFrom = qty * m.market;
    var overEx = (costFrom - marketFrom) * m.ef;
    var goldTotal = qty * goldEach;
    var goldEx = gv > 0 ? goldTotal / 10000 * gv : 0;
    var netEx = costFrom * m.ef + goldEx;
    var unitEx = qty > 0 ? netEx / qty : 0;

    var pill, cls;
    if (!(my > 0)) { pill = tx('내 호가를 입력하세요', 'Enter your rate'); cls = 'neutral'; }
    else if (!isFinite(pct)) { pill = tx('계산 불가', 'n/a'); cls = 'neutral'; }
    else if (pct <= -2) { pill = tx('시장보다 ' + fmtPct(-pct) + ' 유리', fmtPct(-pct) + ' better than market'); cls = 'info'; }
    else if (pct < 2) { pill = tx('시장가 수준', 'At market'); cls = 'ok'; }
    else if (pct < 15) { pill = tx('시장보다 ' + fmtPct(pct) + ' 비쌈', fmtPct(pct) + ' above market'); cls = 'warn'; }
    else { pill = tx('시장보다 ' + fmtPct(pct) + ' — 과지불 위험', fmtPct(pct) + ' above market — overpaying'); cls = 'bad'; }

    var html = '<div class="badgeRow"><span class="pill ' + cls + '">' + (cls === 'bad' ? '⚠ ' : cls === 'warn' ? '⚠ ' : '') + pill + '</span>' +
      '<span class="pill neutral">' + tx('골드 ', 'Gold ') + group(goldTotal, 0) + '</span></div>';

    html += '<div class="kpi">' +
      '<div><div class="k">' + tx('실제로 낼 ' + shortName(m.f), 'You pay (' + shortName(m.f) + ')') + '</div><div class="v">' + fmtEx(costFrom) + '<small> ' + shortName(m.f) + '</small></div></div>' +
      '<div><div class="k">' + tx('시장가 대비 차액', 'Difference vs market') + '</div><div class="v" style="color:' + (overEx > 0 ? 'var(--bad)' : overEx < 0 ? 'var(--ok)' : 'inherit') + '">' + (overEx > 0 ? '+' : '') + fmtEx(overEx) + '<small>ex</small></div></div>' +
      '<div><div class="k">' + tx('골드 포함 실질 1개', 'Real cost per unit') + '</div><div class="v">' + fmtEx(unitEx) + '<small>ex</small></div></div>' +
      '<div><div class="k">' + tx('시장가 1개', 'Market per unit') + '</div><div class="v">' + fmtEx(m.et + (gv > 0 && qty > 0 ? goldEx / qty : 0)) + '<small>ex</small></div></div>' +
      '</div>';

    var verdictCls = cls === 'bad' ? 'bad' : cls === 'warn' ? 'warn' : cls === 'neutral' ? 'warn' : 'good';
    var vtxt;
    if (!(my > 0)) {
      vtxt = tx('받는 것 1개에 낼 수량을 적으면 시장가와 비교해 손해 폭을 계산합니다.', 'Enter how much you would pay per unit to compare against the market.');
    } else if (overEx > 0.01) {
      vtxt = tx('이 주문은 시장가보다 <b>' + fmtEx(overEx) + ' ex(' + fmtDiv(overEx / divEx()) + ' div, ' + fmtPct(pct) + ')</b> 더 냅니다.' +
        (pct >= 15 ? ' 15% 이상 벌어졌습니다 — 경쟁 호가(Alt)를 확인하고 다시 견적을 내세요.' : ''),
        'This order pays <b>' + fmtEx(overEx) + ' ex (' + fmtDiv(overEx / divEx()) + ' div, ' + fmtPct(pct) + ')</b> more than market.' +
        (pct >= 15 ? ' That is 15%+ — check competing offers (Alt) and re-quote.' : ''));
    } else if (overEx < -0.01) {
      vtxt = tx('시장가보다 <b>' + fmtEx(-overEx) + ' ex</b> 적게 냅니다. 다만 이 가격은 즉시 체결되지 않고 대기할 수 있습니다.',
        'You pay <b>' + fmtEx(-overEx) + ' ex</b> less than market — but a below-market order may sit unfilled.');
    } else {
      vtxt = tx('시장가와 사실상 같은 가격입니다. 즉시 체결을 원하면 이대로 등록하면 됩니다.', 'Effectively the market price; it should fill quickly.');
    }
    html += '<div class="verdict ' + verdictCls + '">' + vtxt + '</div>';
    html += '<p class="note">' + tx(
      '거래소 함정: 맨 위 호가가 미끼(체결용이 아닌 호가)인 경우가 있고, 최고 매수가가 갑자기 떨어지면 내 판매 호가도 그 아래로 끌어내려집니다. 등록 전 Alt로 잔량까지 확인하고, 취소해도 골드는 돌아오지 않는다는 점을 기억하세요.',
      'Exchange trap: the top ratio can be a probe that never fills, and if the best bid drops your sell order can be dragged down with it. Hold Alt to check depth, and remember gold is not refunded on cancel.'
    ) + '</p>';
    out.innerHTML = html;
  }

  /* ---------- TAB 2B: multi-hop ---------- */
  function syncHopRates() {
    var a = $('hopA').value, b = $('hopB').value, c = $('hopC').value;
    var r1 = $('hopR1'), r2 = $('hopR2');
    if (r1) { r1.step = 'any'; r1.value = exOf(b) > 0 ? +(exOf(a) / exOf(b)).toFixed(6) : 0; }
    if (r2) { r2.step = 'any'; r2.value = exOf(c) > 0 ? +(exOf(b) / exOf(c)).toFixed(6) : 0; }
    renderHop();
  }

  function renderHop() {
    var out = $('hopOut');
    if (!out) return;
    var a = $('hopA').value, b = $('hopB').value, c = $('hopC').value;
    var amt = num($('hopAmt').value);
    var slip = clamp(num($('hopSlip').value), 0, 50) / 100;
    var r1 = num($('hopR1').value), r2 = num($('hopR2').value);
    var gv = num($('goldVal').value);

    var mid = amt * r1 * (1 - slip);
    var fin = mid * r2 * (1 - slip);
    var gold = mid * goldOf(b) + fin * goldOf(c);
    var goldEx = gv > 0 ? gold / 10000 * gv : 0;
    var direct = amt * (exOf(c) > 0 ? exOf(a) / exOf(c) : 0) * (1 - slip);
    var diffC = direct - fin;
    var diffEx = diffC * exOf(c);
    var lossPct = direct > 0 ? diffC / direct * 100 : 0;

    var html = '<div class="steps">' +
      '<div class="step"><span class="n">1</span><div>' + tx('A → B', 'A → B') + ': <b>' + fmtEx(amt) + ' ' + shortName(a) + ' × ' + fmtEx(r1) + ' × (1−' + fmtPct(slip * 100) + ') = <b>' + fmtEx(mid) + ' ' + shortName(b) + '</b></b>' +
      '<br>' + tx('골드 ', 'gold ') + group(mid * goldOf(b), 0) + '</div></div>' +
      '<div class="step"><span class="n">2</span><div>' + tx('B → C', 'B → C') + ': <b>' + fmtEx(mid) + ' ' + shortName(b) + ' × ' + fmtEx(r2) + ' × (1−' + fmtPct(slip * 100) + ') = <b>' + fmtEx(fin) + ' ' + shortName(c) + '</b></b>' +
      '<br>' + tx('골드 ', 'gold ') + group(fin * goldOf(c), 0) + '</div></div>' +
      '</div>';

    html += '<div class="kpi">' +
      '<div><div class="k">' + tx('최종 실수령', 'You receive') + '</div><div class="v">' + fmtEx(fin) + '<small> ' + shortName(c) + '</small></div></div>' +
      '<div><div class="k">' + tx('A 1개당 C', 'C per 1 A') + '</div><div class="v">' + fmtEx(amt > 0 ? fin / amt : 0) + '<small> ' + shortName(c) + '</small></div></div>' +
      '<div><div class="k">' + tx('디바인 환산', 'In Divine') + '</div><div class="v">' + fmtDiv(fin * exOf(c) / divEx()) + '<small>div</small></div></div>' +
      '<div><div class="k">' + tx('총 골드', 'Total gold') + '</div><div class="v">' + group(gold, 0) + '<small>' + (gv > 0 ? '≈ ' + fmtEx(goldEx) + ' ex' : 'gold') + '</small></div></div>' +
      '</div>';

    var cls = diffC > 0.0001 ? 'warn' : 'good';
    var vtxt = diffC > 0.0001
      ? tx('직거래 페어가 열려 있다면 <b>' + fmtEx(direct) + ' ' + nameOf(c) + '</b>를 받습니다. 경유하면 <b>' + fmtEx(fin) + ' ' + nameOf(c) + '</b>로, <b>' + fmtEx(diffC) + ' ' + nameOf(c) + ' (' + fmtPct(lossPct) + ', ' + fmtEx(diffEx) + ' ex)</b>만큼 손해입니다. 경유는 직거래가 막혀 있을 때만 쓰는 편이 좋습니다.',
        'If a direct pair existed you would get <b>' + fmtEx(direct) + '</b>. Routing through B leaves <b>' + fmtEx(fin) + '</b> — <b>' + fmtEx(diffC) + ' ' + shortName(c) + ' (' + fmtPct(lossPct) + ', ' + fmtEx(diffEx) + ' ex)</b> worse. Use a hop only when the direct pair is closed.')
      : tx('시장가 기준으로는 경유가 직거래보다 유리하거나 같습니다(' + fmtEx(diffC) + ' ' + nameOf(c) + '). 다만 단계마다 골드가 들고 체결 대기가 생깁니다.',
        'At market rates the hop is equal or better by ' + fmtEx(-diffC) + ' ' + nameOf(c) + ', but each step costs gold and can sit unfilled.');
    html += '<div class="verdict ' + cls + '">' + vtxt + '</div>';
    html += '<p class="note">' + tx('직거래 기준값은 두 화폐의 엑잘 시세로 계산한 참고치입니다. 실제 화폐 거래소에 그 페어가 없으면 경유가 유일한 길입니다.', 'The direct figure is a reference computed from both Exalted prices; when the pair is not listed in the exchange, the hop is the only route.') + '</p>';
    out.innerHTML = html;
  }

  /* ---------- TAB 2C: listing compare ---------- */
  function renderLst() {
    var out = $('lstOut');
    if (!out) return;
    var mine = $('lstMine').value, spread = clamp(num($('lstSpread').value), 0, 30) / 100;
    var gv = num($('goldVal').value);

    function costOf(p, c) {
      var base = p * exOf(c);
      var needExchange = c !== mine;
      var exchange = needExchange ? base * spread : 0;
      var gold = needExchange ? p * goldOf(c) : 0;
      var goldEx = needExchange && gv > 0 ? gold / 10000 * gv : 0;
      return { base: base, exchange: exchange, gold: gold, goldEx: goldEx, ex: base + exchange + goldEx };
    }
    var p1 = num($('lstP1').value), c1 = $('lstC1').value;
    var p2 = num($('lstP2').value), c2 = $('lstC2').value;
    var a = costOf(p1, c1), b = costOf(p2, c2);
    var cheaper = a.ex <= b.ex ? 1 : 2;
    var diff = Math.abs(a.ex - b.ex);
    var diffPct = Math.max(a.ex, b.ex) > 0 ? diff / Math.max(a.ex, b.ex) * 100 : 0;

    var html = '<div class="kpi">' +
      '<div><div class="k">' + tx('매물 1 실제 지출', 'Listing 1 real cost') + '</div><div class="v">' + fmtEx(a.ex) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + fmtDiv(a.ex / divEx()) + ' div</div></div>' +
      '<div><div class="k">' + tx('매물 2 실제 지출', 'Listing 2 real cost') + '</div><div class="v">' + fmtEx(b.ex) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + fmtDiv(b.ex / divEx()) + ' div</div></div>' +
      '<div><div class="k">' + tx('차이', 'Difference') + '</div><div class="v">' + fmtEx(diff) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + fmtPct(diffPct) + '</div></div>' +
      '</div>';
    html += '<div class="verdict ' + (diff < 0.01 ? 'warn' : 'good') + '">' + tx(
      diff < 0.01 ? '두 매물의 실지출이 사실상 같습니다.' :
        '<b>매물 ' + cheaper + '</b>가 ' + fmtEx(diff) + ' ex(' + fmtDiv(diff / divEx()) + ' div) 더 쌉니다.' +
        (cheaper === 2 && c2 !== mine ? ' 매물 2는 ' + nameOf(c2) + '로 결제하므로, 내가 가진 ' + nameOf(mine) + '을 ' + nameOf(c2) + '로 바꾸는 환전 비용(' + fmtPct(spread * 100) + ')과 골드까지 넣은 값입니다.' : ''),
      diff < 0.01 ? 'The two listings cost effectively the same.' :
        '<b>Listing ' + cheaper + '</b> is cheaper by ' + fmtEx(diff) + ' ex (' + fmtDiv(diff / divEx()) + ' div).' +
        (cheaper === 2 && c2 !== mine ? ' Listing 2 is paid in ' + nameOf(c2) + ', so its cost includes the ' + fmtPct(spread * 100) + ' exchange spread and gold to convert your ' + nameOf(mine) + '.' : '')
    ) + '</div>';
    html += '<p class="note">' + tx(
      '경매장 매물은 같은 아이템이라도 표시 화폐가 다르면 실제 지출이 달라집니다. 디바인으로 표시된 매물은 디바인을 사서 사야 하므로 환전 스프레드와 골드가 붙습니다.',
      'Two listings for the same item can cost different amounts when quoted in different currencies: paying in Divine means buying Divine first, which adds the spread and gold.'
    ) + '</p>';
    out.innerHTML = html;
  }

  /* ---------- TAB 3: crafting ---------- */
  function craftP() {
    var p;
    if (state.craftMode === 'pct') p = num($('crPct').value) / 100;
    else p = 1 / Math.max(1, num($('crOne').value, 1));
    return clamp(p, 1e-6, 1);
  }
  function qtyFor(p, f) {
    if (p >= 1) return 1;
    if (p <= 0) return Infinity;
    return Math.ceil(Math.log(1 - f) / Math.log(1 - p));
  }

  function renderCraft() {
    var out = $('crOut');
    if (!out) return;
    var p = craftP();
    var costEx = toEx($('crCostVal').value, $('crCostCur').value);
    var buyEx = toEx($('crBuyVal').value, $('crBuyCur').value);
    var rec = clamp(num($('crRecovery').value), 0, 95) / 100;
    var netCost = costEx * (1 - rec);
    var mean = 1 / p;
    var q50 = qtyFor(p, 0.5), q90 = qtyFor(p, 0.9), q99 = qtyFor(p, 0.99);
    var cost50 = q50 * netCost, cost90 = q90 * netCost, cost99 = q99 * netCost, meanCost = mean * netCost;

    var budgetEx = toEx($('crBudgetVal').value, $('crBudgetCur').value);
    var nBudget = netCost > 0 ? Math.floor(budgetEx / netCost) : Infinity;
    var pBudget = isFinite(nBudget) ? 1 - Math.pow(1 - p, Math.max(0, nBudget)) : 0;

    var breakEvenP = buyEx > 0 ? netCost / buyEx : Infinity;

    var html = '<div class="kpi">' +
      '<div><div class="k">' + tx('기대 시도', 'Expected attempts') + '</div><div class="v">' + (p >= 1 ? '1' : group(mean, mean >= 100 ? 0 : 1)) + '<small>' + tx('회', '') + '</small></div></div>' +
      '<div><div class="k">' + tx('기대 비용', 'Expected cost') + '</div><div class="v">' + fmtEx(meanCost) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + fmtDiv(meanCost / divEx()) + ' div</div></div>' +
      '<div><div class="k">' + tx('90% 구간', '90% case') + '</div><div class="v">' + fmtEx(cost90) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + group(q90, 0) + tx('회', ' tries') + ' · ' + fmtDiv(cost90 / divEx()) + ' div</div></div>' +
      '<div><div class="k">' + tx('99% 구간', '99% case') + '</div><div class="v">' + fmtEx(cost99) + '<small>ex</small></div><div class="k" style="margin-top:4px">' + group(q99, 0) + tx('회', ' tries') + ' · ' + fmtDiv(cost99 / divEx()) + ' div</div></div>' +
      '</div>';

    html += '<div class="tscroll"><table><thead><tr><th>' + tx('구간', 'Case') + '</th><th>' + tx('시도', 'Attempts') + '</th><th>' + tx('누적 비용 ex', 'Cost ex') + '</th><th>' + tx('div', 'div') + '</th><th>' + tx('성공 확률', 'Success odds') + '</th></tr></thead><tbody>' +
      '<tr><td>' + tx('평균 (1/p)', 'Average (1/p)') + '</td><td>' + fmtEx(mean) + '</td><td>' + fmtEx(meanCost) + '</td><td>' + fmtDiv(meanCost / divEx()) + '</td><td>' + fmtPct((1 - Math.pow(1 - p, Math.floor(mean))) * 100) + '</td></tr>' +
      '<tr><td>' + tx('50% 구간', '50% case') + '</td><td>' + group(q50, 0) + '</td><td>' + fmtEx(cost50) + '</td><td>' + fmtDiv(cost50 / divEx()) + '</td><td>50%</td></tr>' +
      '<tr><td>' + tx('90% 구간', '90% case') + '</td><td>' + group(q90, 0) + '</td><td>' + fmtEx(cost90) + '</td><td>' + fmtDiv(cost90 / divEx()) + '</td><td>90%</td></tr>' +
      '<tr><td>' + tx('99% 구간', '99% case') + '</td><td>' + group(q99, 0) + '</td><td>' + fmtEx(cost99) + '</td><td>' + fmtDiv(cost99 / divEx()) + '</td><td>99%</td></tr>' +
      '</tbody></table></div>';

    var cls, vtxt;
    if (buyEx <= 0) {
      cls = 'warn';
      vtxt = tx('완제품 직구 가격을 넣으면 제작과 직구 중 어느 쪽이 싼지 판정합니다.', 'Enter the finished item price to get a craft-vs-buy verdict.');
    } else if (cost90 <= buyEx) {
      cls = 'good';
      vtxt = tx('90% 구간(' + fmtEx(cost90) + ' ex)까지 직구 ' + fmtEx(buyEx) + ' ex보다 쌉니다. <b>제작이 유리</b>합니다 — 운이 나빠도 직구보다 손해가 나지 않는 범위입니다.',
        'Even the 90% case (' + fmtEx(cost90) + ' ex) stays under the ' + fmtEx(buyEx) + ' ex buy price, so <b>crafting wins</b> even on an unlucky run.');
    } else if (meanCost <= buyEx) {
      cls = 'warn';
      vtxt = tx('평균(' + fmtEx(meanCost) + ' ex)은 직구보다 싸지만, 90% 구간(' + fmtEx(cost90) + ' ex)은 직구 ' + fmtEx(buyEx) + ' ex보다 비쌉니다. 절반 이상은 이득이지만 <b>운이 나쁘면 직구가 낫습니다</b>.',
        'The average (' + fmtEx(meanCost) + ' ex) beats the buy price but the 90% case (' + fmtEx(cost90) + ' ex) does not — usually worth it, but an unlucky run loses to buying.');
    } else {
      cls = 'bad';
      vtxt = tx('평균(' + fmtEx(meanCost) + ' ex)부터 직구 ' + fmtEx(buyEx) + ' ex보다 비쌉니다. <b>직구를 권장</b>합니다. 제작이 이득이 되려면 1회 적중 확률이 ' + fmtPct(breakEvenP * 100) + ' 이상이어야 합니다.',
        'Even the average (' + fmtEx(meanCost) + ' ex) exceeds the ' + fmtEx(buyEx) + ' ex buy price — <b>buy it</b>. Crafting only pays off above a ' + fmtPct(breakEvenP * 100) + ' hit chance.');
    }
    html += '<div class="verdict ' + cls + '">' + vtxt + '</div>';

    html += '<div class="kpi">' +
      '<div><div class="k">' + tx('1회 순비용(회수 반영)', 'Net cost per try') + '</div><div class="v">' + fmtEx(netCost) + '<small>ex</small></div></div>' +
      '<div><div class="k">' + tx('손익분기 적중률', 'Break-even hit rate') + '</div><div class="v">' + (isFinite(breakEvenP) ? fmtPct(breakEvenP * 100) : '—') + '</div></div>' +
      '<div><div class="k">' + tx('예산 내 시도', 'Tries in budget') + '</div><div class="v">' + (isFinite(nBudget) ? group(nBudget, 0) : '—') + '<small>' + tx('회', '') + '</small></div></div>' +
      '<div><div class="k">' + tx('예산 내 성공 확률', 'Success within budget') + '</div><div class="v">' + fmtPct(pBudget * 100) + '</div></div>' +
      '</div>';
    html += '<p class="note">' + tx(
      '계산식: 시도 횟수는 기하분포의 정확한 분위수 ⌈ln(1−목표확률)/ln(1−p)⌉입니다. 근사가 아니므로 1/10,000 같은 저확률에서도 오차가 없습니다. 시도마다 확률이 달라지는 크래프팅(옵션 차단·징조·에센스 교체)은 1회 확률을 직접 넣어 근사해야 합니다.',
      'Formula: attempts use the exact geometric quantile ⌈ln(1−target)/ln(1−p)⌉, so even 1-in-10,000 odds are exact. Crafts whose odds change between attempts (blocking, omens, essence swaps) need you to enter an effective per-attempt chance.'
    ) + '</p>';
    out.innerHTML = html;
  }

  /* ---------- simulation ---------- */
  function runSim() {
    var p = craftP();
    var costEx = toEx($('crCostVal').value, $('crCostCur').value);
    var rec = clamp(num($('crRecovery').value), 0, 95) / 100;
    var netCost = costEx * (1 - rec);
    var meanExact = 1 / p;
    var trials = clamp(Math.floor(3e7 / meanExact), 500, 100000);
    var cap = Math.min(2000000, Math.ceil(meanExact * 20) + 1000);
    var token = ++simToken;
    var out = $('simOut'), bar = $('simBar');
    var results = new Float64Array(trials);
    var done = 0, sum = 0;
    var seed = 20261217;
    function rnd() {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return ((seed >>> 0) / 4294967296);
    }
    if (bar) bar.style.width = '0%';
    out.innerHTML = '<p class="note">' + tx('시뮬레이션 준비 중…', 'Preparing simulation…') + '</p>';

    function chunk() {
      if (token !== simToken) return;
      var limit = Math.min(trials, done + Math.max(200, Math.floor(trials / 120)));
      for (var i = done; i < limit; i++) {
        var k = 0;
        do { k++; } while (rnd() >= p && k < cap);
        results[i] = k;
        sum += k;
      }
      done = limit;
      if (bar) bar.style.width = (done / trials * 100).toFixed(1) + '%';
      if (done < trials) { setTimeout(chunk, 0); return; }
      finish();
    }

    function finish() {
      var arr = Array.prototype.slice.call(results).sort(function (a, b) { return a - b; });
      function q(f) { return arr[Math.min(arr.length - 1, Math.floor(f * arr.length))]; }
      var m = sum / trials;
      var p50 = q(0.5), p90 = q(0.9), p99 = q(0.99);
      var exact50 = qtyFor(p, 0.5), exact90 = qtyFor(p, 0.9), exact99 = qtyFor(p, 0.99);
      function err(a, b) { return b > 0 ? (a - b) / b * 100 : 0; }
      function row(label, simV, exV) {
        return '<tr><td>' + label + '</td><td>' + group(simV, 0) + '</td><td>' + group(exV, 0) + '</td><td>' + (err(simV, exV) >= 0 ? '+' : '') + fmtPct(err(simV, exV)) + '</td></tr>';
      }
      var html = '<div class="kpi" style="margin-top:12px">' +
        '<div><div class="k">' + tx('표본', 'Samples') + '</div><div class="v">' + group(trials, 0) + '</div></div>' +
        '<div><div class="k">' + tx('평균 시도 (시뮬)', 'Mean attempts (sim)') + '</div><div class="v">' + group(m, 1) + '</div></div>' +
        '<div><div class="k">' + tx('평균 시도 (정확값)', 'Mean (exact)') + '</div><div class="v">' + group(meanExact, 1) + '</div></div>' +
        '<div><div class="k">' + tx('평균 비용(시뮬)', 'Mean cost (sim)') + '</div><div class="v">' + fmtEx(m * netCost) + '<small>ex</small></div></div>' +
        '</div>';
      html += '<div class="tscroll"><table><thead><tr><th>' + tx('구간', 'Case') + '</th><th>' + tx('시뮬', 'Sim') + '</th><th>' + tx('정확값', 'Exact') + '</th><th>' + tx('오차', 'Error') + '</th></tr></thead><tbody>' +
        row(tx('50%', '50%'), p50, exact50) + row(tx('90%', '90%'), p90, exact90) + row(tx('99%', '99%'), p99, exact99) +
        '</tbody></table></div>';
      html += '<p class="note">' + tx(
        '실제로 확률을 하나씩 뽑아 성공까지 걸린 횟수를 센 결과입니다. 정확값과의 차이는 표본 오차이며, 낮은 확률일수록 표본을 줄여 계산 시간을 맞춥니다.',
        'Each trial literally draws the chance until it succeeds. Differences from the exact values are sampling error; rarer odds run fewer samples to keep it fast.'
      ) + '</p>';
      out.innerHTML = html;
    }
    setTimeout(chunk, 0);
  }

  /* ---------- share / copy / sample ---------- */
  function encodeState() {
    var o = {
      v: 1, t: state.tab,
      r: state.rows.map(function (r) { return [r.id, num(r.qty)]; }),
      x: { f: $('exFrom').value, t: $('exTo').value, q: num($('exQty').value), m: num($('exMyRate').value), ge: num($('exGoldEach').value) },
      h: { a: $('hopA').value, b: $('hopB').value, c: $('hopC').value, q: num($('hopAmt').value), r1: num($('hopR1').value), r2: num($('hopR2').value), s: num($('hopSlip').value) },
      l: { p1: num($('lstP1').value), c1: $('lstC1').value, p2: num($('lstP2').value), c2: $('lstC2').value, m: $('lstMine').value, sp: num($('lstSpread').value) },
      c: { md: state.craftMode, p: num($('crPct').value), n: num($('crOne').value), cv: num($('crCostVal').value), cc: $('crCostCur').value, bv: num($('crBuyVal').value), bc: $('crBuyCur').value, rc: num($('crRecovery').value), gv: num($('goldVal').value) }
    };
    var json = JSON.stringify(o);
    var b64 = btoa(unescape(encodeURIComponent(json)));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeState(code) {
    try {
      var b64 = code.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b64))));
    } catch (e) { return null; }
  }
  function applyState(o) {
    if (!o || o.v !== 1) return;
    if (Array.isArray(o.r) && o.r.length) {
      state.rows = o.r.slice(0, 20).map(function (pair) {
        return { id: BY[pair[0]] ? pair[0] : 'exalted', qty: num(pair[1]) };
      });
      renderHoldRows();
    }
    if (o.x) {
      if (BY[o.x.f]) $('exFrom').value = o.x.f;
      if (BY[o.x.t]) $('exTo').value = o.x.t;
      $('exQty').value = o.x.q;
      $('exMyRate').value = o.x.m;
      if (o.x.ge != null && $('exGoldEach')) $('exGoldEach').value = o.x.ge;
    }
    if (o.h) {
      if (BY[o.h.a]) $('hopA').value = o.h.a;
      if (BY[o.h.b]) $('hopB').value = o.h.b;
      if (BY[o.h.c]) $('hopC').value = o.h.c;
      $('hopAmt').value = o.h.q; $('hopR1').value = o.h.r1; $('hopR2').value = o.h.r2; $('hopSlip').value = o.h.s;
    }
    if (o.l) {
      $('lstP1').value = o.l.p1; if (BY[o.l.c1]) $('lstC1').value = o.l.c1;
      $('lstP2').value = o.l.p2; if (BY[o.l.c2]) $('lstC2').value = o.l.c2;
      if (BY[o.l.m]) $('lstMine').value = o.l.m;
      $('lstSpread').value = o.l.sp;
    }
    if (o.c) {
      setCraftMode(o.c.md === 'one' ? 'one' : 'pct');
      $('crPct').value = o.c.p; $('crOne').value = o.c.n;
      $('crCostVal').value = o.c.cv; if (BY[o.c.cc]) $('crCostCur').value = o.c.cc;
      $('crBuyVal').value = o.c.bv; if (BY[o.c.bc]) $('crBuyCur').value = o.c.bc;
      $('crRecovery').value = o.c.rc;
      $('goldVal').value = o.c.gv || 0;
    }
    if (o.t) setTab(o.t);
    renderAll();
  }

  function summaryText() {
    var L = [];
    if (state.tab === 'hold') {
      var t = holdTotals(), dx = divEx();
      L.push(tx('[POE2 보유 화폐]', '[PoE 2 stash]'));
      t.rows.filter(function (r) { return r.qty > 0; }).slice(0, 8).forEach(function (r) {
        L.push('· ' + nameOf(r.id) + ' ' + group(r.qty, 2) + ' = ' + fmtEx(r.ex) + ' ex');
      });
      L.push(tx('총 ', 'Total ') + fmtEx(t.total) + ' ex = ' + fmtDiv(t.total / dx) + ' div');
    } else if (state.tab === 'exch') {
      var m = marketRateOf(), qty = num($('exQty').value), my = num($('exMyRate').value);
      var pct = (m.market > 0 && my > 0) ? (my / m.market - 1) * 100 : NaN;
      L.push(tx('[POE2 거래소 교환]', '[PoE 2 exchange]'));
      L.push(tx('받을 것 ', 'Receive ') + qty + ' ' + shortName(m.t) + tx(' / 낼 것 ', ' / pay ') + fmtEx(qty * my) + ' ' + shortName(m.f));
      L.push(tx('시장 ', 'Market ') + fmtEx(m.market) + ' · ' + tx('내 호가 ', 'mine ') + fmtEx(my) + ' · ' + tx('괴리 ', 'gap ') + fmtPct(pct));
      L.push(tx('골드 ', 'Gold ') + group(qty * num($('exGoldEach').value), 0));
    } else {
      var p = craftP(), costEx = toEx($('crCostVal').value, $('crCostCur').value);
      var net = costEx * (1 - clamp(num($('crRecovery').value), 0, 95) / 100);
      var buyEx = toEx($('crBuyVal').value, $('crBuyCur').value);
      L.push(tx('[POE2 크래프팅]', '[PoE 2 crafting]'));
      L.push(tx('적중률 ', 'Hit chance ') + fmtPct(p * 100) + tx(' · 기대 ', ' · expected ') + group(1 / p, 1) + tx('회', ' tries'));
      L.push(tx('기대 비용 ', 'Expected cost ') + fmtEx(net / p) + ' ex / 90% ' + fmtEx(qtyFor(p, 0.9) * net) + ' ex');
      if (buyEx > 0) L.push(tx('직구 ', 'Buy ') + fmtEx(buyEx) + ' ex');
    }
    L.push('— loodatools.com/poe2-calc/');
    return L.join('\n');
  }

  function fillSample(all) {
    var keep = state.tab;
    if (all || keep === 'hold') {
      state.rows = [
        { id: 'divine', qty: 3 }, { id: 'exalted', qty: 420 }, { id: 'chaos', qty: 60 },
        { id: 'regal', qty: 12 }, { id: 'alch', qty: 30 }, { id: 'vaal', qty: 8 }
      ];
      renderHoldRows(); renderHoldOut();
    }
    if (all || keep === 'exch') {
      $('exFrom').value = 'exalted'; $('exTo').value = 'divine';
      syncExRate();
      $('exQty').value = 5;
      var m = marketRateOf();
      $('exMyRate').value = +(m.market * 1.06).toFixed(4);
      $('goldVal').value = 6;
      $('hopA').value = 'transmute'; $('hopB').value = 'exalted'; $('hopC').value = 'divine';
      $('hopAmt').value = 300; $('hopSlip').value = 1.5;
      syncHopRates();
      $('lstP1').value = 400; $('lstC1').value = 'exalted';
      $('lstP2').value = 1; $('lstC2').value = 'divine';
      $('lstMine').value = 'exalted'; $('lstSpread').value = 2;
      renderEx(); renderLst(); renderHop();
    }
    if (all || keep === 'craft') {
      setCraftMode('pct');
      $('crPct').value = 0.8; $('crOne').value = 125;
      $('crCostVal').value = 1; $('crCostCur').value = 'exalted';
      $('crBuyVal').value = 30; $('crBuyCur').value = 'divine';
      $('crRecovery').value = 15;
      $('crBudgetVal').value = 10; $('crBudgetCur').value = 'divine';
      renderCraft();
    }
    if (all) setTab(keep);
    toast(tx('예시 값을 넣었어요', 'Sample filled'));
  }

  /* ---------- tabs / language ---------- */
  function setTab(name) {
    state.tab = name;
    ['hold', 'exch', 'craft'].forEach(function (k) {
      var panel = $('panel-' + k);
      if (panel) panel.hidden = k !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderAll();
  }

  function setCraftMode(mode) {
    state.craftMode = mode;
    var isPct = mode === 'pct';
    $('cmPct').classList.toggle('on', isPct);
    $('cmOne').classList.toggle('on', !isPct);
    $('pctWrap').hidden = !isPct;
    $('oneWrap').hidden = isPct;
    renderCraft();
  }

  /* <title>·메타·canonical 도 본문 언어와 함께 맞춘다.
     기본 URL(/poe2-calc/)은 한국어, ?lang=en 은 영어의 자기 canonical. */
  var HEAD = {
    ko: {
      title: 'POE2 커런시 계산기 — 엑잘·디바인 환산·거래소 수수료·제작 기대비용 | Path of Exile 2',
      desc: 'POE 2 커런시 계산기. 엑잘티드·신성한·카오스 오브를 포함한 보유 화폐 총액 환산, 화폐 거래소 매매 손익과 호가 괴리율 경고, 다단계 경유(A→B→C) 실수령액, 크래프팅 기대 시도·50/90/99% 비용과 완제품 직구 비교까지 한 화면에서 계산합니다. 1시간마다 시세 자동 갱신, 한국어·English.',
      ogTitle: 'POE2 커런시·크래프팅 계산기 — 환산·거래소 손익·제작 기대비용',
      ogDesc: '1시간마다 자동 갱신되는 거래소 실시간 시세 기준. 보유 화폐 총액, 거래소 호가 괴리율, 다단계 경유 실수령, 크래프팅 50/90/99% 비용과 직구 비교를 한 화면에서.',
      canon: 'https://loodatools.com/poe2-calc/'
    },
    en: {
      title: 'PoE 2 Currency & Crafting Calculator — Divine/Exalted, Exchange Fees & Crafting Cost | Path of Exile 2',
      desc: 'Path of Exile 2 currency calculator: convert a stash of Exalted, Divine and Chaos Orbs, check Currency Exchange spreads and gold fees, compare multi-hop swaps, and weigh crafting expected cost (50/90/99%) against buying the finished item. Rates refresh hourly. English · 한국어.',
      ogTitle: 'PoE 2 Currency & Crafting Calculator — Stash Value, Exchange Fees, Crafting Cost',
      ogDesc: 'Live Currency Exchange rates refreshed hourly: stash value, exchange spread, multi-hop swaps, and crafting cost vs buying — all in one screen.',
      canon: 'https://loodatools.com/poe2-calc/?lang=en'
    }
  };

  function syncLangUrl() {
    try {
      var q = new URLSearchParams(location.search);
      if (LANG === 'en') q.set('lang', 'en'); else q.delete('lang');
      var s = q.toString();
      history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) { }
  }

  function applyLang() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-ko]'), function (el) {
      var v = el.getAttribute('data-' + LANG);
      if (v != null) el.innerHTML = v;
    });
    document.documentElement.lang = LANG;
    $('btnKo').classList.toggle('on', LANG === 'ko');
    $('btnEn').classList.toggle('on', LANG === 'en');
    try {
      var h = HEAD[LANG] || HEAD.ko;
      document.title = h.title;
      var md = document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', h.desc);
      var ogt = document.querySelector('meta[property="og:title"]'); if (ogt) ogt.setAttribute('content', h.ogTitle);
      var ogd = document.querySelector('meta[property="og:description"]'); if (ogd) ogd.setAttribute('content', h.ogDesc);
      var can = document.querySelector('link[rel="canonical"]'); if (can) can.setAttribute('href', h.canon);
      var nx = document.getElementById('looda-next');
      var pn = window.LOODA_PAGE && window.LOODA_PAGE.next;
      if (nx && pn) nx.textContent = LANG === 'en' ? (pn.label_en || pn.label || 'Continue') : (pn.label || '다음 단계');
    } catch (e) { }
    var meta = $('metaLine');
    if (meta) meta.textContent = tx(
      '시세 출처: poe2scout (게임 내 화폐 거래소 체결) · 골드 수수료: poe2db (2026-12-17 확인)',
      'Prices: poe2scout (in-game Currency Exchange fills) · Gold fees: poe2db (checked 2026-12-17)'
    );
    buildAllOptions();
    renderHoldRows();
    renderRateList();
    updateLive();
    renderAll();
  }

  function renderRateList() {
    var host = $('rateList');
    if (!host) return;
    var html = '';
    RATES.slice(0, 40).forEach(function (c) {
      html += '<label><span class="nm" title="' + (c.name || '') + '">' + (LANG === 'ko' && c.ko ? c.ko : c.name) + '</span>' +
        '<input type="number" min="0" step="any" inputmode="decimal" data-id="' + c.id + '" value="' + (+c.ex) + '" aria-label="' + (c.name || c.id) + ' ex"></label>';
    });
    host.innerHTML = html;
  }

  function renderAll() {
    renderHoldOut();
    if ($('exOut')) { renderEx(); renderHop(); renderLst(); }
    if ($('crOut')) renderCraft();
  }

  /* ---------- wiring ---------- */
  function wire() {
    // tabs
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });

    // holdings
    $('holdRows').addEventListener('input', function (e) {
      var row = e.target.closest('.row');
      if (!row || !e.target.classList.contains('qty')) return;
      state.rows[+row.dataset.i].qty = Math.max(0, num(e.target.value));
      renderHoldOut();
    });
    $('holdRows').addEventListener('change', function (e) {
      var row = e.target.closest('.row');
      if (!row || !e.target.classList.contains('cur')) return;
      state.rows[+row.dataset.i].id = e.target.value;
      renderHoldOut();
    });
    $('holdRows').addEventListener('click', function (e) {
      if (!e.target.classList.contains('del')) return;
      var row = e.target.closest('.row');
      state.rows.splice(+row.dataset.i, 1);
      if (!state.rows.length) state.rows.push({ id: 'exalted', qty: 0 });
      renderHoldRows(); renderHoldOut();
    });
    $('btnAddRow').addEventListener('click', function () {
      var used = state.rows.map(function (r) { return r.id; });
      var pick = RATES.filter(function (c) { return used.indexOf(c.id) < 0; })[0] || BY.exalted || RATES[0];
      state.rows.push({ id: pick ? pick.id : 'exalted', qty: 0 });
      renderHoldRows();
      var inputs = $('holdRows').querySelectorAll('.qty');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    $('btnClearHold').addEventListener('click', function () {
      state.rows = [{ id: 'exalted', qty: 0 }];
      renderHoldRows(); renderHoldOut();
    });
    $('btnSampleHold').addEventListener('click', fillSample);

    // rates editor
    $('rateList').addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-id');
      if (!id || !BY[id]) return;
      var v = num(e.target.value);
      if (v > 0) { BY[id].ex = v; RATES.sort(function (a, b) { return b.ex - a.ex; }); saveOverrides(); buildAllOptions(); renderAll(); }
    });
    $('btnResetRates').addEventListener('click', resetRates);

    // exchange
    ['exFrom', 'exTo'].forEach(function (id) { $(id).addEventListener('change', syncExRate); });
    ['exQty', 'exMyRate', 'exGoldEach', 'goldVal'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('input', function () {
        if (id === 'goldVal') { renderEx(); renderHop(); renderLst(); }
        else renderEx();
      });
    });
    $('exSwap').addEventListener('click', function () {
      var f = $('exFrom').value; $('exFrom').value = $('exTo').value; $('exTo').value = f;
      syncExRate();
    });

    // hop
    ['hopA', 'hopB', 'hopC'].forEach(function (id) { $(id).addEventListener('change', syncHopRates); });
    ['hopAmt', 'hopR1', 'hopR2', 'hopSlip'].forEach(function (id) { $(id).addEventListener('input', renderHop); });

    // listings
    ['lstP1', 'lstP2', 'lstSpread'].forEach(function (id) { $(id).addEventListener('input', renderLst); });
    ['lstC1', 'lstC2', 'lstMine'].forEach(function (id) { $(id).addEventListener('change', renderLst); });

    // craft
    $('cmPct').addEventListener('click', function () { setCraftMode('pct'); });
    $('cmOne').addEventListener('click', function () { setCraftMode('one'); });
    ['crPct', 'crOne', 'crCostVal', 'crBuyVal', 'crRecovery', 'crBudgetVal'].forEach(function (id) {
      $(id).addEventListener('input', function () { $('simOut').innerHTML = ''; renderCraft(); });
    });
    ['crCostCur', 'crBuyCur', 'crBudgetCur'].forEach(function (id) {
      $(id).addEventListener('change', function () { $('simOut').innerHTML = ''; renderCraft(); });
    });
    $('btnSim').addEventListener('click', runSim);

    // top actions
    $('btnSample').addEventListener('click', function () { fillSample(true); });
    $('btnCopy').addEventListener('click', function () {
      copyText(summaryText());
      try { if (window.gtag) gtag('event', 'poe2_copy', { tab: state.tab }); } catch (e) { }
    });
    $('btnShare').addEventListener('click', function () {
      var url = location.origin + location.pathname + '?lang=' + LANG + '#s=' + encodeState();
      try { history.replaceState(null, '', location.pathname + '?lang=' + LANG + '#s=' + encodeState()); } catch (e) { }
      copyText(url);
      try { if (window.gtag) gtag('event', 'poe2_share', { tab: state.tab }); } catch (e) { }
    });

    // language — 토글하면 주소도 ?lang= 로 맞춘다(새로고침·공유해도 같은 언어)
    $('btnKo').addEventListener('click', function () { if (LANG !== 'ko') { LANG = 'ko'; applyLang(); syncLangUrl(); } });
    $('btnEn').addEventListener('click', function () { if (LANG !== 'en') { LANG = 'en'; applyLang(); syncLangUrl(); } });
  }

  /* ---------- boot ---------- */
  function init() {
    // language — URL 이 결정한다: /poe2-calc/ 는 항상 한국어, 영어는 ?lang=en 일 때만.
    // (예전에는 navigator.language·localStorage 로 자동 전환돼, 한국어 <title>·canonical 페이지에
    //  영어 H1·본문이 렌더되는 불일치가 있었다 → 기본 URL 콘텐츠를 한국어로 고정)
    var qs = new URLSearchParams(location.search);
    var qlang = (qs.get('lang') || '').toLowerCase();
    LANG = qlang === 'en' ? 'en' : 'ko';

    setRates(PRESET, false);
    wire();
    applyLang();

    // defaults
    $('exFrom').value = 'exalted'; $('exTo').value = 'divine';
    $('hopA').value = 'transmute'; $('hopB').value = 'exalted'; $('hopC').value = 'divine';
    $('lstC1').value = 'exalted'; $('lstC2').value = 'divine'; $('lstMine').value = 'exalted';
    $('crCostCur').value = 'exalted'; $('crBuyCur').value = 'divine'; $('crBudgetCur').value = 'divine';
    syncExRate();
    syncHopRates();
    $('goldVal').value = 0;
    renderLst();
    renderCraft();

    /* 공유 상태는 '#s=' 해시로 온다(색인되지 않음). 예전 '?s=' 링크도 계속 읽는다. */
    var hm = /(^|[#&])s=([^&]+)/.exec(location.hash || '');
    var code = hm ? decodeURIComponent(hm[2]) : qs.get('s');
    if (code) { var o = decodeState(code); if (o) applyState(o); }

    fetchRates();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
