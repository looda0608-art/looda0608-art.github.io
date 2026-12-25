/*! LoodaTools · POE2 아이템 Ctrl+C 판독기 / PoE2 item clipboard reader
 *  No dependencies. Parses the in-game Ctrl+C (and Ctrl+Alt+C) item text of
 *  Path of Exile 2 1.0, English and Korean (Kakao Games) clients.
 */
(function () {
  'use strict';

  /* ───────────────────────── i18n (result labels) ───────────────────────── */
  var L = {
    ko: {
      vendor: '상점행', campaign: '캠페인용', mapping: '매핑 입문', endgame: '엔드게임 코어',
      vVendor: '상점에 파는 게 낫습니다', vCampaign: '캠페인·레벨업 구간용', vMapping: '매핑 입문 구간용', vEndgame: '엔드게임에서 쓸 만합니다',
      score: '유효 점수', scoreOutOf: '점', breakdown: '점수 근거', noScore: '점수에 반영된 옵션이 없습니다',
      weapon: '무기', armour: '방어구', accessory: '장신구',
      pDps: '물리 DPS', eDps: '원소 DPS', cDps: '카오스 DPS', tDps: '총 DPS',
      dpsBasis: '툴팁 수치 그대로: 평균 피해 × 초당 공격 횟수. 패시브·스킬 젬·적 저항은 반영하지 않습니다.',
      expDps: '같은 아이템 레벨 기대 DPS', expDpsRatio: '기대치 대비',
      phys: '물리 피해', ele: '원소 피해', chaos: '카오스 피해', aps: '초당 공격 횟수', crit: '치명타 확률', reload: '재장전 시간', range: '무기 사거리',
      defTotal: '방어 수치 합계', armourV: '방어도', evasion: '회피', es: '에너지 보호막', spirit: '정신력', block: '막기 확률',
      life: '생명력', mana: '마나', resTotal: '원소 저항 합계', resFire: '화염 저항', resCold: '냉기 저항', resLight: '번개 저항', resChaos: '카오스 저항',
      skillLevel: '스킬 레벨', spellPct: '주문 피해',
      casterNote: '주문 무기로 판단했습니다 — 공격 DPS 대신 스킬 레벨·주문 피해·시전 속도로 점수를 냅니다.',
      unidLabel: '미확인', vUnid: '확인 후 판정',
      ms: '이동 속도', attrs: '능력치', acc: '정확도', rarityFind: '아이템 희귀도', stun: '기절 한계치',
      item: '아이템', ilvl: '아이템 레벨', quality: '퀄리티', cls: '종류', rarity: '희귀도', sockets: '홈', req: '요구 사항', price: '등록 가격',
      mods: '옵션 판독', keyMods: '핵심 유효 옵션', otherMods: '그 밖의 옵션', flavour: '설명 문구',
      empty: '위 칸에 아이템을 Ctrl+C로 복사해 붙여넣으세요.',
      parseFail: '아이템 텍스트를 알아보지 못했습니다. 게임에서 아이템에 커서를 올리고 Ctrl+C를 누른 뒤 그대로 붙여넣어 주세요. (Ctrl+Alt+C 고급 복사도 됩니다)',
      noCls: '아이템 종류 줄이 없습니다 — 아이템이 아니라 채팅·메모를 붙여넣은 것 같습니다.',
      warnCorrupt: '타락 아이템입니다. 추가 제작이 불가능한 상태로, 시세·가치 판단이 달라집니다.',
      warnUnid: '미확인 아이템입니다. 옵션이 공개되지 않아 점수를 낼 수 없습니다.',
      warnNoIlvl: '아이템 레벨 줄이 없습니다(거래소 복사본 등). 점수는 옵션만으로 계산했습니다.',
      warnLowRarity: '일반·마법 아이템입니다. 옵션 수가 적어 점수가 낮게 나오는 것이 정상입니다.',
      warnUnique: '고유 아이템입니다. 이 점수는 희귀 아이템 기준(생명력·저항·DPS)이라 고유 전용 옵션의 가치는 반영하지 못합니다. 판정만 보고 팔지 마세요.',
      warnOffence: '스킬 레벨·주문 피해·치명타·추가 피해 같은 공격 옵션은 방어구·장신구 점수에 거의 반영되지 않습니다. 점수가 낮아도 값진 아이템일 수 있습니다.',
      cmpTitle: '1:1 교체 비교', cmpA: '지금 끼고 있는 템', cmpB: '새로 먹은 템 · 거래소 템', cmpDiff: '차이',
      cmpNow: '현재', cmpNew: '새 템', cmpDelta: '증감',
      swap: '교체 추천', keep: '현재 템 유지', similar: '비슷함 — 보류', different: '두 아이템 종류가 달라 비교가 제한됩니다',
      swapMsg: '새 템의 유효 점수가 더 높습니다. 교체를 권합니다.',
      keepMsg: '새 템이 현재 템보다 낮습니다. 지금 것을 쓰세요.',
      similarMsg: '차이가 5점 이내입니다. 저항·생명력 캡을 맞춘 상태라면 굳이 바꿀 필요 없습니다.',
      differentMsg: '무기와 방어구는 같은 기준으로 비교할 수 없습니다. 같은 종류끼리 넣어 주세요.',
      swapDpsMsg: '새 무기의 총 DPS가 5% 이상 높습니다. 교체를 권합니다.',
      keepDpsMsg: '새 무기의 총 DPS가 5% 이상 낮습니다. 지금 것을 쓰세요.',
      similarDpsMsg: '총 DPS 차이가 5% 이내입니다. 공격 속도·치명타·부가 옵션을 보고 고르세요.',
      cmpEmpty: '두 칸에 각각 아이템을 붙여넣으면 표가 나옵니다.',
      cmpResDrop: '원소 저항이 {n}%p 줄어듭니다. 저항 캡(75%)을 못 맞추면 피해가 크게 들어옵니다.',
      cmpLifeDrop: '생명력이 {n} 줄어듭니다. 생명력 100은 매핑에서 한 대 차이입니다.',
      cmpDpsUp: '총 DPS가 {n} ({p}%) 늘어납니다.', cmpDpsDown: '총 DPS가 {n} ({p}%) 줄어듭니다.',
      demo: '예시로 비교 채우기', copyHint: '붙여넣기', pasteDenied: '클립보드 읽기가 막혀 있습니다. 칸을 누르고 Ctrl+V를 눌러 주세요.',
      sampleName: ['활 (무기)', '갑옷', '장화', '반지'],
      cleared: '지웠습니다.',
      notWeapon: '무기가 아니어서 DPS는 계산하지 않습니다.',
      notGear: '장비(무기·방어구·장신구)가 아닌 아이템입니다 — 점수 판정을 하지 않습니다.',
      na: '—'
    },
    en: {
      vendor: 'Vendor', campaign: 'Campaign', mapping: 'Early mapping', endgame: 'Endgame core',
      vVendor: 'Sell it to a vendor', vCampaign: 'Fine for the campaign', vMapping: 'Usable for early mapping', vEndgame: 'Worth using in endgame',
      score: 'Utility score', scoreOutOf: 'pts', breakdown: 'Where the points come from', noScore: 'No scored modifiers found',
      weapon: 'Weapon', armour: 'Armour', accessory: 'Accessory',
      pDps: 'pDPS', eDps: 'eDPS', cDps: 'cDPS', tDps: 'Total DPS',
      dpsBasis: 'Tooltip numbers as shown: average damage × attacks per second. Passives, gems and enemy resistance are not included.',
      expDps: 'Expected DPS at this item level', expDpsRatio: 'vs expected',
      phys: 'Physical Damage', ele: 'Elemental Damage', chaos: 'Chaos Damage', aps: 'Attacks per Second', crit: 'Critical Hit Chance', reload: 'Reload Time', range: 'Weapon Range',
      defTotal: 'Total defences', armourV: 'Armour', evasion: 'Evasion Rating', es: 'Energy Shield', spirit: 'Spirit', block: 'Chance to Block',
      life: 'Life', mana: 'Mana', resTotal: 'Total elemental resistance', resFire: 'Fire res', resCold: 'Cold res', resLight: 'Lightning res', resChaos: 'Chaos res',
      skillLevel: 'Skill levels', spellPct: 'Spell damage',
      casterNote: 'Read as a caster weapon — scored on skill levels, spell damage and cast speed instead of attack DPS.',
      unidLabel: 'Unidentified', vUnid: 'Identify first',
      ms: 'Movement speed', attrs: 'Attributes', acc: 'Accuracy', rarityFind: 'Item rarity', stun: 'Stun threshold',
      item: 'Item', ilvl: 'Item Level', quality: 'Quality', cls: 'Class', rarity: 'Rarity', sockets: 'Sockets', req: 'Requires', price: 'Asking price',
      mods: 'Parsed modifiers', keyMods: 'Key useful mods', otherMods: 'Other mods', flavour: 'Flavour text',
      empty: 'Press Ctrl+C on an item in game, then paste it above.',
      parseFail: 'Could not read that as an item. Hover the item in game, press Ctrl+C and paste the whole text. (Ctrl+Alt+C advanced copy also works.)',
      noCls: 'No "Item Class" line — this does not look like an item (chat or notes?).',
      warnCorrupt: 'Corrupted item: it can no longer be modified, which changes its value.',
      warnUnid: 'Unidentified: modifiers are hidden, so no score can be given.',
      warnNoIlvl: 'No Item Level line (trade-site copy). The score uses modifiers only.',
      warnLowRarity: 'Normal/Magic item — few modifiers, so a low score is expected.',
      warnUnique: 'Unique item: the score uses rare-item criteria (life, resistances, DPS) and cannot value unique-only modifiers. Do not sell on this verdict alone.',
      warnOffence: 'Offensive modifiers (skill levels, spell damage, crit, added damage) barely count towards the armour and jewellery score. A low score does not mean this item is worthless.',
      cmpTitle: '1:1 upgrade comparison', cmpA: 'What you wear now', cmpB: 'New drop · trade copy', cmpDiff: 'Difference',
      cmpNow: 'Current', cmpNew: 'New', cmpDelta: 'Change',
      swap: 'Swap recommended', keep: 'Keep current', similar: 'Too close to call', different: 'Different item classes — comparison is limited',
      swapMsg: 'The new item scores higher. Swapping is recommended.',
      keepMsg: 'The new item scores lower than what you wear. Keep the current one.',
      similarMsg: 'Within 5 points. If your resistances are already capped, there is no reason to swap.',
      differentMsg: 'A weapon and armour cannot be compared on the same scale. Use two items of the same class.',
      swapDpsMsg: 'The new weapon has at least 5% more total DPS. Swapping is recommended.',
      keepDpsMsg: 'The new weapon has at least 5% less total DPS. Keep the current one.',
      similarDpsMsg: 'Total DPS is within 5%. Decide on attack speed, crit and the other modifiers.',
      cmpEmpty: 'Paste an item into each box and the table appears.',
      cmpResDrop: 'Elemental resistance drops {n}%p. Missing the 75% cap hurts far more than the gain.',
      cmpLifeDrop: 'Life drops by {n}. 100 life is often the difference between surviving a hit and not.',
      cmpDpsUp: 'Total DPS rises by {n} ({p}%).', cmpDpsDown: 'Total DPS falls by {n} ({p}%).',
      demo: 'Fill with a demo pair', copyHint: 'Paste', pasteDenied: 'Clipboard access is blocked. Click the box and press Ctrl+V.',
      sampleName: ['Bow (weapon)', 'Body armour', 'Boots', 'Ring'],
      cleared: 'Cleared.',
      notWeapon: 'Not a weapon — no DPS is calculated.',
      notGear: 'Not a piece of gear (weapon, armour or jewellery) — no score is given.',
      na: '—'
    }
  };

  function lang() {
    var l = (window.Looda && window.Looda.lang && window.Looda.lang()) || 'ko';
    return L[l] ? l : 'ko';
  }
  function T(k) {
    var l = L[lang()];
    return l[k] != null ? l[k] : (L.ko[k] != null ? L.ko[k] : k);
  }
  window.PoE2T = T;

  /* ───────────────────────────── helpers ───────────────────────────── */
  function f1(n) {
    if (n == null || !isFinite(n)) return '—';
    return (Math.round(n * 10) / 10).toFixed(1);
  }
  function f0(n) {
    if (n == null || !isFinite(n)) return '—';
    return String(Math.round(n));
  }
  function sgn(n, digits) {
    if (!isFinite(n)) return '—';
    var v = digits ? (Math.round(n * Math.pow(10, digits)) / Math.pow(10, digits)) : Math.round(n);
    return (v > 0 ? '+' : '') + v;
  }
  function rangesIn(s) {
    var out = [], re = /(-?[\d.]+)\s*[-–—~]\s*(-?[\d.]+)/g, m;
    while ((m = re.exec(String(s)))) out.push([parseFloat(m[1]), parseFloat(m[2])]);
    return out;
  }
  function avgRanges(rs) {
    if (!rs.length) return 0;
    var t = 0;
    for (var i = 0; i < rs.length; i++) t += (rs[i][0] + rs[i][1]) / 2;
    return t;
  }
  function minRanges(rs) { var t = 0; for (var i = 0; i < rs.length; i++) t += rs[i][0]; return t; }
  function maxRanges(rs) { var t = 0; for (var i = 0; i < rs.length; i++) t += rs[i][1]; return t; }
  function firstNum(s) {
    var m = String(s).replace(/\s+/g, '').match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function isPct(s) { return /%/.test(String(s)); }

  /* ─────────────────────── mod line classification ─────────────────────── */
  var RES_KEYS = { fire: 'resFire', cold: 'resCold', lightning: 'resLight', chaos: 'resChaos' };

  function classifyMod(t) {
    var low = ' ' + t.toLowerCase() + ' ';
    var v = firstNum(t);
    var pct = isPct(t);
    /* "reduced" / "less" / "감소" lines are penalties: keep the sign so they are not summed as bonuses */
    if (v != null && v > 0 && /\breduced\b|\bless\b|감소|감폭/i.test(t) && !/increased|\bmore\b|증가|증폭/i.test(t)) v = -v;
    var r = { kind: 'other', value: v == null ? 0 : v, pct: pct, tag: '' };

    /* resistances --------------------------------------------------------- */
    if (/(모든 원소 저항|all elemental resistanc)/i.test(t)) {
      r.kind = 'resAll'; r.res = 'all'; return r;
    }
    var m = t.match(/(화염|냉기|번개|카오스)\s*(?:저항|resistance)/i) || t.match(/(fire|cold|lightning|chaos)\s+resistance/i);
    if (m && !/최대치|maximum|penetrat|관통|exposure|노출/i.test(t)) {
      var key = m[1].toLowerCase();
      var map = { '화염': 'fire', '냉기': 'cold', '번개': 'lightning', '카오스': 'chaos', fire: 'fire', cold: 'cold', lightning: 'lightning', chaos: 'chaos' };
      r.kind = 'res'; r.res = map[key] || 'fire'; return r;
    }

    /* defences ------------------------------------------------------------ */
    var inc = /증가|increased|감소|reduced/i.test(t);
    if (/(방어도 및 회피|방어도 및 에너지|회피 및 에너지|방어도, 회피|armour and evasion|evasion and energy|armour, evasion)/i.test(t) && inc) {
      r.kind = 'defPct'; return r;
    }
    if (/(에너지 보호막 최대치|to maximum energy shield)/i.test(t)) { r.kind = 'esMax'; return r; }
    if (/(에너지 보호막|energy shield)/i.test(t) && inc) { r.kind = 'esPct'; return r; }
    if (/(방어도\s*\+|to armour)/i.test(t)) { r.kind = 'armourFlat'; return r; }
    if (/(방어도|armour)/i.test(t) && inc) { r.kind = 'armourPct'; return r; }
    if (/(회피\s*\+|to evasion rating)/i.test(t)) { r.kind = 'evasionFlat'; return r; }
    if (/(회피|evasion)/i.test(t) && inc) { r.kind = 'evasionPct'; return r; }
    if (/(막기 확률|chance to block)/i.test(t)) { r.kind = 'block'; return r; }
    if (/(기절 한계치|stun threshold)/i.test(t)) { r.kind = 'stun'; return r; }

    /* pools --------------------------------------------------------------- */
    if (/(생명력 최대치|최대 생명력|to maximum life)/i.test(t) && /\+/.test(t)) { r.kind = 'life'; return r; }
    if (/(마나 최대치|to maximum mana)/i.test(t) && /\+/.test(t)) { r.kind = 'mana'; return r; }

    /* attributes ---------------------------------------------------------- */
    if (/(모든 능력치|all attributes|힘 및 민첩|힘 및 지능|민첩 및 지능|strength and dexterity|strength and intelligence|dexterity and intelligence)/i.test(t)) {
      r.kind = 'attrAll'; return r;
    }
    if (/(힘|민첩|지능)\s*\+|to (strength|dexterity|intelligence)/i.test(t)) { r.kind = 'attr'; return r; }

    /* offence ------------------------------------------------------------- */
    if (/(물리 피해).*(추가|added).*|adds .*physical damage/i.test(t)) { r.kind = 'physAdded'; return r; }
    if (/(물리 피해|physical damage)/i.test(t) && /(증가|increased)/i.test(t)) { r.kind = 'physPct'; return r; }
    if (/(주문 피해|spell damage)/i.test(t) && /증가|increased/i.test(t)) { r.kind = 'spellPct'; return r; }
    if (/(공격 스킬의 .*피해|damage with attack skills)/i.test(t) && /증가|increased/i.test(t)) { r.kind = 'elePct'; return r; }
    if (/(화염|냉기|번개) 피해.*추가|adds .*(fire|cold|lightning) damage/i.test(t)) { r.kind = 'eleAdded'; return r; }
    if (/카오스 피해.*추가|adds .*chaos damage/i.test(t)) { r.kind = 'chaosAdded'; return r; }
    if (/(공격 속도|attack speed)/i.test(t) && /증가|increased|감소|reduced/i.test(t)) { r.kind = 'attackSpeed'; return r; }
    if (/(시전 속도|cast speed)/i.test(t) && /증가|increased|감소|reduced/i.test(t)) { r.kind = 'castSpeed'; return r; }
    if (/(치명타 피해 보너스|critical damage bonus)/i.test(t)) { r.kind = 'critBonus'; return r; }
    if (/(치명타 (명중 )?확률|critical (hit|strike) chance)/i.test(t)) { r.kind = 'critChance'; return r; }
    if (/(정확도|accuracy rating|accuracy)/i.test(t)) { r.kind = 'acc'; return r; }
    if (/(정신력\s*\+|\+\s*\d+\s*(?:정신력|spirit)|^\+?\d+\s*to spirit)/i.test(t) || (/spirit/i.test(t) && /\+/.test(t))) { r.kind = 'spirit'; return r; }
    if (/(아이템 희귀도|rarity of items)/i.test(t)) { r.kind = 'rarityFind'; return r; }
    if (/^(?:Grants Skill|스킬 부여)/i.test(t)) { r.kind = 'granted'; return r; }
    if (/to Level of all .*Skill/i.test(t) || /(모든 .*스킬|all .*skills).*(레벨|level)/i.test(t) || /(스킬 레벨|levels? to .*skills)/i.test(t)) { r.kind = 'skillLevel'; return r; }
    if (/(이동 속도|movement speed)/i.test(t) && !/penalty|페널티|불이익/i.test(t)) { r.kind = 'ms'; return r; }
    if (/(재생|regenerat|흡수|leech|획득|gain|명중 시|on hit|확률로)/i.test(t)) { r.kind = 'utility'; return r; }
    return r;
  }

  /* ───────────────────────────── parser ───────────────────────────── */
  var RE_CLS = /^(?:Item Class|아이템 종류)\s*:\s*(.+?)\s*$/i;
  var RE_RARITY = /^(?:Rarity|아이템 희귀도|희귀도)\s*:\s*(.+?)\s*$/i;
  var RE_ILVL = /^(?:Item Level|아이템 레벨)\s*:\s*(\d+)/i;
  var RE_QUALITY = /^(?:Quality|퀄리티)(?:\s*\([^)]*\))?\s*:\s*\+?(-?[\d.]+)\s*%/i;
  var RE_NOTE = /^(?:Note|메모)\s*:\s*(.+)$/i;
  var RE_SEP = /^-{6,}\s*$/;

  var PROP = [
    ['phys', /^(?:Physical Damage|물리 피해)\s*:\s*(.+)$/i],
    ['ele', /^(?:Elemental Damage|원소 피해)\s*:\s*(.+)$/i],
    ['fire', /^(?:Fire Damage|화염 피해)\s*:\s*(.+)$/i],
    ['cold', /^(?:Cold Damage|냉기 피해)\s*:\s*(.+)$/i],
    ['lightning', /^(?:Lightning Damage|번개 피해)\s*:\s*(.+)$/i],
    ['chaosDmg', /^(?:Chaos Damage|카오스 피해)\s*:\s*(.+)$/i],
    ['crit', /^(?:Critical (?:Hit|Strike) Chance|치명타 (?:명중 )?확률)\s*:\s*([\d.]+)\s*%/i],
    ['aps', /^(?:Attacks per Second|초당 공격 횟수)\s*:\s*([\d.]+)/i],
    ['reload', /^(?:Reload Time|재장전 시간)\s*:\s*([\d.]+)/i],
    ['range', /^(?:Weapon Range|무기 범위|무기 사거리)\s*:\s*([\d.]+)/i],
    ['armourVal', /^(?:Armour|방어도)\s*:\s*([\d,]+)/i],
    ['evasion', /^(?:Evasion Rating|회피)\s*:\s*([\d,]+)/i],
    ['esVal', /^(?:Energy Shield|에너지 보호막)\s*:\s*([\d,]+)/i],
    ['spirit', /^(?:Spirit|정신력)\s*:\s*([\d,]+)/i],
    ['block', /^(?:Chance to Block|막기 확률)\s*:\s*([\d,]+)\s*%/i],
    ['stack', /^(?:Stack Size|중첩 개수)\s*:\s*([\d,]+)/i]
  ];

  function newItem() {
    return {
      ok: false, lang: 'en', cls: '', rarityRaw: '', rarity: '', name: '', base: '',
      ilvl: 0, quality: 0, price: '',
      phys: { min: 0, max: 0, avg: 0 }, ele: { min: 0, max: 0, avg: 0 },
      fire: { min: 0, max: 0, avg: 0 }, cold: { min: 0, max: 0, avg: 0 }, lightning: { min: 0, max: 0, avg: 0 }, chaosDmg: { min: 0, max: 0, avg: 0 },
      crit: 0, aps: 0, reload: 0, range: 0,
      armourVal: 0, evasion: 0, esVal: 0, spirit: 0, block: 0,
      sockets: '', reqLevel: 0, reqText: '',
      flags: { corrupted: false, unidentified: false, mirrored: false },
      mods: [],
      kind: 'accessory'
    };
  }

  function rarityKey(s) {
    s = String(s || '').toLowerCase();
    if (/고유|unique/.test(s)) return 'unique';
    if (/희귀|rare/.test(s)) return 'rare';
    if (/마법|magic/.test(s)) return 'magic';
    if (/일반|normal/.test(s)) return 'normal';
    return '';
  }

  function parseItem(raw) {
    var src = String(raw || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
    var it = newItem();
    if (!src.trim()) { it.err = 'empty'; return it; }
    it.lang = /[가-힣]/.test(src) ? 'ko' : 'en';

    var lines = src.split('\n');
    var sections = [], cur = [];
    for (var i = 0; i < lines.length; i++) {
      if (RE_SEP.test(lines[i].trim())) { sections.push(cur); cur = []; }
      else cur.push(lines[i]);
    }
    sections.push(cur);

    /* header section ------------------------------------------------------ */
    var head = sections[0] || [];
    var namePhase = false, gotName = false, gotBase = false;
    for (var h = 0; h < head.length; h++) {
      var line = head[h].trim();
      if (!line) continue;
      var m;
      if ((m = line.match(RE_CLS))) { it.cls = m[1]; it.hasCls = true; continue; }
      if ((m = line.match(RE_RARITY))) { it.rarityRaw = m[1]; it.rarity = rarityKey(m[1]); namePhase = true; continue; }
      if (namePhase) {
        if (!gotName) { it.name = line; gotName = true; }
        else if (!gotBase) { it.base = line; gotBase = true; }
      } else if (!it.name) { it.name = line; }
    }

    /* structural lines (properties, requirements, item level, flags) ------ */
    var itemLevelSeen = false;
    for (var s = 1; s < sections.length; s++) {
      var sec = sections[s];
      var inReq = false;
      for (var j = 0; j < sec.length; j++) {
        var l = sec[j].trim();
        if (!l) continue;
        var pm;
        if ((pm = l.match(RE_ILVL))) { it.ilvl = +pm[1]; itemLevelSeen = true; continue; }
        if ((pm = l.match(RE_QUALITY))) { it.quality = +pm[1]; continue; }
        if ((pm = l.match(RE_NOTE))) { it.price = pm[1]; continue; }
        if (/^(?:Requirements|요구\s*사항)\s*:?\s*$/i.test(l)) { inReq = true; it.reqText = ''; continue; }
        if ((pm = l.match(/^(?:Requires|요구\s*사항)\s*:\s*(.+)$/i))) { it.reqText = pm[1]; inReq = false; continue; }
        if (inReq) {
          if ((pm = l.match(/^(?:Level|레벨)\s*:?\s*(\d+)/i))) { it.reqLevel = +pm[1]; it.reqText += ' ' + l; continue; }
          if (/^(?:Str|Strength|Dex|Dexterity|Int|Intelligence|힘|민첩|지능)\s*:?\s*\d+/i.test(l)) { it.reqText += ' ' + l; continue; }
        }
        if ((pm = l.match(/^(?:Sockets|홈)\s*:\s*(.*)$/i))) { it.sockets = pm[1].trim(); continue; }
        if (/^(?:Corrupted|타락)\s*$/i.test(l)) { it.flags.corrupted = true; continue; }
        if (/^(?:Unidentified|미확인)\s*$/i.test(l)) { it.flags.unidentified = true; continue; }
        if (/^(?:Mirrored|미러링)\s*$/i.test(l)) { it.flags.mirrored = true; continue; }
        if (/^(?:Requirements|요구\s*사항)\s*:/i.test(l)) continue;

        var matched = false;
        for (var p = 0; p < PROP.length; p++) {
          var mm = l.match(PROP[p][1]);
          if (!mm) continue;
          matched = true;
          var key = PROP[p][0], val = mm[1];
          if (key === 'phys' || key === 'ele' || key === 'fire' || key === 'cold' || key === 'lightning' || key === 'chaosDmg') {
            var rs = rangesIn(val);
            it[key] = { min: minRanges(rs), max: maxRanges(rs), avg: avgRanges(rs) };
          } else if (key === 'crit') it.crit = parseFloat(val);
          else if (key === 'aps') it.aps = parseFloat(val);
          else if (key === 'reload') it.reload = parseFloat(val);
          else if (key === 'range') it.range = parseFloat(val);
          else if (key === 'armourVal') it.armourVal = parseFloat(val.replace(/,/g, ''));
          else if (key === 'evasion') it.evasion = parseFloat(val.replace(/,/g, ''));
          else if (key === 'esVal') it.esVal = parseFloat(val.replace(/,/g, ''));
          else if (key === 'spirit') it.spirit = parseFloat(val.replace(/,/g, ''));
          else if (key === 'block') it.block = parseFloat(val.replace(/,/g, ''));
          break;
        }
        if (matched) continue;
      }
    }

    /* modifier lines ------------------------------------------------------ */
    var modPhase = false;
    for (var s2 = 1; s2 < sections.length; s2++) {
      var sec2 = sections[s2];
      for (var k = 0; k < sec2.length; k++) {
        var l2 = sec2[k].trim();
        if (!l2) continue;
        if (RE_ILVL.test(l2) || itemLevelSeen === false) { modPhase = RE_ILVL.test(l2) || !itemLevelSeen; }
        if (!modPhase) continue;
        if (isStructuralLine(l2)) continue;
        if (/^\{.*\}$/.test(l2)) continue;                       /* Ctrl+Alt+C annotation */
        if (/^(?:Corrupted|Mirrored|Unidentified|타락|미러링|미확인)$/i.test(l2)) continue;
        if (/^(?:Note|메모)\s*:/i.test(l2)) continue;
        if (/(?:Item|아이템)$/i.test(l2) && l2.split(' ').length <= 2 && !/\d/.test(l2)) continue;
        if (/\d/.test(l2)) {
          var mod = parseMod(l2);
          if (mod) it.mods.push(mod);
        } else {
          var hasTag = /\((?:implicit|rune|crafted|fractured|enchant|desecrated|mutated)\)\s*$/i.test(l2);
          var kw = /(skill|스킬|저항|resist|damage|피해|life|생명력|mana|마나|speed|속도|block|방어|회피|보호막|획득|gain)/i.test(l2);
          var m2 = parseMod(l2);
          if (m2) {
            if (!hasTag && !kw && l2.length > 22) m2.kind = 'flavour';
            it.mods.push(m2);
          }
        }
      }
    }

    /* aggregates ---------------------------------------------------------- */
    it.resTotal = 0;
    it.resFire = 0; it.resCold = 0; it.resLight = 0; it.resChaos = 0;
    it.life = 0; it.mana = 0; it.esMax = 0; it.attr = 0; it.ms = 0;
    it.defPct = 0; it.armourFlat = 0; it.evasionFlat = 0; it.accuracy = 0; it.rarityFind = 0;
    it.attackSpeed = 0; it.castSpeed = 0; it.critChance = 0; it.critBonus = 0; it.physPct = 0;
    it.spiritMod = 0; it.blockMod = 0; it.stun = 0; it.skillLevel = 0;
    it.spellPct = 0; it.elePct = 0; it.caster = false;
    it.physAdded = 0; it.eleAdded = 0; it.chaosAdded = 0;

    for (var q = 0; q < it.mods.length; q++) {
      var md = it.mods[q];
      switch (md.kind) {
        case 'res': if (md.res === 'fire') it.resFire += md.value; else if (md.res === 'cold') it.resCold += md.value; else if (md.res === 'lightning') it.resLight += md.value; else if (md.res === 'chaos') it.resChaos += md.value; break;
        case 'resAll': it.resFire += md.value; it.resCold += md.value; it.resLight += md.value; break;
        case 'life': it.life += md.value; break;
        case 'mana': it.mana += md.value; break;
        case 'esMax': it.esMax += md.value; break;
        case 'attr': it.attr += md.value; break;
        case 'attrAll': it.attr += md.value * 3; break;
        case 'ms': it.ms += md.value; break;
        case 'defPct': it.defPct += md.value; break;
        case 'armourPct': it.defPct += md.value; break;
        case 'evasionPct': it.defPct += md.value; break;
        case 'esPct': it.defPct += md.value; break;
        case 'armourFlat': it.armourFlat += md.value; break;
        case 'evasionFlat': it.evasionFlat += md.value; break;
        case 'acc': it.accuracy += md.value; break;
        case 'rarityFind': it.rarityFind += md.value; break;
        case 'attackSpeed': it.attackSpeed += md.value; break;
        case 'castSpeed': it.castSpeed += md.value; break;
        case 'critChance': it.critChance += md.value; break;
        case 'critBonus': it.critBonus += md.value; break;
        case 'physPct': it.physPct += md.value; break;
        case 'spirit': it.spiritMod += md.value; break;
        case 'block': it.blockMod += md.value; break;
        case 'stun': it.stun += md.value; break;
        case 'skillLevel': it.skillLevel += md.value; break;
        case 'spellPct': it.spellPct += md.value; break;
        case 'elePct': it.elePct += md.value; break;
        case 'physAdded': it.physAdded += md.value; break;
        case 'eleAdded': it.eleAdded += md.value; break;
        case 'chaosAdded': it.chaosAdded += md.value; break;
      }
    }
    it.resTotal = it.resFire + it.resCold + it.resLight;

    /* class/kind ---------------------------------------------------------- */
    var cls = it.cls || '';
    var hasDamage = (it.phys.avg > 0 || it.ele.avg > 0 || it.fire.avg > 0 || it.cold.avg > 0 || it.lightning.avg > 0 || it.chaosDmg.avg > 0) && it.aps > 0;
    var hasDef = it.armourVal > 0 || it.evasion > 0 || it.esVal > 0;
    if (/bow|crossbow|wand|staff|staves|sceptre|sword|axe|mace|spear|quarterstaff|dagger|claw|flail|trap|활|쇠뇌|마법봉|지팡이|셉터|검|도끼|둔기|창|육척봉|단검|발톱|도리깨|함정/i.test(cls)) it.kind = 'weapon';
    else if (/body armour|helmet|glove|boot|shield|buckler|focus|targe|armour|갑옷|투구|장갑|장화|방패|버클러|집중구/i.test(cls)) it.kind = 'armour';
    else if (/currency|gem|waystone|map|runestone|화폐|젬|웨이스톤|지도|룬/i.test(cls) && !hasDamage && !hasDef) it.kind = 'other';
    else if (hasDamage) it.kind = 'weapon';
    else if (hasDef) it.kind = 'armour';
    else it.kind = 'accessory';

    /* DPS ---------------------------------------------------------------- */
    var aps = it.aps || 0;
    var eleAvg = it.ele.avg > 0 ? it.ele.avg : (it.fire.avg + it.cold.avg + it.lightning.avg);
    it.dps = {
      phys: it.phys.avg * aps,
      ele: eleAvg * aps,
      chaos: it.chaosDmg.avg * aps,
      total: (it.phys.avg + eleAvg + it.chaosDmg.avg) * aps,
      aps: aps
    };
    it.defTotal = it.armourVal + it.evasion + it.esVal;

    /* caster weapon: judged on spell options, not attack DPS ---------------- */
    if (it.kind === 'weapon') {
      /* Wands, staves and sceptres are caster classes ("Quarterstaves" must not match "staves").
         Any other weapon counts as a caster only when it has no attack lines at all: a weapon that
         shows damage and attacks per second is judged on DPS, even with "+# to Level of all ... Skills". */
      var casterCls = /wand|sceptre|\bstaves\b|\bstaffs?\b|마법봉|지팡이|셉터|셉트/i.test(cls);
      it.caster = casterCls || (!hasDamage && (it.spellPct > 0 || it.castSpeed > 0 || it.skillLevel > 0));
    }

    it.ok = !!it.hasCls;
    if (!it.ok) it.err = 'noCls';
    scoreItem(it);
    return it;
  }

  function isStructuralLine(l) {
    if (RE_ILVL.test(l) || RE_QUALITY.test(l) || RE_NOTE.test(l)) return true;
    if (/^(?:Requirements|요구\s*사항)\s*:?\s*(.*)$/i.test(l)) return true;
    if (/^(?:Sockets|홈)\s*:/i.test(l)) return true;
    if (/^(?:Level|레벨|Str|Strength|Dex|Dexterity|Int|Intelligence|힘|민첩|지능)\s*:?\s*\d/i.test(l)) return true;
    if (/^\d+\s*:\s*\d+/.test(l)) return true;               /* advanced "Level: 33" leftovers */
    for (var p = 0; p < PROP.length; p++) if (PROP[p][1].test(l)) return true;
    return false;
  }

  function parseMod(line) {
    var t = String(line).trim();
    var tags = [], tm;
    var tagRe = /\s*\((implicit|rune|crafted|fractured|enchant|desecrated|mutated|augmented|unmet)\)\s*$/i;
    while ((tm = t.match(tagRe))) { tags.push(tm[1].toLowerCase()); t = t.slice(0, tm.index).trim(); }
    /* advanced copy stat ranges: 113(100-119) / 38(37-42)% */
    t = t.replace(/(\d+(?:\.\d+)?)\((-?[\d.]+)\s*[-–—~]\s*(-?[\d.]+)\)/g, '$1');
    t = t.replace(/\((-?[\d.]+)\s*[-–—~]\s*(-?[\d.]+)\)/g, '');
    t = t.replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var c = classifyMod(t);
    c.text = t;
    c.tag = tags.join(',');
    return c;
  }

  /* ───────────────────────────── scoring ───────────────────────────── */
  var EXP_BANDS = [[20, 25], [40, 55], [55, 90], [65, 130], [75, 170], [81, 210], [999, 250]];
  function expectedDps(ilvl) {
    for (var i = 0; i < EXP_BANDS.length; i++) if (ilvl <= EXP_BANDS[i][0]) return EXP_BANDS[i][1];
    return 250;
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function scoreItem(it) {
    var parts = [];
    var total = 0;
    /* level used for the low-level caps; a paste without an Item Level line is not capped */
    var lv = it.ilvl > 0 ? it.ilvl : 999;
    function add(key, label, pts, raw) {
      if (!(Math.abs(pts) > 0.05)) return;   /* negative = penalty (chaos resistance below 0) */
      total += pts;
      parts.push({ key: key, label: label, pts: pts, raw: raw });
    }
    if (it.kind === 'other') {
      it.score = null; it.verdict = 'na'; it.scoreParts = []; it.expectedDps = 0; it.dpsRatio = 0;
      return;
    }
    if (it.flags.unidentified) {
      it.score = null; it.verdict = 'unid'; it.scoreParts = []; it.expectedDps = 0; it.dpsRatio = 0;
      return;
    }
    if (it.kind === 'weapon' && it.caster) {
      var cs = 0;
      var cp = [];
      function cadd(key, label, pts, raw) { if (!(pts > 0.05)) return; cs += pts; cp.push({ key: key, label: label, pts: pts, raw: raw }); }
      cadd('skillLevel', T('skillLevel'), clamp(it.skillLevel, 0, 8) / 8 * 35, it.skillLevel);
      cadd('spellPct', T('spellPct'), clamp(it.spellPct, 0, 120) / 120 * 25, it.spellPct);
      cadd('castSpeed', T('aps'), clamp(it.castSpeed, 0, 30) / 30 * 10, it.castSpeed);
      cadd('mana', T('mana'), clamp(it.mana, 0, 150) / 150 * 8, it.mana);
      cadd('critBonus', T('crit'), clamp(it.critBonus, 0, 40) / 40 * 7, it.critBonus);
      cadd('spiritC', T('spirit'), clamp(it.spirit + it.spiritMod, 0, 120) / 120 * 25, it.spirit + it.spiritMod);
      cadd('resC', T('resTotal'), clamp(it.resTotal, 0, 125) / 125 * 12, it.resTotal);
      cp.sort(function (a, b) { return b.pts - a.pts; });
      it.scoreParts = cp;
      it.score = clamp(cs, 0, 100);
      if (lv < 60) it.score = Math.min(it.score, 64);
      else if (lv < 75) it.score = Math.min(it.score, 84);
      it.verdict = it.score >= 65 ? 'endgame' : it.score >= 45 ? 'mapping' : it.score >= 25 ? 'campaign' : 'vendor';
      if (lv < 60) it.verdict = it.verdict === 'endgame' ? 'mapping' : it.verdict;
      it.expectedDps = 0; it.dpsRatio = 0;
      return;
    }
    if (it.kind === 'weapon') {
      var exp = expectedDps(it.ilvl || 70);
      var ratio = exp > 0 ? it.dps.total / exp : 0;
      var sc = clamp(ratio / 1.3 * 100, 0, 100);
      it.expectedDps = exp;
      it.dpsRatio = ratio;
      it.score = sc;
      if (lv < 60) it.score = Math.min(sc, 64);
      else if (lv < 75) it.score = Math.min(sc, 84);
      it.scoreParts = [{ key: 'dps', label: T('tDps'), pts: it.score, raw: it.dps.total }];
      it.verdict = sc >= 70 ? 'endgame' : sc >= 50 ? 'mapping' : sc >= 30 ? 'campaign' : 'vendor';
      if (lv < 60) it.verdict = (it.verdict === 'endgame' || it.verdict === 'mapping') ? 'campaign' : it.verdict;
      else if (lv < 75) it.verdict = it.verdict === 'endgame' ? 'mapping' : it.verdict;
      return;
    }
    add('life', T('life'), clamp(it.life, 0, 120) / 120 * 30, it.life);
    add('resTotal', T('resTotal'), clamp(it.resTotal, 0, 125) / 125 * 30, it.resTotal);
    if (it.resChaos >= 0) add('resChaos', T('resChaos'), clamp(it.resChaos, 0, 33) / 33 * 12, it.resChaos);
    else add('resChaosNeg', T('resChaos'), it.resChaos * 0.6, it.resChaos);
    add('ms', T('ms'), clamp(it.ms, 0, 30) / 30 * 12, it.ms);
    add('attr', T('attrs'), clamp(it.attr, 0, 60) / 60 * 6, it.attr);
    add('spirit', T('spirit'), clamp(it.spirit + it.spiritMod, 0, 60) / 60 * 6, it.spirit + it.spiritMod);
    add('defTotal', T('defTotal'), clamp(it.defTotal, 0, 1500) / 1500 * 6, it.defTotal);
    add('defPct', T('defTotal'), clamp(it.defPct, 0, 120) / 120 * 4, it.defPct);
    add('mana', T('mana'), clamp(it.mana, 0, 120) / 120 * 3, it.mana);
    add('acc', T('acc'), clamp(it.accuracy, 0, 600) / 600 * 3, it.accuracy);
    add('rarityFind', T('rarityFind'), clamp(it.rarityFind, 0, 40) / 40 * 2, it.rarityFind);
    add('block', T('block'), clamp(it.block + it.blockMod, 0, 40) / 40 * 2, it.block + it.blockMod);
    add('stun', T('stun'), clamp(it.stun, 0, 300) / 300 * 1, it.stun);

    /* weapons-only style mods give a little credit on non-weapons too */
    add('physPct', T('phys'), clamp(it.physPct, 0, 120) / 120 * 2, it.physPct);
    add('attackSpeed', T('aps'), clamp(it.attackSpeed, 0, 25) / 25 * 2, it.attackSpeed);
    add('castSpeed2', T('aps'), clamp(it.castSpeed, 0, 20) / 20 * 1, it.castSpeed);
    add('critBonus2', T('crit'), clamp(it.critBonus, 0, 30) / 30 * 1.5, it.critBonus);

    parts.sort(function (a, b) { return Math.abs(b.pts) - Math.abs(a.pts); });
    it.scoreParts = parts;
    it.score = clamp(total, 0, 100);
    if (lv < 50) it.score = Math.min(it.score, 64);
    else if (lv < 68) it.score = Math.min(it.score, 84);
    it.verdict = it.score >= 65 ? 'endgame' : it.score >= 45 ? 'mapping' : it.score >= 25 ? 'campaign' : 'vendor';
    if (lv < 50) it.verdict = (it.verdict === 'endgame' || it.verdict === 'mapping') ? 'campaign' : it.verdict;
    else if (lv < 68) it.verdict = it.verdict === 'endgame' ? 'mapping' : it.verdict;
  }

  /* ───────────────────────────── samples ───────────────────────────── */
  var S = {};
  S.en = [
    'Item Class: Bows\nRarity: Rare\nRimefang\nMilitant Bow\n--------\nQuality: +20% (augmented)\nPhysical Damage: 119-184 (augmented)\nElemental Damage: 24-41 (augmented)\nCritical Hit Chance: 5.00%\nAttacks per Second: 1.38 (augmented)\n--------\nRequires: Level 62, 109 Dex\n--------\nSockets: S S\n--------\nItem Level: 79\n--------\nAdds 7 to 13 Physical Damage\n92% increased Physical Damage\nAdds 24 to 41 Cold Damage\n15% increased Attack Speed\n+21% to Critical Damage Bonus\n+174 to Accuracy Rating',
    'Item Class: Body Armours\nRarity: Rare\nDoom Mantle\nStrider Vest\n--------\nQuality: +12% (augmented)\nEvasion Rating: 612 (augmented)\n--------\nRequires: Level 65, 118 Dex\n--------\nItem Level: 76\n--------\n+92 to maximum Life\n+38% to Fire Resistance\n+33% to Lightning Resistance\n+21% to Chaos Resistance\n25% increased Evasion Rating\n+18 to Dexterity',
    'Item Class: Boots\nRarity: Rare\nGale Stride\nSerpentscale Boots\n--------\nQuality: +10% (augmented)\nEvasion Rating: 341 (augmented)\n--------\nRequires: Level 65, 96 Dex\n--------\nItem Level: 78\n--------\n30% increased Movement Speed\n+84 to maximum Life\n+41% to Cold Resistance\n+36% to Lightning Resistance\n+17% to Chaos Resistance\n19% increased Stun Threshold',
    'Item Class: Rings\nRarity: Rare\nViper Loop\nSapphire Ring\n--------\nRequires: Level 32\n--------\nItem Level: 80\n--------\n+30% to Cold Resistance (implicit)\n--------\n+88 to maximum Life\n+46% to Fire Resistance\n+43% to Lightning Resistance\n+31% to Chaos Resistance\n+26 to Strength\n12% increased Rarity of Items found'
  ];
  S.ko = [
    '아이템 종류: 활\n아이템 희귀도: 희귀\nRimefang\nMilitant Bow\n--------\n퀄리티: +20% (augmented)\n물리 피해: 119-184 (augmented)\n원소 피해: 24-41 (augmented)\n치명타 명중 확률: 5.00%\n초당 공격 횟수: 1.38 (augmented)\n--------\n요구 사항: 레벨 62, 109 민첩\n--------\n홈: S S\n--------\n아이템 레벨: 79\n--------\n물리 피해 7~13 추가\n물리 피해 92% 증가\n냉기 피해 24~41 추가\n공격 속도 15% 증가\n치명타 피해 보너스 +21%\n정확도 +174',
    '아이템 종류: 갑옷\n아이템 희귀도: 희귀\nDoom Mantle\nStrider Vest\n--------\n퀄리티: +12% (augmented)\n회피: 612 (augmented)\n--------\n요구 사항: 레벨 65, 118 민첩\n--------\n아이템 레벨: 76\n--------\n생명력 최대치 +92\n화염 저항 +38%\n번개 저항 +33%\n카오스 저항 +21%\n회피 25% 증가\n민첩 +18',
    '아이템 종류: 장화\n아이템 희귀도: 희귀\nGale Stride\nSerpentscale Boots\n--------\n퀄리티: +10% (augmented)\n회피: 341 (augmented)\n--------\n요구 사항: 레벨 65, 96 민첩\n--------\n아이템 레벨: 78\n--------\n이동 속도 30% 증가\n생명력 최대치 +84\n냉기 저항 +41%\n번개 저항 +36%\n카오스 저항 +17%\n기절 한계치 19% 증가',
    '아이템 종류: 반지\n아이템 희귀도: 희귀\nViper Loop\nSapphire Ring\n--------\n요구 사항: 레벨 32\n--------\n아이템 레벨: 80\n--------\n냉기 저항 +30% (implicit)\n--------\n생명력 최대치 +88\n화염 저항 +46%\n번개 저항 +43%\n카오스 저항 +31%\n힘 +26\n발견하는 아이템 희귀도 12% 증가'
  ];

  var DEMO = {
    en: {
      a: 'Item Class: Body Armours\nRarity: Rare\nIron Shelter\nKnight Armour\n--------\nQuality: +20% (augmented)\nArmour: 903 (augmented)\n--------\nRequires: Level 65, 82 Str, 82 Dex\n--------\nItem Level: 74\n--------\n+108 to maximum Life\n+41% to Fire Resistance\n+35% to Cold Resistance\n+12% to Lightning Resistance\n38% increased Armour and Evasion\n--------\nCorrupted',
      b: 'Item Class: Body Armours\nRarity: Rare\nBramble Ward\nKnight Armour\n--------\nQuality: +8% (augmented)\nArmour: 842 (augmented)\n--------\nRequires: Level 65, 82 Str, 82 Dex\n--------\nItem Level: 78\n--------\n+82 to maximum Life\n+44% to Fire Resistance\n+42% to Cold Resistance\n+35% to Lightning Resistance\n+18% to Chaos Resistance\n31% increased Armour and Evasion'
    },
    ko: {
      a: '아이템 종류: 갑옷\n아이템 희귀도: 희귀\nIron Shelter\nKnight Armour\n--------\n퀄리티: +20% (augmented)\n방어도: 903 (augmented)\n--------\n요구 사항: 레벨 65, 82 힘, 82 민첩\n--------\n아이템 레벨: 74\n--------\n생명력 최대치 +108\n화염 저항 +41%\n냉기 저항 +35%\n번개 저항 +12%\n방어도 및 회피 38% 증가\n--------\n타락',
      b: '아이템 종류: 갑옷\n아이템 희귀도: 희귀\nBramble Ward\nKnight Armour\n--------\n퀄리티: +8% (augmented)\n방어도: 842 (augmented)\n--------\n요구 사항: 레벨 65, 82 힘, 82 민첩\n--------\n아이템 레벨: 78\n--------\n생명력 최대치 +82\n화염 저항 +44%\n냉기 저항 +42%\n번개 저항 +35%\n카오스 저항 +18%\n방어도 및 회피 31% 증가'
    }
  };

  /* ───────────────────────────── rendering ───────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(id) { return document.getElementById(id); }
  function pct(n) { return (Math.round(n * 10) / 10) + '%'; }

  var VERDICT_CLASS = { vendor: 'v-vendor', campaign: 'v-campaign', mapping: 'v-mapping', endgame: 'v-endgame', unid: 'v-vendor', na: 'v-vendor' };

  function statRow(label, value, cls) {
    return '<div class="stat' + (cls ? ' ' + cls : '') + '"><span class="stat-k">' + esc(label) + '</span><span class="stat-v">' + value + '</span></div>';
  }

  function renderSingle(it, state) {
    var box = el('result');
    if (!it || !it.ok) {
      var emsg = (!it || it.err === 'empty') ? T('empty') : it.err === 'noCls' ? T('noCls') : T('parseFail');
      box.innerHTML = '<div class="empty-state">' + esc(emsg) + '</div>';
      box.hidden = false;
      return;
    }
    var rarityName = it.rarity || '';
    var html = '';

    /* headline */
    html += '<div class="res-head ' + esc(rarityName) + '">';
    html += '<div class="res-id"><span class="badge-kind">' + esc(itBasKind(it)) + '</span>';
    html += '<h3>' + esc(it.name || it.base || '?') + '</h3>';
    if (it.base && it.base !== it.name) html += '<p class="base">' + esc(it.base) + '</p>';
    html += '<p class="meta">' + esc(it.cls) + (it.rarityRaw ? ' · ' + esc(it.rarityRaw) : '') + (it.ilvl ? ' · ' + T('ilvl') + ' ' + it.ilvl : '') + (it.quality ? ' · ' + T('quality') + ' +' + it.quality + '%' : '') + '</p>';
    html += '</div>';
    html += '<div class="verdict ' + VERDICT_CLASS[it.verdict] + '"><b>' + esc(it.verdict === 'unid' ? T('unidLabel') : it.verdict === 'na' ? T('na') : T(it.verdict)) + '</b><small>' + esc(it.verdict === 'unid' ? T('vUnid') : it.verdict === 'na' ? '' : T('v' + it.verdict.charAt(0).toUpperCase() + it.verdict.slice(1))) + '</small></div>';
    html += '</div>';

    /* score */
    if (it.score == null) {
      html += '<p class="note">' + esc(it.kind === 'other' ? T('notGear') : T('warnUnid')) + '</p>';
    } else {
      html += '<div class="score-wrap"><div class="score-num"><span>' + f1(it.score) + '</span><small>/ 100 · ' + esc(T('score')) + '</small></div><div class="score-track"><i style="width:' + Math.max(2, Math.min(100, it.score)) + '%"></i></div></div>';
    }

    /* main stats */
    html += '<div class="stat-grid">';
    if (it.kind === 'weapon') {
      html += statRow(T('pDps'), f1(it.dps.phys), 'big');
      html += statRow(T('eDps'), f1(it.dps.ele), 'big');
      if (it.dps.chaos > 0) html += statRow(T('cDps'), f1(it.dps.chaos), 'big');
      html += statRow(T('tDps'), '<b>' + f1(it.dps.total) + '</b>', 'accent big');
      html += statRow(T('aps'), it.aps ? it.aps.toFixed(2) : '—');
      html += statRow(T('crit'), it.crit ? it.crit.toFixed(2) + '%' : '—');
      if (it.reload) html += statRow(T('reload'), f1(it.reload));
      if (it.phys.avg) html += statRow(T('phys'), f0(it.phys.min) + '–' + f0(it.phys.max));
      if (it.ele.avg > 0) html += statRow(T('ele'), f0(it.ele.min) + '–' + f0(it.ele.max));
      if (it.caster) {
        if (it.skillLevel) html += statRow(T('skillLevel'), '+' + f0(it.skillLevel), 'accent');
        if (it.spellPct) html += statRow(T('spellPct'), sgn(it.spellPct, 0) + '%', 'accent');
        if (it.castSpeed) html += statRow(T('aps'), sgn(it.castSpeed, 0) + '%');
      } else if (it.ilvl) html += statRow(T('expDpsRatio'), f0(it.dps.total) + ' / ' + f0(it.expectedDps) + ' (' + Math.round(it.dpsRatio * 100) + '%)');
    } else {
      html += statRow(T('life'), it.life ? '<b>+' + f0(it.life) + '</b>' : '—', 'accent');
      html += statRow(T('resTotal'), '<b>' + f0(it.resTotal) + '%</b>', 'accent');
      html += statRow(T('resChaos'), (it.resChaos ? sgn(it.resChaos, 0) + '%' : '—'));
      var defParts = (it.armourVal ? 1 : 0) + (it.evasion ? 1 : 0) + (it.esVal ? 1 : 0);
      if (defParts > 1) html += statRow(T('defTotal'), f0(it.defTotal));
      if (it.armourVal) html += statRow(T('armourV'), f0(it.armourVal));
      if (it.evasion) html += statRow(T('evasion'), f0(it.evasion));
      if (it.esVal) html += statRow(T('es'), f0(it.esVal));
      if (it.spirit) html += statRow(T('spirit'), f0(it.spirit));
      if (it.ms) html += statRow(T('ms'), sgn(it.ms, 0) + '%');
      if (it.mana) html += statRow(T('mana'), '+' + f0(it.mana));
      if (it.attr) html += statRow(T('attrs'), sgn(it.attr, 0));
      if (it.accuracy) html += statRow(T('acc'), '+' + f0(it.accuracy));
      if (it.block) html += statRow(T('block'), f0(it.block) + '%');
    }
    html += '</div>';
    if (it.caster) html += '<p class="note">' + esc(T('casterNote')) + '</p>';
    else if (it.kind === 'weapon') html += '<p class="note">' + esc(T('dpsBasis')) + '</p>';

    /* resistance split */
    if (it.kind !== 'weapon') {
      html += '<div class="res-bars">';
      [['resFire', it.resFire], ['resCold', it.resCold], ['resLight', it.resLight], ['resChaos', it.resChaos]].forEach(function (p) {
        var v = p[1] || 0;
        html += '<div class="rb"><span class="rb-k">' + esc(T(p[0])) + '</span><span class="rb-v ' + (v > 0 ? 'pos' : v < 0 ? 'neg' : '') + '">' + (v ? sgn(v, 0) + '%' : '—') + '</span>' + (v ? '<i style="width:' + Math.min(100, Math.abs(v) / 45 * 100) + '%"></i>' : '<i class="rb0"></i>') + '</div>';
      });
      html += '</div>';
    }

    /* score breakdown */
    if (it.scoreParts && it.scoreParts.length) {
      html += '<div class="brk"><h4>' + esc(T('breakdown')) + '</h4><ul>';
      it.scoreParts.slice(0, 7).forEach(function (p) {
        html += '<li><span class="brk-k">' + esc(p.label) + '</span><span class="brk-track"><i style="width:' + Math.max(0, Math.min(100, Math.abs(p.pts) / 30 * 100)) + '%"></i></span><span class="brk-v">' + f1(p.pts) + '</span></li>';
      });
      html += '</ul></div>';
    } else if (it.kind !== 'weapon') {
      html += '<p class="note">' + esc(T('noScore')) + '</p>';
    }

    /* modifiers */
    var keyMods = [], otherMods = [];
    it.mods.forEach(function (m) {
      if (m.kind === 'flavour') return;
      (isKeyKind(m.kind) ? keyMods : otherMods).push(m);
    });
    html += '<div class="mods">';
    html += '<h4>' + esc(T('mods')) + ' <span class="cnt">' + (keyMods.length + otherMods.length) + '</span></h4>';
    if (keyMods.length) {
      html += '<p class="mods-h">' + esc(T('keyMods')) + '</p><ul class="mod-list key">';
      keyMods.forEach(function (m) { html += '<li><span class="mk mk-' + m.kind + '">' + esc(kindLabel(m.kind)) + '</span>' + esc(m.text) + '</li>'; });
      html += '</ul>';
    }
    if (otherMods.length) {
      html += '<p class="mods-h">' + esc(T('otherMods')) + '</p><ul class="mod-list">';
      otherMods.forEach(function (m) { html += '<li>' + esc(m.text) + '</li>'; });
      html += '</ul>';
    }
    html += '</div>';

    /* warnings */
    var warns = [];
    if (it.flags.corrupted) warns.push(T('warnCorrupt'));
    if (it.flags.unidentified) warns.push(T('warnUnid'));
    if (!it.ilvl) warns.push(T('warnNoIlvl'));
    if (it.rarity === 'normal' || it.rarity === 'magic') warns.push(T('warnLowRarity'));
    if (it.rarity === 'unique' && it.score != null) warns.push(T('warnUnique'));
    if (it.kind !== 'weapon' && it.score != null && (it.skillLevel > 0 || it.spellPct > 0 || it.critChance > 0 || it.elePct > 0 || it.physAdded > 0 || it.eleAdded > 0 || it.chaosAdded > 0)) warns.push(T('warnOffence'));
    if (warns.length) {
      html += '<ul class="warns">';
      warns.forEach(function (w) { html += '<li>' + esc(w) + '</li>'; });
      html += '</ul>';
    }
    if (it.price) html += '<p class="note">' + esc(T('price')) + ': ' + esc(it.price) + '</p>';

    box.innerHTML = html;
    box.hidden = false;
    if (window.gtag) try { gtag('event', 'poe2_item_parse', { kind: it.kind, verdict: it.verdict, lang: it.lang }); } catch (e) {}
  }

  function itBasKind(it) {
    return it.kind === 'weapon' ? T('weapon') : it.kind === 'armour' ? T('armour') : T('accessory');
  }

  var KEY_KINDS = { life: 1, res: 1, resAll: 1, ms: 1, spirit: 1, attr: 1, attrAll: 1, esMax: 1, armourFlat: 1, evasionFlat: 1, defPct: 1, block: 1, stun: 1, physPct: 1, physAdded: 1, eleAdded: 1, chaosAdded: 1, attackSpeed: 1, castSpeed: 1, critChance: 1, critBonus: 1, acc: 1, skillLevel: 1, mana: 1, rarityFind: 1 };
  function isKeyKind(k) { return !!KEY_KINDS[k]; }
  function kindLabel(k) {
    var map = {
      life: 'life', res: 'resTotal', resAll: 'resTotal', ms: 'ms', spirit: 'spirit', attr: 'attrs', attrAll: 'attrs',
      esMax: 'es', armourFlat: 'armourV', evasionFlat: 'evasion', defPct: 'defTotal', block: 'block', stun: 'stun',
      physPct: 'phys', physAdded: 'phys', eleAdded: 'ele', chaosAdded: 'chaos', attackSpeed: 'aps', castSpeed: 'aps',
      critChance: 'crit', critBonus: 'crit', acc: 'acc', skillLevel: 'mods', mana: 'mana', rarityFind: 'rarityFind'
    };
    return T(map[k] || 'mods');
  }

  /* ───────────────────────────── compare ───────────────────────────── */
  function renderCompare(a, b) {
    var box = el('cmp-result');
    if (!a || !a.ok || !b || !b.ok) {
      box.innerHTML = '<div class="empty-state">' + esc(T('cmpEmpty')) + '</div>';
      return;
    }
    var rows = [];
    function row(label, av, bv, fmt, lowerBetter) {
      rows.push({ label: label, a: av, b: bv, fmt: fmt || f0, lowerBetter: !!lowerBetter });
    }
    var sameKind = a.kind === b.kind;
    if (a.kind === 'weapon' && b.kind === 'weapon') {
      row(T('pDps'), a.dps.phys, b.dps.phys, f1);
      row(T('eDps'), a.dps.ele, b.dps.ele, f1);
      row(T('tDps'), a.dps.total, b.dps.total, f1);
      row(T('aps'), a.aps, b.aps, function (v) { return f1(v); });
      row(T('crit'), a.crit, b.crit, function (v) { return v ? v.toFixed(2) + '%' : '—'; });
    } else {
      row(T('life'), a.life, b.life, function (v) { return v ? '+' + f0(v) : '—'; });
      row(T('resTotal'), a.resTotal, b.resTotal, function (v) { return f0(v) + '%'; });
      row(T('resChaos'), a.resChaos, b.resChaos, function (v) { return v ? sgn(v, 0) + '%' : '—'; });
      row(T('defTotal'), a.defTotal, b.defTotal, f0);
      row(T('ms'), a.ms, b.ms, function (v) { return v ? sgn(v, 0) + '%' : '—'; });
      row(T('attrs'), a.attr, b.attr, function (v) { return v ? sgn(v, 0) : '—'; });
      if (a.spirit + a.spiritMod || b.spirit + b.spiritMod) row(T('spirit'), a.spirit + a.spiritMod, b.spirit + b.spiritMod, f0);
    }
    row(T('score'), a.score, b.score, f1);

    var html = '';
    html += '<div class="cmp-head"><div class="cmp-item"><span>' + esc(T('cmpA')) + '</span><b>' + esc(a.name || a.base || '?') + '</b><small>' + esc(a.cls) + ' · ' + esc(T(a.verdict)) + '</small></div>';
    html += '<div class="cmp-item"><span>' + esc(T('cmpB')) + '</span><b>' + esc(b.name || b.base || '?') + '</b><small>' + esc(b.cls) + ' · ' + esc(T(b.verdict)) + '</small></div></div>';

    html += '<table class="cmp-t"><thead><tr><th>' + esc(T('cmpDelta')) + '</th><th>' + esc(T('cmpNow')) + '</th><th>' + esc(T('cmpNew')) + '</th><th></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var d = (r.b || 0) - (r.a || 0);
      var cls = Math.abs(d) < 0.05 ? 'dz' : (d > 0 ? (r.lowerBetter ? 'dneg' : 'dpos') : (r.lowerBetter ? 'dpos' : 'dneg'));
      var ds = Math.abs(d) < 0.05 ? '—' : (d > 0 ? '+' : '') + (Math.abs(d) < 10 ? (Math.round(d * 10) / 10) : Math.round(d));
      html += '<tr><td class="rk">' + esc(r.label) + '</td><td>' + esc(r.fmt(r.a)) + '</td><td><b>' + esc(r.fmt(r.b)) + '</b></td><td class="' + cls + '">' + esc(ds) + '</td></tr>';
    });
    html += '</tbody></table>';

    /* recommendation */
    var delta = (b.score == null || a.score == null) ? 0 : b.score - a.score;
    var verdict = 'similar', msg = T('similarMsg'), vcls = 'v-mapping';
    if (a.kind === 'other' || b.kind === 'other') { verdict = 'different'; msg = T('notGear'); vcls = 'v-vendor'; }
    else if (a.score == null || b.score == null) { verdict = 'similar'; msg = T('warnUnid'); vcls = 'v-vendor'; }
    else if (!sameKind) { verdict = 'different'; msg = T('differentMsg'); vcls = 'v-vendor'; }
    else if (a.kind === 'weapon' && !a.caster && !b.caster) {
      /* two attack weapons: the score is relative to each item's own level and capped at 100,
         so the recommendation follows total DPS, the number the table shows */
      var dpsPct = a.dps.total > 0 ? (b.dps.total - a.dps.total) / a.dps.total * 100 : (b.dps.total > 0 ? 100 : 0);
      if (dpsPct >= 5) { verdict = 'swap'; msg = T('swapDpsMsg'); vcls = 'v-endgame'; }
      else if (dpsPct <= -5) { verdict = 'keep'; msg = T('keepDpsMsg'); vcls = 'v-campaign'; }
      else msg = T('similarDpsMsg');
    }
    else if (delta >= 5) { verdict = 'swap'; msg = T('swapMsg'); vcls = 'v-endgame'; }
    else if (delta <= -5) { verdict = 'keep'; msg = T('keepMsg'); vcls = 'v-campaign'; }

    var notes = [];
    if (a.kind !== 'weapon' && b.kind !== 'weapon') {
      var resDrop = a.resTotal - b.resTotal;
      if (resDrop > 10) notes.push(T('cmpResDrop').replace('{n}', Math.round(resDrop)));
      var lifeDrop = a.life - b.life;
      if (lifeDrop > 15 && delta > 0) notes.push(T('cmpLifeDrop').replace('{n}', Math.round(lifeDrop)));
    }
    if (a.kind === 'weapon' && b.kind === 'weapon') {
      var dd = b.dps.total - a.dps.total;
      var pp = a.dps.total > 0 ? dd / a.dps.total * 100 : 0;
      if (dd > 0.05) notes.push(T('cmpDpsUp').replace('{n}', f1(dd)).replace('{p}', Math.round(pp)));
      else if (dd < -0.05) notes.push(T('cmpDpsDown').replace('{n}', f1(-dd)).replace('{p}', Math.round(-pp)));
    }

    html += '<div class="cmp-verdict ' + vcls + '"><b>' + esc(T(verdict)) + '</b><p>' + esc(msg) + '</p>';
    if (notes.length) { html += '<ul>'; notes.forEach(function (n) { html += '<li>' + esc(n) + '</li>'; }); html += '</ul>'; }
    html += '</div>';

    box.innerHTML = html;
    if (window.gtag) try { gtag('event', 'poe2_item_compare', { verdict: verdict, delta: Math.round(delta) }); } catch (e) {}
  }

  /* ───────────────────────────── wiring ───────────────────────────── */
  function debounce(fn, ms) {
    var t;
    return function () { var args = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, args); }, ms); };
  }

  /* Pasting a whole item into a box that already holds one must replace it. Ctrl+V otherwise
     inserts at the caret and the two items are read as one (their stats are summed). */
  var RE_ITEM_HEAD = /^\s*(?:Item Class|아이템 종류)\s*:/i;
  function replaceOnItemPaste(e, box) {
    var txt = '';
    try { txt = (e.clipboardData || window.clipboardData).getData('text') || ''; } catch (err) {}
    if (!box.value.trim() || !RE_ITEM_HEAD.test(txt)) return;
    e.preventDefault();
    box.value = txt;
  }

  function sampleIndexFromButton(btn) { return parseInt(btn.getAttribute('data-sample'), 10) || 0; }

  function init() {
    var ta = el('in-item');
    if (!ta) return;
    var run = debounce(function () {
      var v = ta.value.trim();
      if (!v) { renderSingle(null, null); return; }
      renderSingle(parseItem(v), null);
    }, 120);
    ta.addEventListener('input', run);
    ta.addEventListener('paste', function (e) { replaceOnItemPaste(e, ta); setTimeout(run, 20); });

    /* samples */
    Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (btn) {
      btn.addEventListener('click', function () {
        var i = sampleIndexFromButton(btn);
        var list = S[lang()] || S.ko;
        ta.value = list[i] || list[0];
        renderSingle(parseItem(ta.value), null);
        try { ta.focus(); } catch (e) {}
        if (window.gtag) try { gtag('event', 'poe2_sample', { idx: i, lang: lang() }); } catch (e) {}
      });
    });

    /* clipboard */
    var pb = el('btn-paste');
    if (pb) pb.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(function (t) {
          if (t && t.trim()) { ta.value = t; renderSingle(parseItem(t), null); }
        }).catch(function () { setStatus(T('pasteDenied')); try { ta.focus(); } catch (e) {} });
      } else {
        setStatus(T('pasteDenied')); try { ta.focus(); } catch (e) {}
      }
    });
    var cb = el('btn-clear');
    if (cb) cb.addEventListener('click', function () { ta.value = ''; renderSingle(null, null); setStatus(T('cleared')); });

    /* compare */
    var aa = el('in-a'), bb = el('in-b');
    if (aa && bb) {
      var runCmp = debounce(function () {
        if (!aa.value.trim() || !bb.value.trim()) { renderCompare(null, null); return; }
        renderCompare(parseItem(aa.value), parseItem(bb.value));
      }, 140);
      aa.addEventListener('input', runCmp); bb.addEventListener('input', runCmp);
      aa.addEventListener('paste', function (e) { replaceOnItemPaste(e, aa); setTimeout(runCmp, 20); });
      bb.addEventListener('paste', function (e) { replaceOnItemPaste(e, bb); setTimeout(runCmp, 20); });
      var db = el('btn-cmp-demo');
      if (db) db.addEventListener('click', function () {
        var d = DEMO[lang()] || DEMO.ko;
        aa.value = d.a; bb.value = d.b;
        renderCompare(parseItem(d.a), parseItem(d.b));
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-paste-target]'), function (btn) {
        btn.addEventListener('click', function () {
          var target = el(btn.getAttribute('data-paste-target'));
          if (!target) return;
          if (navigator.clipboard && navigator.clipboard.readText) {
            navigator.clipboard.readText().then(function (t) { if (t && t.trim()) { target.value = t; runCmp(); } }).catch(function () { setStatus(T('pasteDenied'), 'cmp-status'); try { target.focus(); } catch (e) {} });
          } else {
            setStatus(T('pasteDenied'), 'cmp-status'); try { target.focus(); } catch (e) {}
          }
        });
      });
    }

    /* tabs */
    Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-tab');
        Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {
          b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function (p) {
          p.hidden = p.getAttribute('data-panel') !== name;
        });
      });
    });

    /* language switch → re-render results in place */
    if (window.Looda && window.Looda.onLang) {
      window.Looda.onLang(function () {
        if (ta.value.trim()) renderSingle(parseItem(ta.value), null);
        if (aa && bb && aa.value.trim() && bb.value.trim()) renderCompare(parseItem(aa.value), parseItem(bb.value));
      });
    }

    renderSingle(null, null);
  }

  function setStatus(msg, id) {
    var s = el(id || 'status');
    if (!s) return;
    s.textContent = msg;
    s.hidden = false;
    clearTimeout(s._t);
    s._t = setTimeout(function () { s.hidden = true; }, 4000);
  }

  window.PoE2 = { parse: parseItem, score: scoreItem, samples: S, demo: DEMO };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
