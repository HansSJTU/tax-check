import test from "node:test";
import assert from "node:assert/strict";
import { taxes, rate, jumps, vertices, LIMIT, saltEnd } from "./public/tax.mjs";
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
  ];
  for (let r = 0; r < 6; r++)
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
        for (let r = 0; r < 6; r++) {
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
          for (const r of [0, 1, 2, 3, 4, 5])
            for (const x of [w, w + 1]) {
              const parts = Object.values(breakdown(x, r, j, opts)).reduce(
                (a, b) => a + b,
                0,
              );
              near(parts, rate(x, r, j, opts), 0.000002);
            }
      }
});
