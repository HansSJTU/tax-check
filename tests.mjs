import test from "node:test";
import assert from "node:assert/strict";
import {
  taxes,
  rate,
  marginalSegment,
  jumps,
  vertices,
  LIMIT,
  saltEnd,
  regions,
  untaxed,
  zones,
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
  for (let r = 0; r < m.length; r++)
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
        const opts = { split, salt };
        for (let r = 0; r < regions.length; r++) {
          const v = vertices(j, opts, r),
            steps = jumps(r, j, opts);
          let t = 0;
          near(taxes(0, r, j, opts).total, 0);
          for (let i = 1; i < v.length; i++) {
            const lo = v[i - 1],
              hi = v[i],
              [, , start, end] = marginalSegment(lo, hi, r, j, opts);
            t += (hi - lo) * ((start + end) / 2);
            near(
              t + steps.reduce((a, p) => a + (hi > p.x ? p.delta : 0), 0),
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

test("CT interior rates and trapezoid areas match both filing statuses", () => {
  for (const j of [0, 1]) {
    for (const split of [0, 37, 50]) {
      for (const salt of [true, false]) {
        const opts = { split, salt };
        const xs = vertices(j, opts);
        for (let i = 1; i < xs.length; i++) {
          const lo = xs[i - 1],
            hi = xs[i];
          const [, , start, end] = marginalSegment(lo, hi, 8, j, opts);
          for (const fraction of [0.25, 0.5, 0.75]) {
            const w = lo + (hi - lo) * fraction;
            const value = start + (end - start) * fraction;
            near(value, rate(w, 8, j, opts), 0.000002);
            near(
              (w - lo) * ((start + value) / 2),
              taxes(w, 8, j, opts).total - taxes(lo, 8, j, opts).total,
              0.01,
            );
          }
        }
      }
    }
  }
});

const at = (name) => {
  const r = regions.findIndex(([label]) => label.split(" ")[0] === name);
  assert.ok(r >= 0, name);
  return r;
};
test("every region is listed once and untaxed states owe no income tax", () => {
  assert.equal(regions.length, 53);
  assert.equal(new Set(regions.map(([name]) => name)).size, 53);
  assert.deepEqual(
    zones.flatMap(([, members]) => members).sort((a, b) => a - b),
    regions.map((_, r) => r),
  );
  assert.deepEqual(untaxed.map((r) => regions[r][0]).sort(), [
    "AK",
    "FL",
    "NH",
    "NV",
    "SD",
    "TN",
    "TX",
    "WA",
    "WY",
  ]);
  for (const r of untaxed)
    for (const j of [0, 1]) assert.equal(taxes(1000000, r, j).local, 0);
});
// Worked by hand from the 2026 tables with the federal standard deduction.
// Federal tax is 13,170 on $100,000 single and 26,340 on $200,000 joint.
const plain = { split: 50, salt: false };
test("state income tax for a single filer earning $100,000", () => {
  near(taxes(100000, 0, 0, plain).federal, 13170);
  const expected = {
    AL: 10 + 100 + 79830 * 0.05,
    AZ: 83900 * 0.025,
    CO: 83900 * 0.044,
    DE: 66 + 195 + 480 + 260 + 1942.5 + 36750 * 0.066 - 110,
    DC: 400 + 1800 + 1300 + 25000 * 0.085,
    GA: 85000 * 0.0499,
    HI: 134.4 + 153.6 + 264 + 307.2 + 816 + 864 + 42856 * 0.076,
    ID: 78962 * 0.053,
    IN: 99000 * 0.0497,
    IA: 83900 * 0.038 - 40,
    KS: 1196 + 64235 * 0.0558,
    KY: 96640 * 0.035,
    LA: 87162 * 0.03,
    ME: 1589.2 + 2527.875 + 14150 * 0.0715,
    MD: 90 + 90400 * 0.0475 + 93400 * 0.032,
    MI: 94100 * 0.0425,
    MN: 1782.085 + 51390 * 0.068,
    MS: 81700 * 0.04,
    MO: 262.86 + (100000 - 16100 - 13170 * 0.15 - 9436) * 0.047,
    MT: 2232.5 + 36400 * 0.0565,
    NE: 101.598 + 724.113 + 66390 * 0.0455 - 176,
    NM: 82.5 + 352 + 731 + 1551 + 17400 * 0.049,
    NC: 87250 * 0.0399,
    ND: 34325 * 0.0195,
    OH: 332 + 72050 * 0.0275,
    OK: 28.75 + 80.5 + 85450 * 0.045,
    OR: 216.125 + 462.375 + 76940 * 0.0875 - 263,
    PA: 3070,
    RI: 3076.875 + 1500 * 0.0475,
    SC: 597 + 70000 * 0.0521,
    UT: 4450,
    VT: 1700.125 + 36000 * 0.066,
    VA: 720 + 73320 * 0.0575,
    WV: 211 + 421.5 + 474 + 844 + 38000 * 0.0458,
    WI: 528.85 + 1620.96 + (99300 - (13960 * 36453) / 116333 - 51950) * 0.053,
  };
  for (const [name, tax] of Object.entries(expected))
    near(taxes(100000, at(name), 0, plain).local, tax, 0.01);
  // $287.30 of low brackets has been withdrawn by this point.
  near(
    taxes(150000, at("AR"), 0).local,
    112 + 144 + 353.6 + (147530 - 26400) * 0.037 + 287.3 - 29,
    0.01,
  );
  near(taxes(50000, at("UT"), 0).local, 2225 - (966 - 31304 * 0.013), 0.01);
  assert.equal(Object.keys(expected).length + 1 + untaxed.length + 8, 53);
});
test("joint filers use separate brackets only where the state allows it", () => {
  const joint = (name, split = 50) =>
    taxes(200000, at(name), 1, { split, salt: false }).local;
  const single = (name) => taxes(100000, at(name), 0, plain).local;
  for (const name of ["AR", "DE", "KY", "DC", "MS"])
    near(joint(name), 2 * single(name), 0.01);
  // The federal tax deduction ends above $125,000 of joint income.
  near(joint("MO"), 2 * (262.86 + 74464 * 0.047), 0.01);
  near(joint("MN"), 2 * single("MN"), 0.01);
  near(joint("ND"), 85000 * 0.0195 - 312, 0.01);
  near(joint("ME"), 3181.3 + 5055.75 + 28250 * 0.0715, 0.01);
  near(joint("RI"), 3076.875 + 85050 * 0.0475, 0.01);
  near(joint("AL"), 220 + 159660 * 0.05, 0.01);
  assert.ok(joint("DE", 100) > joint("DE") + 1000);
  near(joint("PA", 100), joint("PA"));
});
test("state cliffs appear as one-off increases", () => {
  const list = (name, j = 0) =>
    jumps(at(name), j, plain).map(({ x, delta }) => [
      Math.round(x),
      Math.round(delta * 100) / 100,
    ]);
  assert.deepEqual(list("CO"), [[300000, 664.4]]);
  assert.deepEqual(list("CO", 1), [[300000, 1328.8]]);
  assert.deepEqual(list("OH"), [
    [28450, 332],
    [40000, 6.88],
    [80000, 6.88],
    [500000, 52.25],
  ]);
  assert.deepEqual(list("MD")[0], [100000, 127.2]);
  assert.deepEqual(list("RI")[0], [261000, 197.07]);
  assert.equal(list("RI").length, 5);
  for (let r = 0; r < regions.length; r++)
    for (const j of [0, 1])
      for (const salt of [true, false])
        for (const p of jumps(r, j, { salt })) assert.ok(p.delta > 0);
});
test("employee payroll contributions stop at each state's wage cap", () => {
  const expected = {
    AK: 271,
    CO: 811.8,
    DE: 738,
    HI: 390,
    ME: 922.5,
    MN: 814,
    OR: 1307,
    PA: 140,
    RI: 1100,
    VT: 220,
    TX: 0,
  };
  for (const [name, ins] of Object.entries(expected)) {
    near(taxes(200000, at(name), 0).ins, ins);
    near(taxes(200000, at(name), 1, { split: 100 }).ins, ins);
  }
  near(taxes(200000, at("CO"), 1).ins, 880);
});

// Exercise the actual chart handlers without adding a browser dependency to CI.
async function loadChart(t, hash) {
  const nodes = new Map();
  function element() {
    return {
      children: [],
      style: { setProperty() {} },
      classList: { add() {}, remove() {}, toggle() {} },
      querySelector: element,
      querySelectorAll: () => [],
      append(...items) {
        this.children.push(...items);
      },
      setAttribute(name, value) {
        this[name] = String(value);
      },
      addEventListener() {},
      focus() {},
      insertAdjacentHTML() {},
      showModal() {},
    };
  }
  const get = (id) => {
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  };
  Object.assign(get("plot"), { clientWidth: 1070, clientHeight: 1095 });
  const globals = {
    document: { ...element(), getElementById: get, createElement: element },
    location: { hash, origin: "https://example.org", pathname: "/" },
    addEventListener() {},
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class {
      observe() {}
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  t.mock.method(globalThis, "setTimeout", () => {});
  await import(`./public/app.mjs?${hash.slice(1)}`);
  return get;
}

test("IL joint jump at the right edge expands the plot and share link", async (t) => {
  const get = await loadChart(t, "#mode=1&mask=128&domain=500000&w=500000");
  const button = get("events").children[0].children[0];
  assert.equal(button.textContent, "+$290");
  button.onclick();
  assert.equal(get("plot")["aria-valuenow"], "500001");
  assert.equal(get("plot")["aria-valuemax"], "1000000");
  assert.equal(get("eventDetail").hidden, false);
  get("share").onclick();
  const plan = new URLSearchParams(
    new URL(get("shareUrl").value).hash.slice(1),
  );
  assert.equal(plan.get("w"), "500001");
  assert.equal(plan.get("domain"), "1000000");
  assert.equal(plan.get("area"), "15");
});

test("CT marginal curve and partial fill follow the changing credit", async (t) => {
  const get = await loadChart(t, "#mask=256&domain=500000&w=62500");
  // At this plot size, $500 = 1 horizontal pixel and 0.1% = 1 vertical pixel.
  const x = (w) => 47 + w / 500;
  const y = (v) => 1059 - 1000 * v;
  const start = 0.30685,
    mid = 0.31285,
    end = 0.31885;
  const line = get("lines").innerHTML.split('data-curve="8"')[1];
  const fill = get("areaFill").innerHTML;
  const point = (w, v) => `${x(w).toFixed(2)} ${y(v).toFixed(2)}`;
  assert.ok(line.includes(`${point(60000, start)}L${point(65000, end)}`));
  assert.ok(fill.includes(`${point(60000, start)}L${point(62500, mid)}`));
  near(
    (2500 * (start + mid)) / 2,
    taxes(62500, 8, 0).total - taxes(60000, 8, 0).total,
  );
});

test("links hold all 53 regions and the picker adds and removes them", async (t) => {
  const last = regions.length - 1;
  const get = await loadChart(t, `#mask=${2n ** BigInt(last)}&w=100000`);
  const curves = () =>
    [...get("lines").innerHTML.matchAll(/data-curve="(\d+)"/g)].map(
      ([, key]) => +key,
    );
  assert.deepEqual([...new Set(curves())], [last]);
  assert.ok(get("choices").innerHTML.includes(regions[last][0]));
  assert.ok(!get("choices").innerHTML.includes("NYC"));
  const mask = () => {
    get("share").onclick();
    const url = new URL(get("shareUrl").value);
    return BigInt(new URLSearchParams(url.hash.slice(1)).get("mask"));
  };
  get("search").value = "";
  get("pickAll").onclick();
  assert.equal(mask(), 2n ** 53n - 1n);
  get("search").value = "texas";
  get("search").oninput();
  assert.equal(get("places").innerHTML.match(/type="checkbox"/g).length, 1);
  get("places").onchange({ target: { dataset: { r: String(at("TX")) } } });
  assert.equal(mask(), 2n ** 53n - 1n - 2n ** BigInt(at("TX")));
  get("pickNone").onclick();
  assert.equal(mask(), 0n);
  assert.equal(get("empty").hidden, false);
  get("pickUntaxed").onclick();
  assert.equal(
    mask(),
    untaxed.reduce((sum, r) => sum + 2n ** BigInt(r), 0n),
  );
});
