import { states } from "./states.mjs";
// 2026. Each bracket starts at the indicated taxable income (USD).
export const LIMIT = 2_000_000;
export const regions = [
  ["NJ", "新泽西州居住和工作", "#3464ed", "New Jersey"],
  ["NJ (NY work)", "新泽西州居住，纽约州工作", "#09a49c", "New Jersey"],
  ["NYC", "纽约市居民", "#f26a38", "New York City"],
  ["NY (outside NYC)", "纽约州居民，纽约市外", "#9161e8", "New York"],
  ["CA", "加利福尼亚州", "#db4582", "California"],
  ["WA", "华盛顿州", "#b4890c", "Washington"],
  // Shared links store regions by position, so new ones go at the end.
  ["MA", "马萨诸塞州", "#a3282f", "Massachusetts"],
  ["IL", "伊利诺伊州", "#56687a", "Illinois"],
  ["CT", "康涅狄格州", "#5c9a1c", "Connecticut"],
  // Golden-angle hues keep neighbours in the list apart.
  ...states.map(({ name, label, english }, i) => [
    name,
    label,
    `hsl(${Math.round(20 + i * 137.508) % 360} ${i % 2 ? 48 : 62}% ${[42, 34, 50][i % 3]}%)`,
    english,
  ]),
];
// The first regions have their own code below. The rest are data in states.mjs.
const BUILT_IN = regions.length - states.length;
export const zones = [
  ["东北部", [0, 1, 2, 3, 6, 8]],
  ["南部", []],
  ["中西部", [7]],
  ["西部", [4, 5]],
].map(([zone, own]) => [
  zone,
  [
    ...own,
    ...states.flatMap((s, i) => (s.zone === zone ? [BUILT_IN + i] : [])),
  ],
]);
// No state tax on wages. WA taxes only capital gains.
export const untaxed = regions.flatMap((_, r) =>
  r === 5 || (r >= BUILT_IN && !states[r - BUILT_IN].table) ? [r] : [],
);
const fed = [
  [
    [0, 10],
    [12400, 12],
    [50400, 22],
    [105700, 24],
    [201775, 32],
    [256225, 35],
    [640600, 37],
  ],
  [
    [0, 10],
    [24800, 12],
    [100800, 22],
    [211400, 24],
    [403550, 32],
    [512450, 35],
    [768700, 37],
  ],
];
const nj = [
  [
    [0, 1.4],
    [20000, 1.75],
    [35000, 3.5],
    [40000, 5.525],
    [75000, 6.37],
    [500000, 8.97],
    [1000000, 10.75],
  ],
  [
    [0, 1.4],
    [20000, 1.75],
    [50000, 2.45],
    [70000, 3.5],
    [80000, 5.525],
    [150000, 6.37],
    [500000, 8.97],
    [1000000, 10.75],
  ],
];
const ny = [
  [
    [0, 3.9],
    [8500, 4.4],
    [11700, 5.15],
    [13900, 5.4],
    [80650, 5.9],
    [215400, 6.85],
    [1077550, 9.65],
  ],
  [
    [0, 3.9],
    [17150, 4.4],
    [23600, 5.15],
    [27900, 5.4],
    [161550, 5.9],
    [323200, 6.85],
  ],
];
const city = [
  [
    [0, 3.078],
    [12000, 3.762],
    [25000, 3.819],
    [50000, 3.876],
  ],
  [
    [0, 3.078],
    [21600, 3.762],
    [45000, 3.819],
    [90000, 3.876],
  ],
];
const ca = [
  [0, 1],
  [11456, 2],
  [27157, 4],
  [42861, 6],
  [59498, 8],
  [75197, 9.3],
  [384109, 10.3],
  [460927, 11.3],
  [768213, 12.3],
];
const ct = [
  [
    [0, 2],
    [10000, 4.5],
    [50000, 5.5],
    [100000, 6],
    [200000, 6.5],
    [250000, 6.9],
    [500000, 6.99],
  ],
  [
    [0, 2],
    [20000, 4.5],
    [100000, 5.5],
    [200000, 6],
    [400000, 6.5],
    [500000, 6.9],
    [1000000, 6.99],
  ],
];
// CT-1040 TCS tables A, C, D and E as [AGI, amount] points. The official tables
// move in steps; the lines between points meet the upper end of every step.
const ctTables = [
  {
    exemption: [
      [30000, 15000],
      [45000, 0],
    ],
    addBack: [
      [56500, 0],
      [106500, 250],
    ],
    recapture: [
      [105000, 0],
      [155000, 250],
      [200000, 250],
      [350000, 2950],
      [500000, 2950],
      [545000, 3400],
    ],
    credit: [
      [18800, 0.75],
      [22800, 0.35],
      [25000, 0.35],
      [27000, 0.15],
      [31300, 0.15],
      [33800, 0.1],
      [60000, 0.1],
      [65000, 0],
    ],
  },
  {
    exemption: [
      [48000, 24000],
      [72000, 0],
    ],
    addBack: [
      [100500, 0],
      [150500, 500],
    ],
    recapture: [
      [210000, 0],
      [310000, 500],
      [400000, 500],
      [700000, 5900],
      [1000000, 5900],
      [1090000, 6800],
    ],
    credit: [
      [30000, 0.75],
      [34000, 0.35],
      [40000, 0.35],
      [42000, 0.15],
      [50000, 0.15],
      [52500, 0.1],
      [96000, 0.1],
      [101000, 0],
    ],
  },
];
const MA_SURTAX = 1107750;
const pos = (x) => Math.max(0, x);
// Straight lines between points, flat beyond both ends.
function interpolate(x, points) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1],
      [x1, y1] = points[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points.at(-1)[1];
}
function progressive(x, table) {
  let t = 0;
  for (let i = 0; i < table.length && x > table[i][0]; i++) {
    t +=
      ((Math.min(x, table[i + 1]?.[0] ?? Infinity) - table[i][0]) *
        table[i][1]) /
      100;
  }
  return t;
}
export const saltEnd = (j) => 505000 + (40400 - 16100 * (1 + j)) / 0.3;
function deduction(w, j, salt) {
  return Math.max(16100 * (1 + j), salt ? 40400 - 0.3 * pos(w - 505000) : 0);
}
// NY IT-201 worksheets 1–3, 6–8. Keep fractions continuous inside each recapture band.
function newYork(w, j) {
  const x = pos(w - (j ? 16050 : 8000)),
    tax = progressive(x, ny[j]);
  const ramp = (start) => Math.min(1, pos(w - start) / 50000);
  if (j) {
    if (x > 323200) return tax + 1140 + 3071 * ramp(323200);
    if (x > 161550) return tax + 333 + 807 * ramp(161550);
  } else {
    if (x > 1077550) return tax + 2614 + 30172 * ramp(1077550);
    if (x > 215400) return tax + 567 + 2047 * ramp(215400);
  }
  return tax + ((j ? 0.054 : 0.059) * x - tax) * ramp(107650);
}
function jersey(w, j) {
  return w <= 10000 * (1 + j) ? 0 : progressive(w - 1000 * (1 + j), nj[j]);
}
// Each earner deducts up to $2,000 of their own FICA, on top of the exemption.
function bayDeduction(w, j, split) {
  const own = (x) => Math.min(2000, 0.0765 * x);
  const a = j ? (w * split) / 100 : w;
  return 4400 * (1 + j) + own(a) + own(w - a);
}
const bayFloor = (j) => (j ? 16400 : 8000);
function massachusetts(w, j, split) {
  const x = pos(w - bayDeduction(w, j, split));
  // Nothing is due up to the floor, then at most 10% of the excess. That limit
  // stops binding well before the statute ends it at 1.75 times the floor.
  return Math.min(
    0.05 * x + 0.04 * pos(x - MA_SURTAX),
    0.1 * pos(w - bayFloor(j)),
  );
}
function illinois(w, j) {
  const exemption = w > 250000 * (1 + j) ? 0 : 2925 * (1 + j);
  return 0.0495 * pos(w - exemption);
}
function connecticut(w, j) {
  const { exemption, addBack, recapture, credit } = ctTables[j];
  return (
    (progressive(w - interpolate(w, exemption), ct[j]) +
      interpolate(w, addBack) +
      interpolate(w, recapture)) *
    (1 - interpolate(w, credit))
  );
}
const federalTax = (w, j, salt) =>
  progressive(w - deduction(w, j, salt), fed[j]);
function curveAt(curve, w) {
  if (curve.ramp) return interpolate(w, curve.ramp);
  if (curve.steps)
    return curve.steps.find(([top]) => w <= top)?.[1] ?? curve.rest;
  return curve;
}
const curveSum = (pairs = [], w, j) =>
  pairs.reduce((sum, pair) => sum + curveAt(pair[j], w), 0);
// Wages less deductions. Negative until the deductions are used up.
function netIncome(spec, w, j, salt) {
  let x = w - curveSum(spec.deduct, w, j);
  if (spec.federal) {
    const { share, cap } = spec.federal;
    x -= Math.min(
      curveAt(share[j], w) * federalTax(w, j, salt),
      curveAt(cap[j], w),
    );
  }
  return x;
}
// Taxable income placed in each spouse's brackets, lower earner second.
function spouseShares(spec, w, x, split) {
  const p = Math.min(split, 100 - split) / 100;
  const second =
    spec.couple === "ratio"
      ? p * x
      : spec.couple === "pool"
        ? Math.min(x / 2, p * w)
        : Math.min(x, pos(p * w - spec.couple.less));
  return [x - second, second];
}
const spouseTax = (spec, w, x, split) =>
  spouseShares(spec, w, x, split).reduce(
    (sum, part) => sum + progressive(part, spec.table[0]),
    0,
  );
function stateGross(spec, w, j, { split = 50, salt = true }) {
  const x = pos(netIncome(spec, w, j, salt));
  let t = progressive(x, spec.table[j]);
  if (spec.lump && x > spec.lump.over) t += spec.lump.tax;
  if (j && spec.couple && spec.couple !== "own") {
    const saved = t - spouseTax(spec, w, x, split);
    t -= Math.min(pos(saved), spec.couple.cap ?? Infinity);
  }
  return t;
}
const ownReturn = (spec, w, j, opts) =>
  pos(stateGross(spec, w, j, opts) - curveSum(spec.credit, w, j));
const ownReturns = (spec, w, { split = 50, salt = true }) =>
  [split / 100, 1 - split / 100].reduce(
    (sum, p) => sum + ownReturn(spec, w * p, 0, { salt }),
    0,
  );
function listedState(spec, w, j, opts) {
  if (!spec.table) return 0;
  const t = ownReturn(spec, w, j, opts);
  return j && spec.couple === "own"
    ? Math.min(t, ownReturns(spec, w, opts))
    : t;
}
// Local income tax, already included in stateTax.
function localTax(w, r, j, { salt = true } = {}) {
  if (r === 2) return progressive(w - (j ? 16050 : 8000), city[j]);
  const spec = states[r - BUILT_IN];
  return spec?.county
    ? (pos(netIncome(spec, w, j, salt)) * spec.county) / 100
    : 0;
}
function stateTax(w, r, j, opts = {}) {
  if (r >= BUILT_IN)
    return (
      listedState(states[r - BUILT_IN], w, j, opts) + localTax(w, r, j, opts)
    );
  const { split = 50 } = opts;
  switch (r) {
    case 0:
      return jersey(w, j);
    case 1:
      return Math.max(jersey(w, j), newYork(w, j));
    case 2:
      return newYork(w, j) + localTax(w, r, j);
    case 3:
      return newYork(w, j);
    case 4: {
      const x = w - 5900 * (1 + j);
      return (1 + j) * progressive(x / (1 + j), ca) + pos(x - 1000000) * 0.01;
    }
    case 6:
      return massachusetts(w, j, split);
    case 7:
      return illinois(w, j);
    case 8:
      return connecticut(w, j);
    default:
      return 0;
  }
}
function insurance(x, r, cares) {
  if (r >= BUILT_IN)
    return (states[r - BUILT_IN].pay ?? []).reduce(
      (sum, [percent, cap]) => sum + (percent / 100) * Math.min(cap, x),
      0,
    );
  if (r === 0)
    return 0.00425 * Math.min(44800, x) + 0.0042 * Math.min(171100, x);
  if (r === 4) return 0.013 * x;
  if (r === 5)
    return 0.0113 * 0.7143 * Math.min(184500, x) + (cares ? 0.0058 * x : 0);
  if (r === 6) return 0.0046 * Math.min(184500, x);
  if (r === 7) return 0;
  if (r === 8) return 0.005 * Math.min(184500, x);
  return Math.min(0.00432 * x, 411.91) + Math.min(0.005 * x, 31.2);
}
export function taxes(w, r, j, { split = 50, cares = true, salt = true } = {}) {
  const a = j ? (w * split) / 100 : w,
    b = w - a;
  const federal = federalTax(w, j, salt);
  const local = stateTax(w, r, j, { split, salt });
  const fica =
    0.062 * (Math.min(a, 184500) + Math.min(b, 184500)) +
    0.0145 * w +
    0.009 * pos(w - (j ? 250000 : 200000));
  const ins = insurance(a, r, cares) + insurance(b, r, cares);
  const total = federal + local + fica + ins;
  return {
    federal,
    local,
    fica,
    ins,
    total,
    net: w - total,
    avg: w ? total / w : 0,
  };
}
// Right-hand slope, excluding one-off changes at the threshold itself.
export function rate(w, r, j, opts) {
  return (
    Math.round(
      (taxes(w + 0.002, r, j, opts).total -
        taxes(w + 0.001, r, j, opts).total) *
        1000 *
        1e6,
    ) / 1e6
  );
}
// Within a vertex interval the marginal rate is flat, except where CT's
// interpolated credit multiplies a changing tax base. There it is linear.
export function marginalSegment(lo, hi, r, j, opts) {
  const mid = rate((lo + hi) / 2, r, j, opts);
  if (r === 8) {
    const { credit } = ctTables[j];
    if (interpolate(lo, credit) !== interpolate(hi, credit)) {
      const start = rate(lo, r, j, opts);
      // rate(hi) would sample the next bracket. Recover the left limit instead.
      return [lo, hi, start, 2 * mid - start];
    }
  }
  return [lo, hi, mid, mid];
}
function listedJumps(spec, j, salt) {
  const curves = [
    ...(spec.deduct ?? []),
    ...(spec.credit ?? []),
    ...Object.values(spec.federal ?? {}),
  ].map((pair) => pair[j]);
  const points = curves.flatMap((c) =>
    (c.steps ?? []).map(([x]) => ({ x, note: c.note })),
  );
  if (spec.lump)
    points.push({
      x: firstAbove((w) => netIncome(spec, w, j, salt) - spec.lump.over),
      note: spec.lump.note,
    });
  // Two curves can step at the same wage.
  return points.filter((p, i) => points.findIndex((q) => q.x === p.x) === i);
}
export function jumps(r, j, opts = {}) {
  const points =
    r >= BUILT_IN
      ? listedJumps(states[r - BUILT_IN], j, opts.salt ?? true)
      : (j
          ? [20000, 177600, 339250, 500000]
          : [10000, 223400, 250000, 1085550]
        ).map((x) => ({ x }));
  return points
    .map(({ x, note }) => ({
      x,
      delta: stateTax(x + 0.00001, r, j, opts) - stateTax(x, r, j, opts),
      r,
      j,
      note,
    }))
    .filter((p) => p.delta > 1)
    .sort((a, b) => a.x - b.x);
}
// The wage where a rising function passes zero, or null within the limit.
function firstAbove(f) {
  let lo = 0,
    hi = LIMIT;
  if (f(hi) <= 0) return null;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return Math.round(lo * 1e6) / 1e6;
}
// Add the wages where two piecewise-linear amounts cross between known points.
function withCrossings(pts, gap) {
  const sorted = [...new Set(pts)].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1] + 0.00001,
      b = sorted[i] - 0.00001,
      ga = gap(a),
      gb = gap(b);
    if (ga * gb < 0) pts.push(a + ((b - a) * ga) / (ga - gb));
  }
  return pts;
}
const earners = (j, split) =>
  j ? [split / 100, 1 - split / 100].filter(Boolean) : [1];
// Where federal tax and FICA change slope.
function federalPoints(j, { split = 50, salt = true }) {
  const pts = [0, LIMIT, j ? 250000 : 200000];
  for (const p of earners(j, split)) pts.push(184500 / p);
  if (salt) pts.push(505000, saltEnd(j));
  for (const [x] of fed[j]) {
    let w = x + 16100 * (1 + j);
    for (let i = 0; i < 24; i++) w = x + deduction(w, j, salt);
    pts.push(w);
  }
  return pts;
}
// Where one return under a listed state's rules changes slope.
function returnPoints(spec, j, opts) {
  const { split = 50, salt = true } = opts;
  const net = (w) => netIncome(spec, w, j, salt);
  const curves = [
    ...(spec.deduct ?? []),
    ...(spec.credit ?? []),
    ...Object.values(spec.federal ?? {}),
  ].map((pair) => pair[j]);
  const pts = curves.flatMap((c) => (c.ramp ?? c.steps ?? []).map(([x]) => x));
  const pass = (f, table) => {
    for (const [x] of table) pts.push(firstAbove((w) => f(w) - x));
  };
  pass(net, spec.table[j]);
  if (spec.federal) {
    const { share, cap } = spec.federal;
    pts.push(
      firstAbove(
        (w) =>
          curveAt(share[j], w) * federalTax(w, j, salt) - curveAt(cap[j], w),
      ),
    );
  }
  if (j && spec.couple && spec.couple !== "own") {
    const p = Math.min(split, 100 - split) / 100;
    const share = (i) => (w) => spouseShares(spec, w, pos(net(w)), split)[i];
    pass(share(0), spec.table[0]);
    pass(share(1), spec.table[0]);
    // The lower earner's wages stop limiting an even division.
    pts.push(firstAbove((w) => net(w) - 2 * p * w));
  }
  if (spec.credit)
    pts.push(
      firstAbove(
        (w) => stateGross(spec, w, j, opts) - curveSum(spec.credit, w, j),
      ),
    );
  return pts.filter((x) => x !== null);
}
function listedPoints(spec, j, opts) {
  const { split = 50, salt = true } = opts;
  const pts = federalPoints(j, opts);
  for (const p of earners(j, split))
    for (const [, cap] of spec.pay ?? []) pts.push(cap / p);
  if (!spec.table) return pts;
  pts.push(...returnPoints(spec, j, opts));
  if (!j || !spec.couple) return pts;
  if (spec.couple === "own") {
    for (const p of earners(j, split))
      pts.push(...returnPoints(spec, 0, { salt }).map((x) => x / p));
    return withCrossings(
      pts.filter((x) => x <= LIMIT),
      (w) => ownReturn(spec, w, 1, opts) - ownReturns(spec, w, opts),
    );
  }
  const saved = (w) => {
    const x = pos(netIncome(spec, w, j, salt));
    return progressive(x, spec.table[j]) - spouseTax(spec, w, x, split);
  };
  withCrossings(pts, saved);
  return spec.couple.cap < Infinity
    ? withCrossings(pts, (w) => saved(w) - spec.couple.cap)
    : pts;
}
// Exact vertices for the built-in regions, including intersections where NJ's
// credit changes the binding state.
function builtInPoints(j, opts) {
  const { split = 50 } = opts;
  const n = 1 + j,
    d = j ? 16050 : 8000;
  const pts = [
    ...federalPoints(j, opts),
    10000 * n,
    107650,
    157650,
    211550,
    265400,
    373200,
    1127550,
    1000000 + 5900 * n,
    // IL: exemption used up, then withdrawn.
    2925 * n,
    250000 * n,
    // CT: every table point, plus the two brackets reached under a full exemption.
    ...Object.values(ctTables[j]).flatMap((t) => t.map(([x]) => x)),
    ...ct[j].slice(0, 2).map(([x]) => x + ctTables[j].exemption[0][1]),
    // MA: no-tax floor, and where 5% of taxable income drops under the 10% limit.
    bayFloor(j),
    (0.1 * bayFloor(j) - 220 * n) / (0.1 - 0.05 * (1 - 0.0765)),
  ];
  for (const [table, offset, mult] of [
    [ny[j], d, 1],
    [city[j], d, 1],
    [nj[j], 1000 * n, 1],
    [ca, 5900 * n, n],
    [ct[j], 0, 1],
  ]) {
    for (const [x] of table) pts.push(offset + x * mult);
  }
  for (const p of earners(j, split))
    for (const cap of [44800, 171100, 411.91 / 0.00432, 6240, 2000 / 0.0765])
      pts.push(cap / p);
  let surtax = MA_SURTAX;
  for (let i = 0; i < 24; i++)
    surtax = MA_SURTAX + bayDeduction(surtax, j, split);
  pts.push(surtax);
  return withCrossings(
    pts.filter((x) => x <= LIMIT),
    (x) => jersey(x, j) - newYork(x, j),
  );
}
// Wages where the marginal rate of one region, or of any region, can change.
export function vertices(j, opts = {}, r) {
  const listed =
    r === undefined ? states : r >= BUILT_IN ? [states[r - BUILT_IN]] : [];
  const pts = listed.flatMap((spec) => listedPoints(spec, j, opts));
  if (r === undefined || r < BUILT_IN) pts.push(...builtInPoints(j, opts));
  return [...new Set(pts.filter((x) => x <= LIMIT))].sort((a, b) => a - b);
}

// Decompose the same right-hand derivative, separating rate changes from base changes.
export function breakdown(w, r, j, opts = {}) {
  const a = w + 0.001,
    b = w + 0.002,
    lo = taxes(a, r, j, opts),
    hi = taxes(b, r, j, opts);
  const slope = (x, y) => Math.round((y - x) * 1e9) / 1e6;
  const fedAll = slope(lo.federal, hi.federal);
  const phase = opts.salt !== false && a >= 505000 && a < saltEnd(j);
  const federal = phase ? Math.round((fedAll / 1.3) * 1e6) / 1e6 : fedAll;
  const local = slope(lo.local, hi.local),
    d = j ? 16050 : 8000;
  const municipal = slope(localTax(a, r, j, opts), localTax(b, r, j, opts));
  const nyApplies =
    r === 2 || r === 3 || (r === 1 && newYork(a, j) > jersey(a, j));
  const state = nyApplies
    ? slope(progressive(a - d, ny[j]), progressive(b - d, ny[j]))
    : Math.round((local - municipal) * 1e6) / 1e6;
  const medicare = 0.0145 + (a > (j ? 250000 : 200000) ? 0.009 : 0);
  const clean = (x) => Math.round(x * 1e6) / 1e6;
  return {
    federal,
    salt: clean(fedAll - federal),
    state,
    recapture: clean(local - state - municipal),
    municipal,
    social: clean(slope(lo.fica, hi.fica) - medicare),
    medicare: clean(medicare),
    insurance: slope(lo.ins, hi.ins),
  };
}
