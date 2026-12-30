import {
  LIMIT,
  regions,
  zones,
  untaxed,
  taxes,
  rate,
  marginalSegment,
  jumps,
  breakdown,
  vertices,
  saltEnd,
} from "./tax.mjs";
const $ = (id) => document.getElementById(id);
const icons = {
  book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4.5 21v-1a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v1",
  users:
    "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1m1-17q6 4 0 8m1 3q4 1 4 6",
  compare: "M3 7h17l-4-4M21 17H4l4 4",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  pen: "M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z M15 5l4 4",
  settings:
    "M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  right: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  close: "M6 6l12 12M6 18 18 6",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  plus: "M12 5v14M5 12h14",
  pointer: "m4 3 6 17 2-7 7-3Z M13 13l7 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  activity: "M2 12h5l3-9 4 18 3-9h5",
  github:
    "M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22",
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
document
  .querySelectorAll("[data-i]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.i)));
document
  .querySelectorAll("[data-open]")
  .forEach((el) => (el.onclick = () => $(el.dataset.open).showModal()));
document
  .querySelectorAll(".close")
  .forEach((el) => (el.onclick = () => el.closest("dialog").close()));
document.querySelectorAll("dialog").forEach(
  (d) =>
    (d.onclick = (e) => {
      const box = d.getBoundingClientRect();
      if (
        e.target === d &&
        (e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom)
      )
        d.close();
    }),
);
document.querySelectorAll(".links a").forEach((a) => {
  a.target = "_blank";
  a.rel = "noopener";
});
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const pct = (n) => (n * 100 + 1e-9).toFixed(2) + "%";
const compact = (n) =>
  n >= 1e6
    ? "$" + +(n / 1e6).toFixed(2) + "M"
    : n
      ? "$" + +(n / 1000).toFixed(1) + "K"
      : "$0";
const tag = (r) => regions[r][0].replace(/ (\(.+\))/, " <small>$1</small>");
const dot = (r) => `<span class="dot" style="--c:${regions[r][2]}"></span>`;
const status = (j) => (j ? "合报" : "单身");
// Whole-dollar annual figures should add back to gross pay, even at 50 cents.
const annualNet = (w, t) => w - Math.round(t.total);
// One bit per region. There are more regions than a 32-bit number has bits.
const bit = (r) => 1n << BigInt(r);
const allRegions = bit(regions.length) - 1n;
const listed = [...regions.keys()].sort((a, b) =>
  regions[a][0].localeCompare(regions[b][0], "en"),
);
const nyc = regions.findIndex(([name]) => name === "NYC");
const defaults = {
  w: LIMIT,
  split: 50,
  mode: 0,
  metric: 0,
  domain: LIMIT,
  period: 1,
  salt: true,
  cares: true,
  mask: bit(nyc),
  view: 0,
  area: 2 * nyc,
};
const s = { ...defaults };
function readLink() {
  Object.assign(s, defaults);
  const params = new URLSearchParams(location.hash.slice(1));
  for (const key in s) {
    if (!params.has(key)) continue;
    const text = params.get(key);
    if (key === "mask") {
      if (/^\d{1,20}$/.test(text) && BigInt(text) <= allRegions)
        s.mask = BigInt(text);
      continue;
    }
    const v = Number(text);
    const valid = {
      mode: [0, 1, 2],
      metric: [0, 1, 2],
      view: [0, 1, 2],
      domain: [500000, 1000000, LIMIT],
      period: [1, 12],
      salt: [0, 1],
      cares: [0, 1],
    }[key];
    if (
      valid
        ? valid.includes(v)
        : Number.isInteger(v) &&
          v >= 0 &&
          v <=
            {
              w: LIMIT,
              split: 100,
              area: 2 * regions.length - 1,
            }[key]
    )
      s[key] = typeof s[key] === "boolean" ? !!v : v;
  }
  fit();
}
const fit = () => {
  if (s.w > s.domain) s.domain = s.w > 1e6 ? LIMIT : 1e6;
};
const stateHash = () => {
  const q = new URLSearchParams();
  for (const key in s)
    q.set(key, typeof s[key] === "boolean" ? Number(s[key]) : s[key]);
  return "#" + q;
};
// Keep the address in step with the plan so a refresh or bookmark restores it.
let saveTimer;
function saveLink() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const hash = Object.keys(s).some((key) => s[key] !== defaults[key])
      ? stateHash()
      : "";
    if (hash !== location.hash)
      history.replaceState(
        null,
        "",
        location.pathname + location.search + hash,
      );
  }, 250);
}
readLink();
const count = () => listed.filter(chosen).length;
// Longer selections show this many cards until unfolded.
const FOLD = 9;
let unfolded = false;
const modes = () => (s.mode === 2 ? [0, 1] : [s.mode]);
const chosen = (r) => !!(s.mask & bit(r));
// NY recapture pushes the marginal rate past 100% in these regions.
const nySpike = () => [1, 2, 3].some(chosen);
let plans = [],
  chart,
  highlight = -1,
  preview = null;
function setWage(w, editing = false) {
  s.w = clamp(Math.round(w), 0, LIMIT);
  preview = null;
  setLock(false);
  clearEvent();
  const before = s.domain;
  fit();
  if (before !== s.domain) {
    render();
  } else update(s.w, editing);
}

function components(w, r, j) {
  const b = breakdown(w, r, j, s);
  return [
    b.federal + b.salt,
    b.state + b.recapture,
    b.municipal,
    b.social + b.medicare,
    b.insurance,
  ];
}
let locked = false,
  precise = false;
function areaOptions() {
  const enabled = plans.map(({ r, j }) => 2 * r + j);
  if (!enabled.includes(s.area))
    s.area =
      enabled.find((x) => Math.floor(x / 2) === Math.floor(s.area / 2)) ??
      enabled[0] ??
      0;
  $("areaPlan").innerHTML = plans
    .map(
      ({ r, j }) =>
        `<option value="${2 * r + j}">${regions[r][0]}${s.mode === 2 ? " · " + status(j) : ""}</option>`,
    )
    .join("");
  $("areaPlan").value = s.area;
  $("equation").hidden = s.metric !== 0;
}
$("areaPlan").onchange = (e) => {
  s.area = +e.target.value;
  update(s.w);
};
// Draw the same segments for the curve and the fill, clipping the last one
// at the selected wage before converting to screen coordinates.
function marginalPath(segments, w) {
  const { X, Y } = chart;
  let path = "",
    loss = "";
  for (const [lo, hi, start, end] of segments) {
    if (lo >= w) break;
    const stop = Math.min(hi, w),
      value = start + (end - start) * ((stop - lo) / (hi - lo)),
      x0 = X(lo).toFixed(2),
      x1 = X(stop).toFixed(2),
      y0 = Y(start).toFixed(2),
      line = start === end ? `H${x1}` : `L${x1} ${Y(value).toFixed(2)}`;
    path += (path ? "L" : "M") + `${x0} ${y0}${line}`;
    if (start > 1) loss += `M${x0} ${Y(1)}V${y0}${line}V${Y(1)}Z`;
  }
  return { path, loss };
}
function shadeArea(w) {
  if (s.metric !== 0 || !s.mask || !$("areaFill")) return;
  const r = Math.floor(s.area / 2),
    j = s.area % 2;
  const { left, X, Y, bottom } = chart;
  const t = taxes(w, r, j, s);
  const extra = jumps(r, j, s).reduce((a, p) => a + (w > p.x ? p.delta : 0), 0);
  // Round the continuous portion as a residual so the visible formula balances.
  const base = Math.round(t.total) - Math.round(extra);
  const cells = [
    ["曲线下面积", base],
    ["一次性增税", extra],
    ["总税费", t.total],
    ["Take-home", annualNet(w, t)],
  ];
  $("formula").innerHTML = cells
    .map(([k, v], i) => `<div><small>${k}</small><b>${money(v)}</b></div>`)
    .join("<i></i>");
  const x = X(w),
    y = Y(1);
  const { path, loss } = marginalPath(chart.segments[s.area] || [], w);
  const takeHomeLabel =
    x - left > 93
      ? `<text x="${left + 10}" y="${y + 21}" fill="#067056" font-size="12" font-weight="600">Take-home</text>`
      : "";
  // Clear the early steps, easing back toward the axis for narrow selections.
  const inset = Math.min(56, Math.max(15, (x - left) * 0.26));
  const taxX = Math.max(
    left + inset,
    bottom - Y(0.0765) < 22 ? X(40400) + 3 : left,
  );
  const taxLabel =
    x - taxX > 27
      ? `<text x="${taxX}" y="${bottom - 9}" fill="#3559a4" font-size="12" font-weight="600">Tax</text>`
      : "";
  $("areaFill").innerHTML = w
    ? `<path d="M${left} ${y}H${x}V${bottom}H${left}Z" fill="#def6ed"/><path d="${path}V${bottom}H${left}Z" fill="#e6edff"/><path d="${loss}" fill="#ffd2c7"/>${takeHomeLabel}${taxLabel}`
    : "";
}

function setLock(value) {
  locked = value;
  $("follow").classList.toggle("locked", value);
  $("follow").querySelector("span").textContent = value
    ? "已锁定 · 恢复跟随"
    : "悬停跟随 · 点击锁定";
}
const labelFor = (r, j) =>
  dot(r) + tag(r) + (s.mode === 2 ? " · " + status(j) : "");
// Tables follow the region list until a column heading is clicked.
const sorting = {};
function sorted(id, rows) {
  const { column, up } = sorting[id] ?? {};
  if (column)
    rows.sort(
      (a, b) => (a.keys[column - 1] - b.keys[column - 1]) * (up ? 1 : -1),
    );
  return rows.map((row) => row.html).join("");
}
for (const id of ["parts", "rows"]) {
  const heads = document.querySelectorAll(`table:has(#${id}) th`);
  heads.forEach((th, column) => {
    const btn = document.createElement("button");
    btn.className = "sort";
    btn.textContent = th.textContent;
    btn.title = column ? "点击排序" : "按地区排列";
    btn.onclick = () => {
      const now = sorting[id];
      // Highest first, then lowest first, then back to the region list.
      sorting[id] =
        !column || (now?.column === column && now.up)
          ? {}
          : { column, up: now?.column === column };
      heads.forEach((el, i) => {
        if (i && i === sorting[id].column)
          el.setAttribute(
            "aria-sort",
            sorting[id].up ? "ascending" : "descending",
          );
        else el.removeAttribute("aria-sort");
      });
      update(s.w);
    };
    th.replaceChildren(btn);
  });
}
const displayPct = (x) => (x * 100 + 1e-9).toFixed(precise ? 3 : 2) + "%";
function update(w, editing = false) {
  if (!editing) $("income").value = money(w).slice(1);
  $("income").style.width =
    Math.max(
      1,
      $("income").value.length -
        0.4 * ($("income").value.split(",").length - 1),
    ) + "ch";
  saveLink();
  $("range").value = w;
  $("range").setAttribute("aria-valuetext", money(w));
  $("range").style.setProperty("--fill", (w / LIMIT) * 100 + "%");
  $("shares").textContent = s.split + " / " + (100 - s.split);
  $("split").setAttribute("aria-valuetext", s.split + " / " + (100 - s.split));
  $("shares").title =
    money((w * s.split) / 100) + " + " + money((w * (100 - s.split)) / 100);
  $("at").textContent = money(w);
  $("plot").setAttribute("aria-valuenow", w);
  $("plot").setAttribute("aria-valuetext", money(w));
  const points = [];
  const rows = [],
    parts = [];
  for (const { r, j } of plans) {
    const t = taxes(w, r, j, s),
      m = rate(w, r, j, s);
    const net = s.period === 1 ? annualNet(w, t) : t.net;
    const v = s.metric === 0 ? m : s.metric === 1 ? t.avg : t.net;
    const val = $("val" + r + j);
    // A long selection is folded, so some regions only appear below.
    if (val)
      val.textContent = s.view
        ? s.view === 1
          ? money(net / s.period)
          : pct(t.avg)
        : s.metric === 2
          ? money(annualNet(w, t))
          : pct(v);
    points.push({ r, j, v, net });
    const start = '<tr data-r="' + r + '"><td>' + labelFor(r, j) + "</td>";
    if (!s.view) {
      const shares = components(w, r, j);
      parts.push({
        keys: [m, ...shares, t.total],
        html:
          start +
          "<td>" +
          displayPct(m) +
          "</td>" +
          shares
            .map((x) =>
              x ? "<td>" + displayPct(x) + "</td>" : '<td class="zero">—</td>',
            )
            .join("") +
          "<td>" +
          money(t.total) +
          "</td></tr>",
      });
    } else if (s.view === 2) {
      const keys = ["net", "avg", "total", "federal", "local", "fica", "ins"];
      rows.push({
        keys: keys.map((k) => t[k]),
        html:
          start +
          keys
            .map(
              (k) =>
                "<td>" +
                (k === "avg"
                  ? pct(t.avg)
                  : money((k === "net" ? net : t[k]) / s.period)) +
                "</td>",
            )
            .join("") +
          "</tr>",
      });
    }
  }
  if (s.view === 2) {
    $("rows").innerHTML = sorted("rows", rows);
    return;
  }
  if (s.view === 1) {
    if (!points.length) return;
    points.sort((a, b) => b.net - a.net);
    const first = points[0],
      last = points[points.length - 1];
    const gap = Math.round((first.net - last.net) / s.period);
    const who = ({ r, j }) => `<span>${labelFor(r, j)}</span>`;
    $("rank").innerHTML =
      '<div class="lead">' +
      (points.length === 1
        ? "税后收入 <b>" + money(first.net / s.period) + "</b>"
        : !gap
          ? "所选方案到手金额相同"
          : who(first) +
            "比" +
            who(last) +
            (s.period === 1 ? "每年" : "每月") +
            "多拿 <b>" +
            money(gap) +
            "</b>") +
      "</div>" +
      points
        .map(
          ({ r, j, net }) =>
            `<div class="rankrow"><span>${labelFor(r, j)}</span><div class="track"><div style="width:${w ? (net / w) * 100 : 0}%;background:${regions[r][2]}"></div></div><b>${money(net / s.period)}</b><small>${!gap ? "" : net === first.net ? "最高" : "−" + money((first.net - net) / s.period)}</small></div>`,
        )
        .join("");
    return;
  }
  $("parts").innerHTML = sorted("parts", parts);
  $("cursor").hidden = !s.mask;
  if (!chart) return;
  const { X, Y, top, bottom, left, right } = chart,
    x = X(w),
    label = money(w);
  shadeArea(w);
  const width = label.length * 7.6 + 16,
    cx = clamp(x, left + width / 2 - 10, right - width / 2 + 8);
  $("cursor").innerHTML =
    `<svg><path stroke="#33423e" stroke-dasharray="3 3" d="M${x} ${top}V${bottom}"/>
 ${points.map(({ r, v }) => `<circle cx="${x}" cy="${Y(v)}" r="${highlight === r ? 5 : 3.8}" fill="${regions[r][2]}" stroke="white" stroke-width="1.4" opacity="${highlight < 0 || r === highlight ? 1 : 0.1}"/>`).join("")}
 <text x="${cx}" y="${top - 10}" font-size="13" font-weight="580" fill="#34433f" text-anchor="middle">${label}</text></svg>`;
}
function clearEvent() {
  $("eventDetail").hidden = true;
  document
    .querySelectorAll(".event.on")
    .forEach((el) => el.classList.remove("on"));
}
const jumpName = ({ r, x, note }) =>
  note
    ? note.name
    : regions[r][0] === "IL"
      ? "IL 免税额取消"
      : x <= 20000
        ? "NJ 申报门槛"
        : "NY 税收优惠追回";
function jumpReason(list) {
  const reasons = [];
  const names = new Set(list.map(jumpName));
  if (names.has("NJ 申报门槛"))
    reasons.push("超过申报门槛后，新泽西州开始对全年应税收入计税。");
  if (names.has("NY 税收优惠追回"))
    reasons.push("纽约州一次性收回部分低税档优惠。");
  if (names.has("IL 免税额取消"))
    reasons.push("伊利诺伊州取消每人 $2,925 的免税额。");
  for (const reason of new Set(list.map((p) => p.note?.reason)))
    if (reason) reasons.push(reason);
  if (list.every((p) => p.x === 1085550))
    reasons.push("本次按 $30,172 × 16% 计算，约为 $4,828。");
  return reasons.join("");
}
function describeJump(all) {
  const rows = new Map();
  const list = all.slice(0, 5);
  const more = all.length - list.length;
  for (const { x, delta, r, j } of list) {
    const key = [x, j, Math.round(delta)].join("-");
    if (!rows.has(key)) rows.set(key, { x, delta, j, places: [] });
    const before = money(taxes(x, r, j, s).local);
    const after = money(taxes(x + 1, r, j, s).local);
    rows
      .get(key)
      .places.push(
        `<div class="tip-row tip-places"><span>${regions[r][0]} · ${status(j)}</span><span>${before} → ${after}</span></div>`,
      );
  }
  return (
    [...rows.values()]
      .map(
        ({ x, delta, places }) =>
          `<div class="tip-row"><b>年薪超过 ${money(x)}</b><strong>+${money(delta)}</strong></div>
     ${places.join("")}`,
      )
      .join("") +
    `<p>${jumpReason(list)}</p>${more ? `<p>另有 ${more} 项，点击金额查看。</p>` : ""}<small>上方为跨过门槛前后的州及地方税，已计入全年税费。</small>`
  );
}
function attachJumpTip(btn, list, center, box) {
  const anchor = document.createElement("div");
  anchor.className = "jump-anchor";
  const tip = document.createElement("div");
  tip.className = "jump-tip";
  tip.id = "jump-tip-" + list[0].x;
  tip.setAttribute("role", "tooltip");
  tip.innerHTML = describeJump(list);
  tip.hidden = true;
  btn.setAttribute("aria-describedby", tip.id);
  anchor.append(btn, tip);
  box.append(anchor);
  const half = Math.max(...list.map((p) => Math.abs(chart.X(p.x) - center)));
  btn.style.minWidth = 2 * half + 14 + "px";
  anchor.style.left =
    clamp(center - btn.offsetWidth / 2, 0, box.clientWidth - btn.offsetWidth) +
    "px";
  function show() {
    box.querySelectorAll(".jump-tip").forEach((el) => (el.hidden = el !== tip));
    const rect = btn.getBoundingClientRect();
    const width = tip.offsetWidth,
      height = tip.offsetHeight;
    const spaceRight = box.clientWidth - anchor.offsetLeft - rect.width;
    const low = rect.bottom + height + 9 > innerHeight;
    tip.className = "jump-tip";
    tip.style.removeProperty("top");
    if (low && Math.max(spaceRight, anchor.offsetLeft) >= width) {
      // Keep the spike visible on short screens by using space next to the axis.
      const toRight = spaceRight >= anchor.offsetLeft;
      const top = Math.max(8, Math.min(rect.top, innerHeight - height - 10));
      tip.classList.add(toRight ? "to-right" : "to-left");
      tip.style.left = (toRight ? rect.width : -width) + "px";
      tip.style.top = top - rect.top + "px";
      tip.style.setProperty(
        "--arrow",
        clamp(rect.top + rect.height / 2 - top, 14, height - 14) + "px",
      );
    } else {
      const dx = clamp(center - width / 2, 0, box.clientWidth - width);
      tip.style.left = dx - anchor.offsetLeft + "px";
      tip.style.setProperty(
        "--arrow",
        clamp(center - dx, 14, width - 14) + "px",
      );
      tip.classList.toggle("above", low && rect.top > height + 9);
    }
  }
  anchor.onpointerenter = (e) => {
    if (e.pointerType !== "touch") show();
  };
  anchor.onpointerleave = () => {
    tip.hidden = true;
  };
  btn.onfocus = () => {
    if (btn.matches(":focus-visible")) show();
  };
  btn.onblur = () => {
    tip.hidden = true;
  };
  btn.addEventListener("click", () => {
    tip.hidden = true;
  });
}
function events() {
  const { X, bottom, right } = chart;
  const groups = new Map();
  const box = $("events");
  box.hidden = s.metric !== 0;
  if (s.metric !== 0) return "";
  for (const { r, j } of plans)
    for (const p of jumps(r, j, s)) {
      if (p.x > s.domain) continue;
      if (!groups.has(p.x)) groups.set(p.x, []);
      groups.get(p.x).push(p);
    }
  const vertices = [...groups.keys()].sort((a, b) => a - b);
  box.hidden = !vertices.length;
  box.innerHTML = "";
  box.style.top = bottom + "px";
  const clusters = [];
  let paths = "";
  for (const x of vertices) {
    const px = X(x);
    const current = clusters.at(-1);
    // Labels sit at the middle of their cluster, so measure from there.
    if (
      current &&
      px - (current.left + current.right) / 2 < (right < 550 ? 54 : 74)
    ) {
      current.xs.push(x);
      current.right = px;
    } else clusters.push({ left: px, right: px, xs: [x] });
    paths += `<path stroke="#cb905b" stroke-width="1.2" d="M${px} ${bottom - 6}v10"/><circle cx="${px}" cy="${bottom}" r="2.7" fill="#c58b54"/>`;
  }
  for (const cluster of clusters) {
    const xs = cluster.xs;
    const list = xs.flatMap((x) => groups.get(x));
    const amounts = [...new Set(list.map((p) => Math.round(p.delta)))].sort(
      (a, b) => a - b,
    );
    const btn = document.createElement("button");
    btn.className = "event";
    const label = "+" + money(amounts[0]) + (amounts.length > 1 ? " 起" : "");
    btn.textContent = label;
    btn.setAttribute(
      "aria-label",
      xs.map(money).join("、") + " 后一次性增税 " + label,
    );
    const center = (X(xs[0]) + X(xs.at(-1))) / 2;
    attachJumpTip(btn, list, center, box);
    for (const x of xs) chart.jumpButtons.set(x, btn);
    btn.onclick = () => {
      clearEvent();
      const affected =
        list.find(({ r, j }) => 2 * r + j === s.area) ||
        list.find(({ r }) => r === Math.floor(s.area / 2)) ||
        list[0];
      const locate = ({ r, j, x }) => {
        s.area = 2 * r + j;
        $("areaPlan").value = s.area;
        s.w = x + 1;
        preview = null;
        setLock(true);
        if (s.w > s.domain) {
          fit();
          render();
        } else update(s.w);
        // Expanding the domain replaces the buttons and can regroup thresholds.
        chart.jumpButtons.get(x).classList.add("on");
      };
      locate(affected);
      $("eventDetail").innerHTML =
        `<button id="dismiss" aria-label="关闭明细">${icon("close")}</button>` +
        xs
          .map(
            (x) =>
              `<b>年薪超过 ${money(x)} · ${[...new Set(groups.get(x).map(jumpName))].join("、")}</b>` +
              groups
                .get(x)
                .map((p) => {
                  const { r, j, delta } = p;
                  return `<div><button class="thresholdPick" data-item="${list.indexOf(p)}">${labelFor(r, j)}${s.mode === 2 ? "" : " · " + status(j)} ↗</button>　州及地方税 ${money(taxes(x, r, j, s).local)} → ${money(taxes(x + 1, r, j, s).local)}　<b>一次性 +${money(delta)}</b></div>`;
                })
                .join(""),
          )
          .join("");
      $("eventDetail").hidden = false;
      $("eventDetail").insertAdjacentHTML(
        "beforeend",
        `<p>${jumpReason(list)}</p>`,
      );
      $("eventDetail")
        .querySelectorAll(".thresholdPick")
        .forEach((p) => (p.onclick = () => locate(list[p.dataset.item])));
      $("dismiss").onclick = clearEvent;
    };
  }
  return paths;
}
function draw() {
  const width = $("plot").clientWidth,
    height = $("plot").clientHeight,
    small = width < 550;
  if (!width || s.view) {
    update(s.w);
    return;
  }
  const spike =
    s.metric === 0 && s.mode !== 1 && s.domain > 1085550 && nySpike();
  const hasEvents =
    s.metric === 0 &&
    plans.some(({ r, j }) => jumps(r, j, s).some((p) => p.x <= s.domain));
  const top = 29,
    bottom = height - (hasEvents ? 59 : 36),
    left = small ? 38 : 47,
    right = width - (small ? 15 : 23);
  const ceiling =
    s.metric === 2 ? s.domain * 0.8 : s.metric === 1 ? 0.5 : spike ? 1.2 : 1.03;
  const X = (w) => left + ((right - left) * w) / s.domain;
  const Y = (v) => bottom - ((bottom - top) * v) / ceiling;
  chart = {
    X,
    Y,
    left,
    right,
    top,
    bottom,
    segments: {},
    jumpButtons: new Map(),
  };
  const fmt = (v) => (s.metric === 2 ? compact(v) : Math.round(v * 100) + "%");
  const yt =
    s.metric === 2
      ? [0, 0.2, 0.4, 0.6, 0.8].map((x) => x * s.domain)
      : s.metric === 1
        ? [0, 0.1, 0.2, 0.3, 0.4, 0.5]
        : spike
          ? [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2]
          : [0, 0.2, 0.4, 0.6, 0.8, 1];
  let html = `<defs><pattern id="shade" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="#f5f8f7" fill-opacity=".24"/><path d="M0 0V6" stroke="#d8e2de" stroke-width="2"/></pattern></defs><g id="areaFill"></g><g font-size="${small ? 11 : 12}" fill="#66716e">`;
  if (s.salt && s.domain > 505000 && s.metric === 0) {
    html += `<rect x="${X(505000)}" y="${top}" width="${X(saltEnd(s.mode === 1 ? 1 : 0)) - X(505000)}" height="${bottom - top}" fill="url(#shade)"/>`;
  }
  for (const y of yt) {
    html += `<path stroke="#e2e7e5" stroke-dasharray="${y ? "4 4" : "none"}" d="M${left} ${Y(y)}H${right}"/><text text-anchor="end" x="${left - (small ? 7 : 10)}" y="${Y(y) + 4}">${fmt(y)}</text>`;
  }
  if (s.metric === 0)
    html += `<path stroke="#607869" stroke-width="1.4" stroke-dasharray="7 5" d="M${left} ${Y(1)}H${right}"/>`;
  const ticks = small ? 4 : s.domain === 500000 ? 5 : 8;
  for (let i = 0; i <= ticks; i++) {
    const w = (i * s.domain) / ticks,
      x = X(w);
    html += `<path d="M${x} ${top}V${bottom}" stroke="#eef1f0" stroke-dasharray="3 5"/><text x="${x}" y="${bottom + (hasEvents ? 44 : 23)}" text-anchor="middle">${compact(w)}</text>`;
  }
  html += "</g>";
  html += events();
  const curves = [];
  for (const j of modes()) {
    for (const { r } of plans.filter((p) => p.j === j)) {
      const xs = vertices(j, s, r).filter((x) => x < s.domain);
      xs.push(s.domain);
      let path = "";
      const xy = (w, v) => X(w).toFixed(2) + " " + Y(v).toFixed(2);
      if (s.metric === 0) {
        const segments = [];
        for (let i = 1; i < xs.length; i++) {
          segments.push(marginalSegment(xs[i - 1], xs[i], r, j, s));
        }
        chart.segments[2 * r + j] = segments;
        path = marginalPath(segments, s.domain).path;
      } else {
        for (let i = 1; i < xs.length; i++) {
          const a = xs[i - 1],
            b = xs[i],
            steps = s.metric === 1 ? Math.ceil((b - a) / 2500) : 1;
          for (let p = 0; p <= steps; p++) {
            const w = a + ((b - a) * p) / steps,
              t = taxes(p === 0 && a ? a + 0.0001 : w, r, j, s);
            path += (path ? "L" : "M") + xy(w, s.metric === 1 ? t.avg : t.net);
          }
        }
      }
      const dash =
        s.mode === 2 && j
          ? r === 1 && chosen(3)
            ? "3 9"
            : "7 5"
          : r === 1 && chosen(3)
            ? "4 4"
            : "none";
      curves.push({
        r,
        html: `<g data-curve="${r}" stroke="${regions[r][2]}" fill="none" stroke-linejoin="round"><path stroke-width="${plans.length > 12 ? 1.1 : small ? 1.6 : 2}" stroke-dasharray="${dash}" d="${path}"/></g>`,
      });
    }
  }
  // A dashed commuter line leaves the underlying New York curve visible where they coincide.
  curves.sort((a, b) => (a.r === 1) - (b.r === 1));
  html += curves.map((c) => c.html).join("");
  if (spike && !small) {
    const x = X(1127550) + 8,
      y = Y(1.125);
    html += `<g font-size="12" fill="#66758e"><path stroke="#a4aec1" d="M${x} ${y}h16"/><text x="${x + 22}" y="${y + 4}">纽约州税收优惠追回</text></g>`;
  }
  $("lines").innerHTML = s.mask
    ? html
    : '<text x="50%" y="50%" text-anchor="middle" fill="#69758a">勾选地区，开始对比</text>';
  update(s.w);
}
function focusRegion(r) {
  highlight = r;
  $("lines")
    .querySelectorAll("[data-curve]")
    .forEach((g) => {
      g.style.opacity = r === -1 || +g.dataset.curve === r ? 1 : 0.12;
    });
  update(s.w);
}
function thresholds() {
  const all = plans
    .flatMap(({ r, j }) => jumps(r, j, s))
    .sort((a, b) => a.x - b.x);
  const spike = nySpike() && s.mode !== 1;
  $("thresholds").hidden = !spike && !all.length;
  $("jumpLink").hidden = !all.length || s.metric !== 0;
  $("saltLink").hidden =
    !s.mask || !s.salt || s.metric !== 0 || s.domain <= 505000;
  let content = "";
  if (spike) {
    const r = chosen(2) ? 2 : chosen(3) ? 3 : 1;
    const loss = taxes(1100000, r, 0, s).net - taxes(1101000, r, 0, s).net;
    content = `<p>单身年薪在 $1,085,550 至 $1,127,550 之间时，纽约州逐步收回低税档优惠。这一段每多赚 $1，可能要多缴超过 $1 的税费。住 NJ 在 NY 工作时，抵免后的尖峰约从 $1,094,030 开始。</p><div class="jump"><button data-w="1100000" data-focus="${2 * r}">查看 $1,100,000 ↗</button><small>${regions[r][0]} · 单身 · 边际税率 ${pct(rate(1100000, r, 0, s))}</small><span>加薪 $1,000，到手减少 ${money(loss)}</span></div>`;
  }
  if (all.length)
    content +=
      "<p>图上橙色金额为跨过门槛时一次性增加的州税或地方税，已计入全年税费。点击金额可定位到门槛上方第一美元。</p>";
  for (const p of all) {
    const { x, r, j, delta } = p;
    const a = taxes(x, r, j, s).local,
      b = taxes(x + 1, r, j, s).local;
    content += `<div class="jump"><button data-w="${x + 1}" data-focus="${r * 2 + j}">${money(x)} ↗</button><span>${dot(r)}${regions[r][0]} · ${status(j)}</span><small>${jumpName(p)} · 州及地方税 ${money(a)} → ${money(b)}</small><span>约 +${money(delta)}</span></div>`;
  }
  $("jumpList").innerHTML = content;
}
function render() {
  preview = null;
  highlight = -1;
  clearEvent();
  plans = [];
  $("metric").hidden =
    $("curveTools").hidden =
    $("graph").hidden =
    $("components").hidden =
      !!s.view || !s.mask;
  $("empty").hidden = !!s.mask;
  $("rank").hidden = s.view !== 1 || !s.mask;
  $("pageName").textContent = s.view === 1 ? "到手收入排名" : "税费明细";
  $("pageName").hidden = $("moneyTools").hidden = !s.view;
  $("choices").classList.toggle(
    "monetary",
    s.view === 1 || (!s.view && s.metric === 2),
  );

  for (const id of ["mode", "metric", "domain", "period", "view"])
    for (const btn of $(id).children) {
      const on = s[id] === +btn.dataset.v;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on);
    }
  $("plot").setAttribute("aria-valuemax", s.domain);
  $("salaryLabel").textContent = s.mode === 1 ? "家庭税前年薪" : "税前年薪";
  $("splitBox").hidden = !s.mode;
  $("split").value = s.split;
  $("split").style.setProperty("--fill", s.split + "%");
  $("deductLabel").textContent = s.salt ? "SALT 抵满" : "标准扣除";
  $("cares").checked = s.cares;
  document.querySelector(
    'input[name=deduct][value="' + Number(s.salt) + '"]',
  ).checked = true;
  $("hint").textContent = [
    "每多赚 $1，需缴纳的税费比例",
    "全年税费占税前年薪的比例",
    "扣除各项税费后，全年实际到手金额",
  ][s.metric];
  $("styles").innerHTML =
    s.mode === 2
      ? "<em></em><span>单身</span><em></em><span>夫妻合报</span>"
      : "";
  document.querySelector(".details").hidden = !s.mask || s.view !== 2;
  if (s.view)
    $("hint").textContent =
      s.view === 1
        ? "条形长度代表税后收入占税前年薪的比例"
        : "上方数字为全年平均税率";

  $("choices").classList.toggle("dual", s.mode === 2);
  $("rank").classList.toggle("many", modes().length * count() > 12);
  const picked = listed.filter(chosen);
  plans = picked.flatMap((r) => modes().map((j) => ({ r, j })));
  const folds = picked.length > FOLD + 1;
  $("choices").innerHTML =
    (folds && !unfolded ? picked.slice(0, FOLD) : picked)
      .map(
        (r) =>
          `<div class="choice" data-r="${r}" style="--c:${regions[r][2]}"><span class="name" title="${regions[r][1]}">${tag(r)}</span><button class="drop" data-r="${r}" aria-label="移除 ${regions[r][0]}" title="移除">${icon("close")}</button>${modes()
            .map((j) => `<strong id="val${r}${j}"></strong>`)
            .join("")}</div>`,
      )
      .join("") +
    `<div class="choice more"><button id="add">${icon("plus")}添加地区</button>${folds ? `<button id="fold" aria-expanded="${unfolded}">${unfolded ? "收起" : `另有 ${picked.length - FOLD} 个已选`}</button>` : `<small>已选 ${picked.length} / ${regions.length}</small>`}</div>`;
  document.querySelectorAll(".choice[data-r]").forEach((el) => {
    const r = +el.dataset.r;
    // Taps would leave the other curves dimmed, so only a real pointer highlights.
    el.onpointerenter = (e) => {
      if (e.pointerType === "mouse") focusRegion(r);
    };
    el.onpointerleave = () => {
      if (highlight !== -1) focusRegion(-1);
    };
  });
  areaOptions();
  thresholds();
  draw();
}
for (const id of ["mode", "metric", "domain", "period", "view"])
  $(id).onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    s[id] = +b.dataset.v;
    if (id === "domain") s.w = Math.min(s.w, s.domain);
    render();
  };
$("income").onfocus = (e) => e.target.select();
$("income").oninput = (e) => {
  const el = e.target;
  const digits = (text) => text.replace(/[^0-9]/g, "");
  const raw = digits(el.value);
  const before = digits(el.value.slice(0, el.selectionStart)).length;
  el.value = raw ? money(Math.min(LIMIT, +raw)).slice(1) : "";
  setWage(+raw, true);
  // Regrouping moves the caret, so put it back after the same digit.
  let caret = 0;
  for (let n = 0; n < before && caret < el.value.length; caret++)
    if (el.value[caret] !== ",") n++;
  el.setSelectionRange(caret, caret);
};
$("income").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
$("income").onblur = () => update(s.w);
$("range").oninput = (e) => setWage(+e.target.value);
$("split").oninput = (e) => {
  s.split = +e.target.value;
  render();
};
$("half").onclick = () => {
  s.split = 50;
  render();
};
$("reset").onclick = () => {
  setLock(false);
  Object.assign(s, defaults);
  render();
};
$("choices").onclick = (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  if (btn.id === "add") return openPicker();
  if (btn.id === "fold") unfolded = !unfolded;
  else s.mask ^= bit(+btn.dataset.r);
  render();
  // The clicked button was replaced, so keep keyboard users in the list.
  $(btn.id === "fold" ? "fold" : "add").focus({ preventScroll: true });
};

function pickerValue(r) {
  const j = modes()[0],
    t = taxes(s.w, r, j, s);
  if (s.view === 1 || (!s.view && s.metric === 2)) return money(t.net);
  return pct(s.view === 2 || s.metric === 1 ? t.avg : rate(s.w, r, j, s));
}
function drawPicker() {
  const query = $("search").value.trim().toLowerCase();
  const matches = (r) =>
    [regions[r][0], regions[r][1], regions[r][3]].some((text) =>
      text.toLowerCase().includes(query),
    );
  const label =
    s.view === 1 || (!s.view && s.metric === 2)
      ? "全年税后收入"
      : s.view === 2 || s.metric === 1
        ? "平均税率"
        : "边际税率";
  $("pickerNote").textContent =
    `右侧为年薪 ${money(s.w)}、${status(modes()[0])}时的${label}`;
  $("places").innerHTML =
    zones
      .map(([zone, members]) => {
        const shown = listed.filter((r) => members.includes(r) && matches(r));
        if (!shown.length) return "";
        return `<section><div class="line"><h3>${zone}</h3><button data-zone="${shown.join()}">${shown.every(chosen) ? "取消全选" : "全选"}</button></div><div class="grid">${shown
          .map(
            (r) =>
              `<label class="place"><input type="checkbox" data-r="${r}" ${chosen(r) ? "checked" : ""}><span><b>${regions[r][0]}</b><small>${regions[r][1]}</small></span><em>${pickerValue(r)}</em></label>`,
          )
          .join("")}</div></section>`;
      })
      .join("") || "<p>没有匹配的地区，可输入州名、英文名或缩写。</p>";
  $("picked").textContent = `已选 ${count()} / ${regions.length}`;
}
function openPicker() {
  $("search").value = "";
  drawPicker();
  $("picker").showModal();
  // Skip this on touch, where the keyboard would cover the list.
  if (matchMedia("(hover: hover)").matches) $("search").focus();
}
function pick(mask) {
  s.mask = mask;
  render();
  drawPicker();
}
$("search").oninput = drawPicker;
$("search").onkeydown = (e) => {
  const found = $("places").querySelectorAll("input");
  if (e.key === "Enter" && !e.isComposing && found.length === 1)
    found[0].click();
};
$("places").onchange = (e) => {
  const { r } = e.target.dataset;
  pick(s.mask ^ bit(+r));
  $("places").querySelector(`[data-r="${r}"]`)?.focus({ preventScroll: true });
};
$("places").onclick = (e) => {
  const { zone } = e.target.dataset;
  if (!zone) return;
  const members = zone.split(",").map(Number);
  const bits = members.reduce((mask, r) => mask | bit(r), 0n);
  pick(members.every(chosen) ? s.mask & ~bits : s.mask | bits);
};
$("pickAll").onclick = () => pick(allRegions);
$("pickNone").onclick = () => pick(0n);
$("pickUntaxed").onclick = () =>
  pick(untaxed.reduce((mask, r) => mask | bit(r), s.mask));
$("options").onchange = () => {
  s.salt = !!+document.querySelector("[name=deduct]:checked").value;
  s.cares = $("cares").checked;
  render();
};
function wageAt(e) {
  const { left, right } = chart;
  const fraction =
    (e.clientX - $("plot").getBoundingClientRect().left - left) /
    (right - left);
  return clamp(Math.round((fraction * s.domain) / 1000) * 1000, 0, s.domain);
}
let touch = null;
$("plot").onpointerdown = (e) => {
  touch =
    e.pointerType === "touch"
      ? { x: e.clientX, y: e.clientY, dragging: false }
      : null;
};
$("plot").onpointercancel = () => {
  if (touch) touch.dragging = false;
};
$("plot").onpointermove = (e) => {
  if (!s.mask) return;
  if (e.pointerType === "touch") {
    if (!touch) return;
    // Wait for a sideways move so scrolling past the chart keeps the salary.
    const dx = Math.abs(e.clientX - touch.x),
      dy = Math.abs(e.clientY - touch.y);
    touch.dragging ||= dx > 6 && dx > dy;
    if (touch.dragging) setWage(wageAt(e));
    return;
  }
  if (locked) return;
  if (document.activeElement === $("income")) return;
  const w = wageAt(e);
  if (w === preview) return;
  preview = w;
  update(w);
};
$("plot").onpointerleave = () => {
  if (preview === null) return;
  preview = null;
  update(s.w);
};
$("plot").onclick = (e) => {
  preview = null;
  const wasLocked = locked;
  setWage(wageAt(e));
  // Touch has no hover to pause, so a tap only picks the salary.
  setLock(!touch && !wasLocked);
};
$("plot").onkeydown = (e) => {
  const delta = e.shiftKey ? 10000 : 1000;
  const value = {
    ArrowLeft: s.w - delta,
    ArrowRight: s.w + delta,
    Home: 0,
    End: s.domain,
  }[e.key];
  if (value !== undefined) {
    e.preventDefault();
    preview = null;
    setWage(clamp(value, 0, s.domain));
  }
};
function expand(on) {
  $("chart").classList.toggle("big", on);
  $("expand").innerHTML = on ? icon("close") : icon("expand");
  $("expand").title = on ? "退出放大" : "放大图表";
  $("expand").setAttribute("aria-label", $("expand").title);
}
$("expand").onclick = () => expand(!$("chart").classList.contains("big"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const tip = document.querySelector(".jump-tip:not([hidden])");
    if (tip) {
      tip.hidden = true;
      return;
    }
  }
  if (e.key === "Escape" && !document.querySelector("dialog[open]"))
    expand(false);
});
const scrolling = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
$("jumpLink").onclick = () => {
  expand(false);
  $("jumpDetails").open = true;
  $("thresholds").scrollIntoView({ behavior: scrolling(), block: "start" });
};
$("jumpList").onclick = (e) => {
  if (!e.target.dataset.w) return;
  if (e.target.dataset.focus) s.area = +e.target.dataset.focus;
  s.view = 0;
  setLock(true);
  s.w = +e.target.dataset.w;
  s.metric = 0;
  fit();
  render();
  $("chart").scrollIntoView({ behavior: scrolling(), block: "center" });
};
$("share").onclick = () => {
  $("shareUrl").value = location.origin + location.pathname + stateHash();
  $("copy").textContent = "复制链接";
  $("shareBox").showModal();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("shareUrl").value);
    $("copy").textContent = "已复制";
  } catch {
    $("shareUrl").select();
    $("copy").textContent = "已选中，请复制";
  }
};
$("download").onclick = () => {
  const csv = [
    [
      "税前年薪",
      "地区",
      "申报方式",
      "工资比例",
      "扣除方式",
      "WA Cares",
      "周期",
      "联邦所得税",
      "州及地方税",
      "FICA",
      "州保险",
      "税费合计",
      "平均税率",
      "税后收入",
      "边际税率",
      "边际联邦税",
      "边际州税",
      "边际地方税",
      "边际 FICA",
      "边际州保险",
      "全年税费合计",
    ],
  ];
  for (const { r, j } of plans) {
    const t = taxes(s.w, r, j, s);
    csv.push([
      s.w,
      regions[r][0],
      status(j),
      j ? s.split + "% / " + (100 - s.split) + "%" : "",
      s.salt ? "SALT 抵满" : "标准扣除",
      r === 5 ? (s.cares ? "计入" : "豁免") : "",
      s.period === 1 ? "全年" : "月均",
      ...["federal", "local", "fica", "ins", "total", "avg", "net"].map((k) =>
        k === "avg" ? pct(t[k]) : (t[k] / s.period).toFixed(2),
      ),
      displayPct(rate(s.w, r, j, s)),
      ...components(s.w, r, j).map(displayPct),
      t.total.toFixed(2),
    ]);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv.map((row) => row.join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  a.download = "TaxCheck-2026-" + s.w + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("presets").onclick = (e) => {
  if (e.target.dataset.w) setWage(+e.target.dataset.w);
};
$("precision").onclick = () => {
  precise = !precise;
  $("precision").textContent = precise ? "显示两位小数" : "显示三位小数";
  update(s.w);
};
$("restore").onclick = openPicker;
$("follow").onclick = () => {
  setLock(!locked);
  clearEvent();
};
addEventListener("hashchange", () => {
  clearTimeout(saveTimer);
  setLock(false);
  readLink();
  render();
});
setLock(false);
render();
new ResizeObserver(() => {
  preview = null;
  draw();
}).observe($("plot"));
