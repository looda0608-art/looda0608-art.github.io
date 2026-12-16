/* SALT + Charitable Bunching 2-Year Optimizer — calculation engine (2026–2027, OBBBA)
 * Pure functions, no DOM. Works in the browser (window.SBEngine) and in Node (module.exports).
 *
 * Primary sources (verified 2026-12-16):
 *  - Rev. Proc. 2025-32 (2026 brackets & standard deduction)
 *  - Rev. Proc. 2026-35 (2027 brackets & standard deduction)
 *  - IRS 2026 Form 1040-ES correction / 2026 Schedule A draft instructions (2026 SALT cap $40,400,
 *    phase-down above $505,000 MAGI, 30% of excess, floor $10,000; MFS half)
 *  - IRC §164(b)(7) as amended by P.L. 119-21 (2027 cap $40,804, threshold $510,050)
 *  - IRC §170(b)(1)(I) 0.5% AGI floor for itemizers; §170(p) non-itemizer cash deduction
 *    ($1,000 / $2,000 MFJ); 30% AGI limit for appreciated stock, 60% for cash
 *  - IRC §68 as amended by P.L. 119-21: itemized deductions reduced by 2/37 of the lesser of
 *    itemized deductions or (taxable income + itemized deductions − 37% bracket threshold)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SBEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FILING = ['mfj', 'single', 'hoh', 'mfs'];

  var FILING_LABEL = {
    mfj: 'Married filing jointly',
    single: 'Single',
    hoh: 'Head of household',
    mfs: 'Married filing separately'
  };

  var YEARS = {
    2026: {
      label: '2026',
      std: { mfj: 32200, single: 16100, hoh: 24150, mfs: 16100 },
      salt: {
        cap: 40400, mfsCap: 20200,
        threshold: 505000, mfsThreshold: 252500,
        floor: 10000, mfsFloor: 5000,
        phaseRate: 0.30
      },
      top37: { mfj: 768700, single: 640600, hoh: 640600, mfs: 384350 },
      nonItemizer: { mfj: 2000, single: 1000, hoh: 1000, mfs: 1000 },
      // upper bound of each bracket, then the marginal rate that applies up to that bound
      brackets: {
        mfj: [[24800, 0.10], [100800, 0.12], [211400, 0.22], [403550, 0.24], [512450, 0.32], [768700, 0.35], [Infinity, 0.37]],
        single: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]],
        hoh: [[17700, 0.10], [67450, 0.12], [105700, 0.22], [201750, 0.24], [256200, 0.32], [640600, 0.35], [Infinity, 0.37]],
        mfs: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [384350, 0.35], [Infinity, 0.37]]
      }
    },
    2027: {
      label: '2027',
      std: { mfj: 33200, single: 16600, hoh: 24925, mfs: 16600 },
      salt: {
        cap: 40804, mfsCap: 20402,
        threshold: 510050, mfsThreshold: 255025,
        floor: 10000, mfsFloor: 5000,
        phaseRate: 0.30
      },
      top37: { mfj: 793650, single: 661375, hoh: 661350, mfs: 396825 },
      nonItemizer: { mfj: 2000, single: 1000, hoh: 1000, mfs: 1000 },
      brackets: {
        mfj: [[25600, 0.10], [104050, 0.12], [218250, 0.22], [416650, 0.24], [529100, 0.32], [793650, 0.35], [Infinity, 0.37]],
        single: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [661375, 0.35], [Infinity, 0.37]],
        hoh: [[18250, 0.10], [69650, 0.12], [109100, 0.22], [208300, 0.24], [264550, 0.32], [661350, 0.35], [Infinity, 0.37]],
        mfs: [[12800, 0.10], [52025, 0.12], [109125, 0.22], [208325, 0.24], [264550, 0.32], [396825, 0.35], [Infinity, 0.37]]
      }
    }
  };

  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[$,%\s]/g, ''));
    return isFinite(n) && n > 0 ? n : 0;
  }

  function normFs(fs) {
    return FILING.indexOf(fs) >= 0 ? fs : 'mfj';
  }

  /* SALT deduction limit for the year after the MAGI phase-down (IRC §164(b)(7)). */
  function saltCap(fs, year, magi) {
    var T = YEARS[year];
    var mfs = fs === 'mfs';
    var base = mfs ? T.salt.mfsCap : T.salt.cap;
    var threshold = mfs ? T.salt.mfsThreshold : T.salt.threshold;
    var floor = mfs ? T.salt.mfsFloor : T.salt.floor;
    var excess = Math.max(0, num(magi) - threshold);
    return Math.max(floor, base - T.salt.phaseRate * excess);
  }

  /* Federal income tax on ordinary taxable income using the year's brackets. */
  function bracketTax(taxable, fs, year) {
    var b = YEARS[year].brackets[normFs(fs)];
    var t = Math.max(0, num(taxable));
    var tax = 0, prev = 0;
    for (var i = 0; i < b.length; i++) {
      var upper = b[i][0], rate = b[i][1];
      if (t > prev) {
        tax += (Math.min(t, upper) - prev) * rate;
        prev = upper;
      } else break;
    }
    return tax;
  }

  function marginalRate(taxable, fs, year) {
    var b = YEARS[year].brackets[normFs(fs)];
    var t = Math.max(0, num(taxable));
    for (var i = 0; i < b.length; i++) {
      if (t <= b[i][0]) return b[i][1];
    }
    return 0.37;
  }

  /* One tax year, given the year's inputs and any charitable carryover from the prior year.
   * inc: { fs, agi, magi, salt, mortgage, cash, stock, other }
   */
  function computeYear(year, inc, carryIn) {
    var T = YEARS[year];
    var fs = normFs(inc.fs);
    var agi = num(inc.agi);
    var magi = num(inc.magi) > 0 ? num(inc.magi) : agi;
    var saltPaid = num(inc.salt);
    var cap = saltCap(fs, year, magi);
    var saltAllowed = Math.min(saltPaid, cap);
    var mortgage = num(inc.mortgage);
    var other = num(inc.other);
    var cashGift = num(inc.cash);
    var stockGift = num(inc.stock);
    var carry = carryIn || { stock: 0, cash: 0 };
    var stockAvail = stockGift + num(carry.stock);
    var cashAvail = cashGift + num(carry.cash);

    // AGI percentage ceilings (public charities): appreciated stock 30%, cash 60%.
    var stockLimit = 0.30 * agi;
    var cashLimit = 0.60 * agi;
    var stockAllowedPre = Math.min(stockAvail, stockLimit);
    var cashAllowedPre = Math.min(cashAvail, cashLimit);
    var stockCarryOut = Math.max(0, stockAvail - stockAllowedPre);
    var cashCarryOut = Math.max(0, cashAvail - cashAllowedPre);

    // New for 2026: 0.5% AGI floor. Under §170(b)(1)(I) the floor is absorbed by the tightest
    // bucket first — appreciated stock (30% class) before cash (60% class).
    var floor = 0.005 * agi;
    var stockFloor = Math.min(stockAllowedPre, floor);
    var stockDed = stockAllowedPre - stockFloor;
    var cashFloor = Math.min(cashAllowedPre, floor - stockFloor);
    var cashDed = cashAllowedPre - cashFloor;
    var charityItemized = stockDed + cashDed;

    // Itemized deductions before the §68 2/37 limitation.
    var itemizedRaw = saltAllowed + mortgage + charityItemized + other;

    // §68 (OBBBA): reduce itemized deductions by 2/37 of the lesser of
    // (a) the itemized deductions, or (b) taxable income + itemized deductions − 37% bracket start.
    var taxablePre = Math.max(0, agi - itemizedRaw);
    var threshold37 = T.top37[fs];
    var excessOver37 = Math.max(0, taxablePre + itemizedRaw - threshold37);
    var s68 = (2 / 37) * Math.min(itemizedRaw, excessOver37);
    var itemizedAfter = itemizedRaw - s68;

    // Non-itemizer cash deduction (IRC §170(p), 2026+): up to $1,000 ($2,000 MFJ) of cash gifts
    // made during the year, only when you do NOT itemize, in addition to the standard deduction.
    var nonItemizerCap = T.nonItemizer[fs];
    var nonItemizerDed = Math.min(cashGift, nonItemizerCap);
    var standard = T.std[fs];
    var standardPlus = standard + nonItemizerDed;

    var itemizes = itemizedAfter > standardPlus;
    var deduction = Math.max(itemizedAfter, standardPlus);
    var taxable = Math.max(0, agi - deduction);
    var tax = bracketTax(taxable, fs, year);
    var mrate = marginalRate(taxable, fs, year);

    return {
      year: year,
      fs: fs,
      agi: agi,
      magi: magi,
      saltPaid: saltPaid,
      saltCap: cap,
      saltAllowed: saltAllowed,
      mortgage: mortgage,
      other: other,
      cashGift: cashGift,
      stockGift: stockGift,
      carryInStock: num(carry.stock),
      carryInCash: num(carry.cash),
      stockLimit: stockLimit,
      cashLimit: cashLimit,
      stockAllowedPre: stockAllowedPre,
      cashAllowedPre: cashAllowedPre,
      stockCarryOut: stockCarryOut,
      cashCarryOut: cashCarryOut,
      floor: floor,
      stockFloor: stockFloor,
      cashFloor: cashFloor,
      stockDed: stockDed,
      cashDed: cashDed,
      charityItemized: charityItemized,
      itemizedRaw: itemizedRaw,
      threshold37: threshold37,
      excessOver37: excessOver37,
      s68: s68,
      itemizedAfter: itemizedAfter,
      standard: standard,
      nonItemizerCap: nonItemizerCap,
      nonItemizerDed: nonItemizerDed,
      standardPlus: standardPlus,
      itemizes: itemizes,
      deduction: deduction,
      taxable: taxable,
      tax: tax,
      marginalRate: mrate,
      carryOut: { stock: stockCarryOut, cash: cashCarryOut }
    };
  }

  /* Simulate a two-year plan. plan = [year2026Input, year2027Input]. */
  function simulatePlan(plan) {
    var r26 = computeYear(2026, plan[0], { stock: 0, cash: 0 });
    var r27 = computeYear(2027, plan[1], r26.carryOut);
    return {
      years: { 2026: r26, 2027: r27 },
      totalDeduction: r26.deduction + r27.deduction,
      totalTaxable: r26.taxable + r27.taxable,
      totalTax: r26.tax + r27.tax,
      totalItemized: r26.itemizedAfter + r27.itemizedAfter,
      totalCharity: r26.charityItemized + r27.charityItemized,
      totalSalt: r26.saltAllowed + r27.saltAllowed
    };
  }

  /* Normalise user input from the form / URL. */
  function normalizeInput(raw) {
    raw = raw || {};
    var y = raw.years || {};
    function yearIn(yy) {
      yy = yy || {};
      return {
        fs: normFs(yy.fs),
        agi: num(yy.agi),
        magi: num(yy.magi),
        salt: num(yy.salt),
        prop: num(yy.prop),
        mortgage: num(yy.mortgage),
        cash: num(yy.cash),
        stock: num(yy.stock),
        other: num(yy.other)
      };
    }
    var rate = raw.rateMode == null ? 'auto' : String(raw.rateMode);
    if (rate !== 'auto' && ![0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37].some(function (r) { return Math.abs(parseFloat(rate) - r) < 1e-9; })) {
      rate = 'auto';
    }
    return {
      years: { 2026: yearIn(y['2026'] || y.y1), 2027: yearIn(y['2027'] || y.y2) },
      rateMode: rate
    };
  }

  function defaultInput() {
    return normalizeInput({
      years: {
        2026: { fs: 'mfj', agi: 350000, magi: 0, salt: 32000, prop: 0, mortgage: 18000, cash: 10000, stock: 0, other: 0 },
        2027: { fs: 'mfj', agi: 350000, magi: 0, salt: 32000, prop: 0, mortgage: 18000, cash: 10000, stock: 0, other: 0 }
      },
      rateMode: 'auto'
    });
  }

  /* Build the 9 possible two-year timing plans:
   *   charity timing  ∈ split | y2026 | y2027
   *   property-tax timing ∈ split | y2026 | y2027 (shiftable property tax only)
   */
  function buildPlans(input) {
    var A = input.years[2026], B = input.years[2027];
    var propA = Math.min(A.prop, A.salt);
    var propB = Math.min(B.prop, B.salt);
    var stateA = A.salt - propA;
    var stateB = B.salt - propB;
    var totalProp = propA + propB;

    var charityOptions = ['split', 'y2026', 'y2027'];
    var propOptions = totalProp > 0 ? ['split', 'y2026', 'y2027'] : ['split'];

    var plans = [];
    charityOptions.forEach(function (ct) {
      propOptions.forEach(function (pt) {
        var c26 = ct === 'split' ? A.cash : (ct === 'y2026' ? A.cash + B.cash : 0);
        var c27 = ct === 'split' ? B.cash : (ct === 'y2026' ? 0 : A.cash + B.cash);
        var k26 = ct === 'split' ? A.stock : (ct === 'y2026' ? A.stock + B.stock : 0);
        var k27 = ct === 'split' ? B.stock : (ct === 'y2026' ? 0 : A.stock + B.stock);
        var s26 = pt === 'split' ? A.salt : (pt === 'y2026' ? stateA + propA + propB : stateA);
        var s27 = pt === 'split' ? B.salt : (pt === 'y2026' ? stateB : stateB + propA + propB);
        var isSpread = ct === 'split' && pt === 'split';
        var pieces = [];
        if (ct === 'y2026') pieces.push('charity → 2026');
        if (ct === 'y2027') pieces.push('charity → 2027');
        if (pt === 'y2026') pieces.push('property tax → 2026');
        if (pt === 'y2027') pieces.push('property tax → 2027');
        plans.push({
          key: ct + '/' + pt,
          charityTiming: ct,
          propTiming: pt,
          isSpread: isSpread,
          label: isSpread ? 'Spread — as planned each year' : 'Bunch: ' + pieces.join(' + '),
          shortLabel: isSpread ? 'Spread each year' : pieces.join(' + '),
          input2026: Object.assign({}, A, { salt: s26, cash: c26, stock: k26 }),
          input2027: Object.assign({}, B, { salt: s27, cash: c27, stock: k27 }),
          sim: null
        });
      });
    });

    plans.forEach(function (p) {
      p.sim = simulatePlan([p.input2026, p.input2027]);
    });
    return plans;
  }

  function evalResult(input) {
    input = normalizeInput(input);
    var plans = buildPlans(input);
    // Rank: lowest 2-year federal tax wins; ties keep the earlier (less disruptive) plan,
    // since plans are generated spread-first.
    var ranked = plans.slice().sort(function (a, b) {
      var d = a.sim.totalTax - b.sim.totalTax;
      if (Math.abs(d) > 0.005) return d;
      // tie-break: prefer fewer changes, then lower 2-yr deduction difference (doesn't matter)
      var order = { 'split/split': 0, 'y2026/split': 1, 'y2027/split': 2, 'split/y2026': 3, 'split/y2027': 4, 'y2026/y2026': 5, 'y2027/y2027': 6, 'y2026/y2027': 7, 'y2027/y2026': 8 };
      return (order[a.key] == null ? 9 : order[a.key]) - (order[b.key] == null ? 9 : order[b.key]);
    });
    var spread = plans.filter(function (p) { return p.isSpread; })[0];
    var bunchPlans = plans.filter(function (p) { return !p.isSpread; });
    var bestBunch = bunchPlans.slice().sort(function (a, b) {
      var d = a.sim.totalTax - b.sim.totalTax;
      if (Math.abs(d) > 0.005) return d;
      var order = { 'y2026/split': 1, 'y2027/split': 2, 'split/y2026': 3, 'split/y2027': 4, 'y2026/y2026': 5, 'y2027/y2027': 6, 'y2026/y2027': 7, 'y2027/y2026': 8 };
      return (order[a.key] == null ? 9 : order[a.key]) - (order[b.key] == null ? 9 : order[b.key]);
    })[0] || null;
    var best = ranked[0];

    var manualRate = input.rateMode === 'auto' ? null : parseFloat(input.rateMode);
    var spreadTax = spread.sim.totalTax;
    var bunchTax = bestBunch ? bestBunch.sim.totalTax : spreadTax;
    var deductionGain = bestBunch ? bestBunch.sim.totalDeduction - spread.sim.totalDeduction : 0;
    var taxSavedAuto = spreadTax - bunchTax; // positive = bunching lowers federal tax
    var taxSaved = manualRate == null ? taxSavedAuto : deductionGain * manualRate;

    return {
      input: input,
      plans: plans,
      ranked: ranked,
      spread: spread,
      bestBunch: bestBunch,
      best: best,
      bunchWins: !!(bestBunch && taxSavedAuto > 0.005),
      deductionGain: deductionGain,
      taxSavedAuto: taxSavedAuto,
      taxSaved: taxSaved,
      manualRate: manualRate,
      bunchTax: bunchTax,
      spreadTax: spreadTax
    };
  }

  return {
    FILING: FILING,
    FILING_LABEL: FILING_LABEL,
    YEARS: YEARS,
    saltCap: saltCap,
    bracketTax: bracketTax,
    marginalRate: marginalRate,
    computeYear: computeYear,
    simulatePlan: simulatePlan,
    normalizeInput: normalizeInput,
    defaultInput: defaultInput,
    buildPlans: buildPlans,
    evalResult: evalResult,
    num: num
  };
});
