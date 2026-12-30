// 2026 rules for wage earners without dependents, as data. tax.mjs applies them.
//
// Every [single, joint] pair may be written once:
//   both(x)  the same for both statuses
//   each(x)  doubled on a joint return
// A curve is a number, { ramp: [[wage, amount], ...] } joined by straight lines,
// or { steps: [[last wage, amount], ...], rest } which drops at each step.
const both = (x) => [x, x];
const each = (x) => [x, 2 * x];
const flat = (rate) => both([[0, rate]]);
const twice = (table) => [table, table.map(([x, rate]) => [2 * x, rate])];
const ramp = (...points) => ({ ramp: points });
const steps = (list, note, rest = 0) => ({ steps: list, rest, note });

const FEDERAL = 16100;
const SS_CAP = 184500;

const exemptionNote = (name, state) => ({
  name: `${name} 免税额递减`,
  reason: `${state}按收入分档减少个人免税额。`,
});
const RI_NOTE = {
  name: "RI 扣除额递减",
  reason: "罗得岛州收入超过 $261,000 后，每 $7,450 取消 20% 的扣除和免税额。",
};
const OR_NOTE = {
  name: "OR 扣除额递减",
  reason: "俄勒冈州按收入分档减少可扣除的联邦税和免税抵免。",
};
const MO_NOTE = {
  name: "MO 联邦税扣除递减",
  reason: "密苏里州按收入分档降低可扣除的联邦税比例。",
};

const riDeduction = (amount) =>
  steps(
    [1, 0.8, 0.6, 0.4, 0.2].map((share, i) => [
      261000 + 7450 * i,
      amount * share,
    ]),
    RI_NOTE,
  );
const orFederalCap = (n) =>
  steps(
    [8750, 7000, 5250, 3500, 1750].map((cap, i) => [
      (125000 + 5000 * i) * n,
      cap,
    ]),
    OR_NOTE,
  );
const ohExemption = (n) =>
  steps(
    [
      [40000, 2400 * n],
      [80000, 2150 * n],
      [500000, 1900 * n],
    ],
    exemptionNote("OH", "俄亥俄州"),
  );
const coDeduction = (n) =>
  steps(
    [[300000, FEDERAL * n]],
    {
      name: "CO 扣除额上限",
      reason: "科罗拉多州收入达到 $300,000 后，标准扣除大部分需加回。",
    },
    1000 * n,
  );

// Shared links store regions by position, so new entries go at the end.
//   english  only for search
//   table    brackets as [taxable income, percent]
//   deduct   curves taken off wages before the brackets
//   credit   curves taken off the tax, never below zero
//   lump     tax due at once when taxable income passes a level
//   federal  deduction for federal income tax: share and cap curves
//   couple   how a joint return can use two sets of brackets
//   county   local income tax on the same taxable income, percent
//   pay      employee payroll contributions as [percent, wage cap]
export const states = [
  {
    name: "AL",
    english: "Alabama",
    label: "亚拉巴马州",
    zone: "南部",
    table: twice([
      [0, 2],
      [500, 4],
      [3000, 5],
    ]),
    deduct: [
      each(1500),
      // The official chart moves $500 at a time. These lines meet each step.
      [ramp([26000, 3000], [36000, 2500]), ramp([26000, 8500], [36000, 5000])],
    ],
    federal: { share: both(1), cap: both(Infinity) },
  },
  {
    name: "AK",
    english: "Alaska",
    label: "阿拉斯加州",
    zone: "西部",
    pay: [[0.5, 54200]],
  },
  {
    name: "AZ",
    english: "Arizona",
    label: "亚利桑那州",
    zone: "西部",
    table: flat(2.5),
    deduct: [each(FEDERAL)],
  },
  {
    name: "AR",
    english: "Arkansas",
    label: "阿肯色州",
    zone: "南部",
    // Above $94,700 the low brackets are withdrawn, $287.30 in all. The official
    // adjustment moves $10 per $100. The extra rate spreads it evenly.
    table: both([
      [0, 0],
      [5600, 2],
      [11200, 3],
      [16000, 3.4],
      [26400, 3.7],
      [94700, 3.7 + 28.73 / 3],
      [97700, 3.7],
    ]),
    deduct: [each(2470)],
    credit: [each(29)],
    couple: "own",
  },
  {
    name: "CO",
    english: "Colorado",
    label: "科罗拉多州",
    zone: "西部",
    table: flat(4.4),
    deduct: [[coDeduction(1), coDeduction(2)]],
    pay: [[0.44, SS_CAP]],
  },
  {
    name: "DE",
    english: "Delaware",
    label: "特拉华州",
    zone: "南部",
    table: both([
      [0, 0],
      [2000, 2.2],
      [5000, 3.9],
      [10000, 4.8],
      [20000, 5.2],
      [25000, 5.55],
      [60000, 6.6],
    ]),
    deduct: [each(3250)],
    credit: [each(110)],
    couple: "own",
    pay: [[0.4, SS_CAP]],
  },
  {
    name: "DC",
    english: "Washington DC",
    label: "华盛顿哥伦比亚特区",
    zone: "南部",
    table: both([
      [0, 4],
      [10000, 6],
      [40000, 6.5],
      [60000, 8.5],
      [250000, 9.25],
      [500000, 9.75],
      [1000000, 10.75],
    ]),
    deduct: [each(15000)],
    couple: "pool",
  },
  { name: "FL", english: "Florida", label: "佛罗里达州", zone: "南部" },
  {
    name: "GA",
    english: "Georgia",
    label: "佐治亚州",
    zone: "南部",
    table: flat(4.99),
    deduct: [each(15000)],
  },
  {
    name: "HI",
    english: "Hawaii",
    label: "夏威夷州",
    zone: "西部",
    table: twice([
      [0, 1.4],
      [9600, 3.2],
      [14400, 5.5],
      [19200, 6.4],
      [24000, 6.8],
      [36000, 7.2],
      [48000, 7.6],
      [125000, 7.9],
      [175000, 8.25],
      [225000, 9],
      [275000, 10],
      [325000, 11],
    ]),
    deduct: [each(8000 + 1144)],
    // At most $7.50 a week.
    pay: [[0.5, 78000]],
  },
  {
    name: "ID",
    english: "Idaho",
    label: "爱达荷州",
    zone: "西部",
    table: twice([
      [0, 0],
      [4938, 5.3],
    ]),
    deduct: [each(FEDERAL)],
  },
  {
    name: "IN (Indianapolis)",
    english: "Indiana",
    label: "印第安纳州",
    zone: "中西部",
    table: flat(2.95),
    deduct: [each(1000)],
    county: 2.02,
  },
  {
    name: "IA",
    english: "Iowa",
    label: "艾奥瓦州",
    zone: "中西部",
    table: flat(3.8),
    deduct: [each(FEDERAL)],
    credit: [each(40)],
  },
  {
    name: "KS",
    english: "Kansas",
    label: "堪萨斯州",
    zone: "中西部",
    table: twice([
      [0, 5.2],
      [23000, 5.58],
    ]),
    deduct: [each(9160), [3605, 8240]],
  },
  {
    name: "KY",
    english: "Kentucky",
    label: "肯塔基州",
    zone: "南部",
    table: flat(3.5),
    deduct: [both(3360)],
    couple: "own",
  },
  {
    name: "LA",
    english: "Louisiana",
    label: "路易斯安那州",
    zone: "南部",
    table: flat(3),
    deduct: [each(12838)],
  },
  {
    name: "ME",
    english: "Maine",
    label: "缅因州",
    zone: "东北部",
    table: [
      [
        [0, 5.8],
        [27400, 6.75],
        [64850, 7.15],
        [1000000, 9.15],
      ],
      [
        [0, 5.8],
        [54850, 6.75],
        [129750, 7.15],
        [1500000, 9.15],
      ],
    ],
    deduct: [
      [ramp([102250, 15700], [177250, 0]), ramp([204550, 31400], [354550, 0])],
      [ramp([341000, 5300], [466000, 0]), ramp([409150, 10600], [534150, 0])],
    ],
    pay: [[0.5, SS_CAP]],
  },
  {
    name: "MD (Baltimore)",
    english: "Maryland",
    label: "马里兰州",
    zone: "南部",
    table: [
      [
        [0, 2],
        [1000, 3],
        [2000, 4],
        [3000, 4.75],
        [100000, 5],
        [125000, 5.25],
        [150000, 5.5],
        [250000, 5.75],
        [500000, 6.25],
        [1000000, 6.5],
      ],
      [
        [0, 2],
        [1000, 3],
        [2000, 4],
        [3000, 4.75],
        [150000, 5],
        [175000, 5.25],
        [225000, 5.5],
        [300000, 5.75],
        [600000, 6.25],
        [1200000, 6.5],
      ],
    ],
    deduct: [
      [3400, 6850],
      [
        steps(
          [
            [100000, 3200],
            [125000, 1600],
            [150000, 800],
          ],
          exemptionNote("MD", "马里兰州"),
        ),
        steps(
          [
            [150000, 6400],
            [175000, 3200],
            [200000, 1600],
          ],
          exemptionNote("MD", "马里兰州"),
        ),
      ],
    ],
    county: 3.2,
  },
  {
    name: "MI",
    english: "Michigan",
    label: "密歇根州",
    zone: "中西部",
    table: flat(4.25),
    deduct: [each(5900)],
  },
  {
    name: "MN",
    english: "Minnesota",
    label: "明尼苏达州",
    zone: "中西部",
    table: [
      [
        [0, 5.35],
        [33310, 6.8],
        [109430, 7.85],
        [203150, 9.85],
      ],
      [
        [0, 5.35],
        [48700, 6.8],
        [193480, 7.85],
        [337930, 9.85],
      ],
    ],
    // Cut by 3% of income over $244,400 and 10% over $337,800, at most 80%.
    deduct: [
      [
        ramp([244400, 15300], [337800, 12498], [432180, 3060]),
        ramp([244400, 30600], [337800, 27798], [554580, 6120]),
      ],
    ],
    couple: { less: 15300, cap: Infinity },
    pay: [[0.44, 185000]],
  },
  {
    name: "MS",
    english: "Mississippi",
    label: "密西西比州",
    zone: "南部",
    table: both([
      [0, 0],
      [10000, 4],
    ]),
    deduct: [each(2300 + 6000)],
    couple: "pool",
  },
  {
    name: "MO",
    english: "Missouri",
    label: "密苏里州",
    zone: "中西部",
    table: both([
      [0, 0],
      [1348, 2],
      [2696, 2.5],
      [4044, 3],
      [5392, 3.5],
      [6740, 4],
      [8088, 4.5],
      [9436, 4.7],
    ]),
    deduct: [each(FEDERAL)],
    federal: {
      share: both(
        steps(
          [
            [25000, 0.35],
            [50000, 0.25],
            [100000, 0.15],
            [125000, 0.05],
          ],
          MO_NOTE,
        ),
      ),
      cap: each(5000),
    },
    couple: "ratio",
  },
  {
    name: "MT",
    english: "Montana",
    label: "蒙大拿州",
    zone: "西部",
    table: twice([
      [0, 4.7],
      [47500, 5.65],
    ]),
    deduct: [each(FEDERAL)],
  },
  {
    name: "NE",
    english: "Nebraska",
    label: "内布拉斯加州",
    zone: "中西部",
    table: [
      [
        [0, 2.46],
        [4130, 3.51],
        [24760, 4.55],
      ],
      [
        [0, 2.46],
        [8250, 3.51],
        [49530, 4.55],
      ],
    ],
    deduct: [each(8850)],
    credit: [each(176)],
  },
  { name: "NV", english: "Nevada", label: "内华达州", zone: "西部" },
  {
    name: "NH",
    english: "New Hampshire",
    label: "新罕布什尔州",
    zone: "东北部",
  },
  {
    name: "NM",
    english: "New Mexico",
    label: "新墨西哥州",
    zone: "西部",
    table: [
      [
        [0, 1.5],
        [5500, 3.2],
        [16500, 4.3],
        [33500, 4.7],
        [66500, 4.9],
        [210000, 5.9],
      ],
      [
        [0, 1.5],
        [8000, 3.2],
        [25000, 4.3],
        [50000, 4.7],
        [100000, 4.9],
        [315000, 5.9],
      ],
    ],
    deduct: [each(FEDERAL)],
  },
  {
    name: "NC",
    english: "North Carolina",
    label: "北卡罗来纳州",
    zone: "南部",
    table: flat(3.99),
    deduct: [each(12750)],
  },
  {
    name: "ND",
    english: "North Dakota",
    label: "北达科他州",
    zone: "中西部",
    table: [
      [
        [0, 0],
        [49575, 1.95],
        [250400, 2.5],
      ],
      [
        [0, 0],
        [82800, 1.95],
        [304850, 2.5],
      ],
    ],
    deduct: [each(FEDERAL)],
    couple: { less: FEDERAL, cap: 312 },
  },
  {
    name: "OH",
    english: "Ohio",
    label: "俄亥俄州",
    zone: "中西部",
    table: both([
      [0, 0],
      [26050, 2.75],
    ]),
    deduct: [[ohExemption(1), ohExemption(2)]],
    lump: {
      over: 26050,
      tax: 332,
      note: {
        name: "OH 起征点",
        reason: "俄亥俄州应税收入超过 $26,050 后，先计 $332 的基础税额。",
      },
    },
  },
  {
    name: "OK",
    english: "Oklahoma",
    label: "俄克拉何马州",
    zone: "南部",
    table: twice([
      [0, 0],
      [3750, 2.5],
      [4900, 3.5],
      [7200, 4.5],
    ]),
    deduct: [each(6350 + 1000)],
  },
  {
    name: "OR",
    english: "Oregon",
    label: "俄勒冈州",
    zone: "西部",
    table: twice([
      [0, 4.75],
      [4550, 6.75],
      [11400, 8.75],
      [125000, 9.9],
    ]),
    deduct: [each(2910)],
    credit: [
      [steps([[100000, 263]], OR_NOTE), steps([[200000, 526]], OR_NOTE)],
    ],
    federal: { share: both(1), cap: [orFederalCap(1), orFederalCap(2)] },
    pay: [
      [0.6, SS_CAP],
      [0.1, Infinity],
    ],
  },
  {
    name: "PA",
    english: "Pennsylvania",
    label: "宾夕法尼亚州",
    zone: "东北部",
    table: flat(3.07),
    pay: [[0.07, Infinity]],
  },
  {
    name: "RI",
    english: "Rhode Island",
    label: "罗得岛州",
    zone: "东北部",
    table: both([
      [0, 3.75],
      [82050, 4.75],
      [186450, 5.99],
    ]),
    deduct: [[riDeduction(11200 + 5250), riDeduction(22400 + 10500)]],
    pay: [[1.1, 100000]],
  },
  {
    name: "SC",
    english: "South Carolina",
    label: "南卡罗来纳州",
    zone: "南部",
    table: both([
      [0, 1.99],
      [30000, 5.21],
    ]),
    deduct: [
      [ramp([40000, 15000], [95000, 0]), ramp([80000, 30000], [190000, 0])],
    ],
  },
  { name: "SD", english: "South Dakota", label: "南达科他州", zone: "中西部" },
  { name: "TN", english: "Tennessee", label: "田纳西州", zone: "南部" },
  { name: "TX", english: "Texas", label: "得克萨斯州", zone: "南部" },
  {
    name: "UT",
    english: "Utah",
    label: "犹他州",
    zone: "西部",
    table: flat(4.45),
    // 6% of the federal standard deduction, less 1.3% of income over the start.
    credit: [
      [
        ramp([18696, 966], [18696 + 966 / 0.013, 0]),
        ramp([37392, 1932], [37392 + 1932 / 0.013, 0]),
      ],
    ],
  },
  {
    name: "VT",
    english: "Vermont",
    label: "佛蒙特州",
    zone: "东北部",
    table: [
      [
        [0, 3.35],
        [50750, 6.6],
        [122850, 7.6],
        [256300, 8.75],
      ],
      [
        [0, 3.35],
        [84700, 6.6],
        [204750, 7.6],
        [312050, 8.75],
      ],
    ],
    // The 3%-of-income minimum above $150,000 never exceeds this tax on wages.
    deduct: [each(7850 + 5400)],
    pay: [[0.11, Infinity]],
  },
  {
    name: "VA",
    english: "Virginia",
    label: "弗吉尼亚州",
    zone: "南部",
    table: both([
      [0, 2],
      [3000, 3],
      [5000, 5],
      [17000, 5.75],
    ]),
    deduct: [each(8750 + 930)],
  },
  {
    name: "WV",
    english: "West Virginia",
    label: "西弗吉尼亚州",
    zone: "南部",
    table: both([
      [0, 2.11],
      [10000, 2.81],
      [25000, 3.16],
      [40000, 4.22],
      [60000, 4.58],
    ]),
    deduct: [each(2000)],
  },
  {
    name: "WI",
    english: "Wisconsin",
    label: "威斯康星州",
    zone: "中西部",
    table: [
      [
        [0, 3.5],
        [15110, 4.4],
        [51950, 5.3],
        [332720, 7.65],
      ],
      [
        [0, 3.5],
        [20150, 4.4],
        [69260, 5.3],
        [443630, 7.65],
      ],
    ],
    deduct: [
      each(700),
      [ramp([20120, 13960], [136453, 0]), ramp([29040, 25840], [159690, 0])],
    ],
  },
  { name: "WY", english: "Wyoming", label: "怀俄明州", zone: "西部" },
];
