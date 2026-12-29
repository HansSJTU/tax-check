import {
  LIMIT,
  regions,
  taxes,
  rate,
  jumps,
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
  pointer: "m4 3 6 17 2-7 7-3Z M13 13l7 7",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  activity: "M2 12h5l3-9 4 18 3-9h5",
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
const pct = (n) => (n * 100).toFixed(2) + "%";
const compact = (n) =>
  n >= 1e6
    ? "$" + +(n / 1e6).toFixed(2) + "M"
    : n
      ? "$" + +(n / 1000).toFixed(1) + "K"
      : "$0";
const tag = (r) => regions[r][0].replace(/ (\(.+\))/, " <small>$1</small>");
const dot = (r) => `<span class="dot" style="--c:${regions[r][2]}"></span>`;
const status = (j) => (j ? "合报" : "单身");
const defaults = {
  w: 350000,
  split: 50,
  mode: 0,
  metric: 0,
  domain: LIMIT,
  period: 1,
  salt: true,
  cares: true,
  mask: 63,
};
const s = { ...defaults };
const params = new URLSearchParams(location.hash.slice(1));
for (const key in s) {
  if (!params.has(key)) continue;
  const v = Number(params.get(key));
  const valid = {
    mode: [0, 1, 2],
    metric: [0, 1, 2],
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
        v <= { w: LIMIT, split: 100, mask: 63 }[key]
  )
    s[key] = typeof s[key] === "boolean" ? !!v : v;
}
const fit = () => {
  if (s.w > s.domain) s.domain = s.w > 1e6 ? LIMIT : 1e6;
};
fit();
const modes = () => (s.mode === 2 ? [0, 1] : [s.mode]);
const chosen = (r) => !!(s.mask & (1 << r));
let plans = [],
  chart,
  highlight = -1,
  preview = null;
function setWage(w, editing = false) {
  s.w = clamp(Math.round(w), 0, LIMIT);
  const before = s.domain;
  fit();
  if (before !== s.domain) {
    render();
    if (editing) $("income").value = s.w;
  } else update(s.w, editing);
}
function update(w, editing = false) {
  if (!editing) $("income").value = money(s.w).slice(1);
  $("range").value = s.w;
  $("range").style.setProperty("--fill", (s.w / LIMIT) * 100 + "%");
  $("shares").innerHTML =
    `<span>${s.split}% · ${money((w * s.split) / 100)}</span><span>${100 - s.split}% · ${money((w * (100 - s.split)) / 100)}</span>`;
  $("amount").textContent = money(w);
  $("plot").setAttribute("aria-valuenow", s.w);
  $("plot").setAttribute("aria-valuetext", money(s.w));
  $("income").placeholder = "0";
  const points = [];
  let rows = "";
  for (let r = 0; r < 6; r++)
    for (const j of modes()) {
      const t = taxes(w, r, j, s),
        v = s.metric === 0 ? rate(w, r, j, s) : s.metric === 1 ? t.avg : t.net;
      const display =
        s.metric === 2 ? (s.mode === 2 ? compact(v) : money(v)) : pct(v);
      $("val" + r + j).textContent = display;
      if (!chosen(r)) continue;
      points.push({ r, j, v, display });
      rows +=
        `<tr data-r="${r}"><td>${dot(r)}${tag(r)}${s.mode === 2 ? " · " + status(j) : ""}</td>` +
        ["federal", "local", "fica", "ins", "total", "avg", "net"]
          .map(
            (k) =>
              `<td>${k === "avg" ? pct(t[k]) : money(t[k] / s.period)}</td>`,
          )
          .join("") +
        "</tr>";
    }
  $("rows").innerHTML = rows;
  $("cursor").hidden = !s.mask;
  if (!chart) return;
  const { X, Y, top, bottom, right, left } = chart,
    x = X(w),
    label = money(w);
  const width = label.length * 8 + 18,
    cx = clamp(x, left + width / 2 - 8, right - width / 2 + 4);
  $("cursor").innerHTML =
    `<svg><path stroke="#58657d" stroke-dasharray="4 4" stroke-width="1.2" d="M${x} ${top}V${bottom}"/>
 ${points
   .sort((a, b) => a.v - b.v)
   .map(
     ({ r, j, v }, i) =>
       `<circle cx="${x}" cy="${Y(v)}" r="${highlight === r ? 6 : 4.3}" fill="${regions[r][2]}" stroke="white" stroke-width="1.6" opacity="${highlight < 0 || r === highlight ? 1 : 0.15}"/>`,
   )
   .join("")}
 <rect x="${cx - width / 2}" y="${top - 30}" width="${width}" height="25" rx="6" fill="#202d46"/><text x="${cx}" y="${top - 13}" text-anchor="middle" font-weight="550" font-size="12" fill="white">${label}</text></svg>`;
  const tip = $("readout");
  tip.hidden = preview === null;
  if (!tip.hidden) {
    tip.innerHTML =
      "<b>" +
      label +
      "</b>" +
      points
        .reverse()
        .map(
          ({ r, j, display }) =>
            `<div>${dot(r)}${regions[r][0]}${s.mode === 2 ? " " + status(j) : ""}<strong>${display}</strong></div>`,
        )
        .join("");
    tip.style.left =
      (x + tip.offsetWidth + 16 > right
        ? Math.max(0, x - tip.offsetWidth - 16)
        : x + 16) + "px";
    tip.style.top = Math.max(0, (bottom + top - tip.offsetHeight) / 2) + "px";
  }
}
function draw() {
  const width = $("plot").clientWidth,
    height = $("plot").clientHeight,
    small = width < 550;
  if (!width) return;
  const spike =
    s.metric === 0 && s.mode !== 1 && s.domain > 1085550 && s.mask & 14;
  const top = 45,
    bottom = height - 39,
    left = small ? 36 : 47,
    right = width - (small ? 15 : 23);
  const ceiling =
    s.metric === 2 ? s.domain * 0.8 : s.metric === 1 ? 0.5 : spike ? 0.85 : 0.7;
  const X = (w) => left + ((right - left) * w) / s.domain;
  const Y = (v) =>
    bottom -
    ((bottom - top) *
      (spike && v > 0.65 ? 0.65 + ((v - 0.65) * 0.2) / 0.55 : v)) /
      ceiling;
  chart = { X, Y, left, right, top, bottom };
  const fmt = (v) => (s.metric === 2 ? compact(v) : Math.round(v * 100) + "%");
  const yt =
    s.metric === 2
      ? [0, 0.2, 0.4, 0.6, 0.8].map((x) => x * s.domain)
      : s.metric === 1
        ? [0, 0.1, 0.2, 0.3, 0.4, 0.5]
        : spike
          ? [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 1, 1.2]
          : [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
  let html = `<defs><pattern id="shade" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="6" height="6" fill="#f4f7ff"/><path d="M0 0V6" stroke="#d2ddfd" stroke-width="2"/></pattern></defs><g font-size="${small ? 10 : 12}" fill="#8190a6">`;
  if (s.salt && s.domain > 505000 && s.metric === 0) {
    html += `<rect x="${X(505000)}" y="${top}" width="${X(saltEnd(s.mode === 1 ? 1 : 0)) - X(505000)}" height="${bottom - top}" fill="url(#shade)"/>`;
  }
  for (const y of yt) {
    html += `<path stroke="#e0e6ef" stroke-dasharray="${y ? "4 4" : "none"}" d="M${left} ${Y(y)}H${right}"/><text text-anchor="end" x="${left - 10}" y="${Y(y) + 4}">${fmt(y)}</text>`;
  }
  if (spike)
    html += `<path stroke="#9aa6bc" stroke-width="1.4" d="M${left - 19} ${Y(0.79)}l5 -5m-1 5 5 -5"/>`;
  const ticks = small ? 4 : s.domain === 500000 ? 5 : 8;
  for (let i = 0; i <= ticks; i++) {
    const w = (i * s.domain) / ticks,
      x = X(w);
    html += `<path d="M${x} ${top}V${bottom}" stroke="#edf0f6" stroke-dasharray="3 5"/><text x="${x}" y="${bottom + 23}" text-anchor="middle">${compact(w)}</text>`;
  }
  html += "</g>";
  const curves = [];
  for (const j of modes()) {
    let xs = vertices(j, s).filter((x) => x < s.domain);
    xs.push(s.domain);
    for (const { r } of plans.filter((p) => p.j === j)) {
      let path = "",
        markers = "";
      const xy = (w, v) => X(w).toFixed(2) + " " + Y(v).toFixed(2);
      if (s.metric === 0) {
        for (let i = 1; i < xs.length; i++) {
          const a = xs[i - 1],
            b = xs[i],
            v = rate((a + b) / 2, r, j, s);
          path += (i === 1 ? "M" : "L") + xy(a, v) + "H" + X(b).toFixed(2);
        }
        for (const { x } of jumps(r, j))
          if (x <= s.domain) {
            markers += `<path transform="translate(${xy(x, rate(x, r, j, s))})" d="M0 -4.5 4.5 0 0 4.5 -4.5 0Z" stroke-width="1.8" fill="white"/>`;
          }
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
        html: `<g data-curve="${r}" stroke="${regions[r][2]}" fill="none" stroke-linejoin="round"><path stroke-width="${small ? 1.7 : 2.25}" stroke-dasharray="${dash}" d="${path}"/>${markers}</g>`,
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
    .flatMap(({ r, j }) => jumps(r, j))
    .sort((a, b) => a.x - b.x);
  const spike = s.mask & 14 && s.mode !== 1;
  $("thresholds").hidden = !spike && !all.length;
  $("jumpLink").hidden = !all.length || s.metric !== 0;
  $("saltLink").hidden =
    !s.mask || !s.salt || s.metric !== 0 || s.domain <= 505000;
  let content = "";
  if (spike) {
    const r = chosen(2) ? 2 : chosen(3) ? 3 : 1;
    const loss = taxes(1100000, r, 0, s).net - taxes(1101000, r, 0, s).net;
    content = `<p>单身年薪在 $1,085,550 至 $1,127,550 之间时，纽约州逐步收回低税档优惠。这一段每多赚 $1，可能要多缴超过 $1 的税费。住 NJ 在 NY 工作时，抵免后的尖峰约从 $1,094,030 开始。</p><div class="jump"><button data-w="1100000">查看 $1,100,000 ↗</button><small>${regions[r][0]} · 单身 · 边际税率 ${pct(rate(1100000, r, 0, s))}</small><span>加薪 $1,000，到手减少 ${money(loss)}</span></div>`;
  }
  if (all.length)
    content +=
      "<p>菱形表示跨过门槛时一次性增加的州税，已计入全年税费。点击金额可定位到门槛上方第一美元。</p>";
  for (const { x, r, j, delta } of all) {
    const a = taxes(x, r, j, s).local,
      b = taxes(x + 1, r, j, s).local;
    content += `<div class="jump"><button data-w="${x + 1}">${money(x)} ↗</button><span>${dot(r)}${regions[r][0]} · ${status(j)}</span><small>${x <= 20000 ? "NJ 申报门槛" : "NY 税收优惠追回"} · 州及市税 ${money(a)} → ${money(b)}</small><span>约 +${money(delta)}</span></div>`;
  }
  $("jumpList").innerHTML = content;
}
function render() {
  preview = null;
  highlight = -1;
  plans = [];
  for (const id of ["mode", "metric", "domain", "period"])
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
  document.querySelector(".details").hidden = !s.mask;
  $("selectAll").textContent = s.mask === 63 ? "清空" : "全选";
  $("choices").classList.toggle("dual", s.mode === 2);
  $("choices").innerHTML =
    (s.mode === 2
      ? '<div class="pair"><span>单身</span><span>合报</span></div>'
      : "") +
    regions
      .map(([name, desc, color], r) => {
        if (chosen(r)) for (const j of modes()) plans.push({ r, j });
        return `<label class="choice" title="${desc}" style="--c:${color}"><input type="checkbox" aria-label="${name}" data-r="${r}" ${chosen(r) ? "checked" : ""}><span class="name">${tag(r)}</span>${modes()
          .map((j) => `<strong id="val${r}${j}"></strong>`)
          .join("")}</label>`;
      })
      .join("");
  document.querySelectorAll(".choice").forEach((el, r) => {
    el.onmouseenter = () => {
      if (chosen(r)) focusRegion(r);
    };
    el.onmouseleave = () => {
      if (highlight !== -1) focusRegion(-1);
    };
  });
  thresholds();
  draw();
}
for (const id of ["mode", "metric", "domain", "period"])
  $(id).onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    s[id] = +b.dataset.v;
    if (id === "domain") s.w = Math.min(s.w, s.domain);
    render();
  };
$("income").onfocus = (e) => e.target.select();
$("income").oninput = (e) => {
  const raw = e.target.value.replace(/[^0-9]/g, "");
  e.target.value = raw ? Math.min(LIMIT, +raw) : "";
  setWage(+raw, true);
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
  Object.assign(s, defaults);
  history.replaceState(null, "", location.pathname);
  render();
};
$("selectAll").onclick = () => {
  s.mask = s.mask === 63 ? 0 : 63;
  render();
};
$("choices").onchange = (e) => {
  const r = +e.target.dataset.r;
  s.mask ^= 1 << r;
  render();
  if (e.target.matches(":focus-visible"))
    $("choices")
      .querySelector('[data-r="' + r + '"]')
      .focus();
};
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
$("plot").onpointermove = (e) => {
  if (!s.mask || e.pointerType === "touch") return;
  const w = wageAt(e);
  if (w === preview) return;
  preview = w;
  update(w);
};
$("plot").onpointerleave = () => {
  preview = null;
  update(s.w);
};
$("plot").onclick = (e) => {
  preview = null;
  setWage(wageAt(e));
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
  if (e.key === "Escape" && !document.querySelector("dialog[open]"))
    expand(false);
});
$("jumpLink").onclick = () => {
  expand(false);
  $("jumpDetails").open = true;
  $("thresholds").scrollIntoView({ behavior: "smooth", block: "start" });
};
$("jumpList").onclick = (e) => {
  if (!e.target.dataset.w) return;
  s.w = +e.target.dataset.w;
  s.metric = 0;
  fit();
  render();
  $("chart").scrollIntoView({ behavior: "smooth", block: "center" });
};
$("share").onclick = () => {
  const q = new URLSearchParams();
  for (const key in s) q.set(key, Number(s[key]));
  $("shareUrl").value = location.origin + location.pathname + "#" + q;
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
      "州及市税",
      "FICA",
      "州保险",
      "税费合计",
      "平均税率",
      "税后收入",
      "边际税率",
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
      pct(rate(s.w, r, j, s)),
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
render();
new ResizeObserver(() => {
  preview = null;
  draw();
}).observe($("plot"));
