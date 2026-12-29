import test from "node:test";
import assert from "node:assert/strict";
import {
  taxes,
  rate,
  jumps,
  vertices,
  LIMIT,
  saltEnd,
  regions,
} from "./public/tax.mjs";
const near = (a, b, eps = 0.00001) =>
  assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
test("2026 single and joint payroll at $350k", () => {
  const m = [
    [0.4372, 0.3892],
    [0.442, 0.45542],
    [0.48076, 0.49418],
    [0.442, 0.45542],
    [0.4795, 0.4315],
    [0.3793, 0.339372],
    [0.4235, 0.3801],
    [0.423, 0.375],
    [0.4425, 0.3905],
  ];
  for (let r = 0; r < regions.length; r++)
    for (let j = 0; j <= 1; j++) {
      const t = taxes(350000, r, j);
      near(t.federal, j ? 59500 : 77129.25, 0.51);
      near(t.fica, j ? 27675 : 17864);
      near(rate(350000, r, j), m[r][j]);
    }
});
test("NY recapture, resident credit, NJ filing thresholds", () => {
  near(rate(1100000, 2, 0), 1.1322);
  near(rate(1100000, 1, 0), 1.09344);
  near(jumps(0, 0)[0].delta, 126);
  near(jumps(0, 1)[0].delta, 252);
  assert.equal(jumps(1, 0).length, 2);
  assert.equal(jumps(3, 1).length, 2);
  assert.ok(vertices(0).some((w) => Math.floor(w) === 1094029));
});
test("SALT phaseout, WA opt-out and individual wage caps", () => {
  near(saltEnd(0), 586000);
  near(
    taxes(350000, 5, 0).ins - taxes(350000, 5, 0, { cares: false }).ins,
    2030,
  );
  near(taxes(350000, 5, 1, { split: 0 }).fica, 17414);
  near(
    taxes(350000, 5, 1, { split: 70 }).fica,
    taxes(350000, 5, 1, { split: 30 }).fica,
  );
  assert.ok(
    taxes(200000, 0, 0, { salt: false }).federal > taxes(200000, 0, 0).federal,
  );
  near(
    taxes(600000, 0, 0, { salt: false }).federal,
    taxes(600000, 0, 0).federal,
  );
});
test("marginal segments + discrete jumps integrate to annual liability for all regions", () => {
  for (const split of [0, 1, 25, 43, 50, 95, 100])
    for (const salt of [true, false])
      for (const j of [0, 1]) {
        const opts = { split, salt },
          v = vertices(j, opts);
        for (let r = 0; r < regions.length; r++) {
          let t = 0;
          near(taxes(0, r, j, opts).total, 0);
          for (let i = 1; i < v.length; i++) {
            const lo = v[i - 1],
              hi = v[i],
              m = rate((lo + hi) / 2, r, j, opts);
            t += (hi - lo) * m;
            near(
              t + jumps(r, j).reduce((a, p) => a + (hi > p.x ? p.delta : 0), 0),
              taxes(hi, r, j, opts).total,
              1.2,
            );
          }
          const result = taxes(LIMIT, r, j, opts);
          near(result.total + result.net, LIMIT);
        }
      }
});

import { breakdown } from "./public/tax.mjs";
test("NYC 1.1m spike separates state recapture and city tax", () => {
  const b = breakdown(1100000, 2, 0);
  near(b.municipal, 0.03876);
  near(b.recapture, 0.60344);
  near(b.state, 0.0965);
  near(b.medicare, 0.0235);
  near(b.federal, 0.37);
  near(breakdown(731000, 0, 1).state, 0.0897);
  near(breakdown(520000, 4, 0).salt, 0.105);
});
test("sum of components matches marginal rate across every interval and threshold", () => {
  for (const split of [0, 34, 50, 80])
    for (const salt of [true, false])
      for (const j of [0, 1]) {
        const opts = { split, salt };
        for (const w of vertices(j, opts))
          for (const r of regions.keys())
            for (const x of [w, w + 1]) {
              const parts = Object.values(breakdown(x, r, j, opts)).reduce(
                (a, b) => a + b,
                0,
              );
              near(parts, rate(x, r, j, opts), 0.000002);
            }
      }
});

test("MA surtax, FICA deduction and low-income relief", () => {
  const tax = (w, j, opts) => taxes(w, 6, j, opts).local;
  near(tax(100000, 0), 0.05 * (100000 - 4400 - 2000));
  near(tax(100000, 1), 0.05 * (100000 - 8800 - 4000));
  // A spouse without wages has no FICA to deduct.
  near(tax(100000, 1, { split: 100 }), 0.05 * (100000 - 8800 - 2000));
  near(tax(1500000, 0), 0.05 * 1493600 + 0.04 * (1493600 - 1107750));
  near(tax(1500000, 1), 0.05 * 1487200 + 0.04 * (1487200 - 1107750));
  near(tax(8000, 0), 0);
  near(tax(10000, 0), 200);
  near(tax(16400, 1), 0);
  near(tax(20000, 1), 360);
  near(taxes(300000, 6, 0).ins, 848.7);
  near(taxes(300000, 6, 1).ins, 1380);
});
test("IL flat tax and exemption cliff", () => {
  const tax = (w, j) => taxes(w, 7, j).local;
  near(tax(2925, 0), 0);
  near(tax(100000, 0), 0.0495 * 97075);
  near(tax(250000, 0), 0.0495 * 247075);
  near(tax(250001, 0), 0.0495 * 250001);
  near(tax(500000, 1), 0.0495 * 494150);
  assert.deepEqual(
    [0, 1].map((j) => jumps(7, j).map((p) => [p.x, Math.round(p.delta)])),
    [[[250000, 145]], [[500000, 290]]],
  );
  assert.equal(taxes(300000, 7, 0).ins, 0);
});
test("CT matches the official schedule at the upper end of each step", () => {
  // Wage, exemption, add-back, recapture, credit, as printed in CT-1040 TCS.
  const rows = [
    [
      [15000, 15000, 0, 0, 0.75],
      [20300, 15000, 0, 0, 0.6],
      [25000, 15000, 0, 0, 0.35],
      [40000, 5000, 0, 0, 0.1],
      [61500, 0, 25, 0, 0.07],
      [101500, 0, 225, 0, 0],
      [110000, 0, 250, 25, 0],
      [200000, 0, 250, 250, 0],
      [250000, 0, 250, 1150, 0],
      [345000, 0, 250, 2860, 0],
      [500000, 0, 250, 2950, 0],
      [540000, 0, 250, 3350, 0],
      [2000000, 0, 250, 3400, 0],
    ],
    [
      [24000, 24000, 0, 0, 0.75],
      [40000, 24000, 0, 0, 0.35],
      [60000, 12000, 0, 0, 0.1],
      [105500, 0, 50, 0, 0],
      [300000, 0, 500, 450, 0],
      [500000, 0, 500, 2300, 0],
      [690000, 0, 500, 5720, 0],
      [1000000, 0, 500, 5900, 0],
      [1080000, 0, 500, 6700, 0],
      [2000000, 0, 500, 6800, 0],
    ],
  ];
  const initial = (x, j) => {
    const n = 1 + j;
    const table = [
      [500000, 31250, 0.0699],
      [250000, 14000, 0.069],
      [200000, 10750, 0.065],
      [100000, 4750, 0.06],
      [50000, 2000, 0.055],
      [10000, 200, 0.045],
      [0, 0, 0.02],
    ];
    const [from, base, share] = table.find(([from]) => x >= from * n);
    return base * n + share * (x - from * n);
  };
  for (const j of [0, 1])
    for (const [w, exemption, addBack, recapture, credit] of rows[j]) {
      near(
        taxes(w, 8, j).local,
        (initial(w - exemption, j) + addBack + recapture) * (1 - credit),
      );
    }
  near(taxes(300000, 8, 0).ins, 922.5);
  assert.equal(jumps(8, 0).length + jumps(8, 1).length, 0);
});
