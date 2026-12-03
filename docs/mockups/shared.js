// Shared sample data and SVG chart helpers for the dashboard and pipeline mockups.
// Static mockup data only. In the real app every total below comes from the API.

const TODAY = "2026-12-02";

const STAGES = [
  { key: "New", prob: 10, color: "#06D6A0" },
  { key: "Qualified", prob: 25, color: "#FFC145" },
  { key: "Proposal", prob: 50, color: "#F78C6B" },
  { key: "Negotiation", prob: 75, color: "#118AB2" },
  { key: "Won", prob: 100 },
  { key: "Lost", prob: 0 },
];
const OPEN_STAGES = STAGES.slice(0, 4);

// probCustom marks a probability the user set by hand (probability_is_custom).
const DEALS = [
  { name: "Fleet tracking", org: "Brightline Logistics", value: 18000, prob: 10, close: "2027-01-15", stage: "New" },
  { name: "POS pilot", org: "Harbor Retail", value: 9500, prob: 10, close: "2027-02-02", stage: "New" },
  { name: "Intake forms", org: "Kestrel Health", value: 6200, prob: 10, close: "2026-12-20", stage: "New" },
  { name: "MES integration", org: "Northwind Manufacturing", value: 42000, prob: 25, close: "2027-01-30", stage: "Qualified" },
  { name: "Seat expansion", org: "Cobalt Software", value: 14800, prob: 25, close: "2026-11-28", stage: "Qualified" },
  { name: "Annual renewal", org: "Acme Corp", value: 36000, prob: 50, close: "2026-12-18", stage: "Proposal" },
  { name: "Scheduling module", org: "Pinecrest Clinics", value: 22500, prob: 50, close: "2027-01-10", stage: "Proposal" },
  { name: "Route planning", org: "Summit Freight", value: 27000, prob: 60, probCustom: true, close: "2026-11-20", stage: "Proposal" },
  { name: "Loyalty program", org: "Orchard Market", value: 31000, prob: 75, close: "2026-12-12", stage: "Negotiation" },
  { name: "ERP rollout", org: "Granite Tools", value: 58000, prob: 80, probCustom: true, close: "2026-12-30", stage: "Negotiation" },
  { name: "Driver app", org: "Summit Freight", value: 9800, prob: 100, close: "2026-12-01", stage: "Won" },
  { name: "Onboarding package", org: "Acme Corp", value: 12400, prob: 100, close: "2026-11-14", stage: "Won" },
  { name: "Support contract", org: "Northwind Manufacturing", value: 33000, prob: 100, close: "2026-10-22", stage: "Won" },
  { name: "Parts catalog", org: "Delta Parts", value: 24000, prob: 100, close: "2026-10-03", stage: "Won" },
  { name: "Telehealth add-on", org: "Kestrel Health", value: 19000, prob: 100, close: "2026-09-25", stage: "Won" },
  { name: "Patient portal", org: "Pinecrest Clinics", value: 11700, prob: 100, close: "2026-09-12", stage: "Won" },
  { name: "Spare parts", org: "Granite Tools", value: 7500, prob: 100, close: "2026-09-04", stage: "Won" },
  { name: "Yard management", org: "Bluewater Logistics", value: 16500, prob: 100, close: "2026-08-19", stage: "Won" },
  { name: "Dock sensors", org: "Bluewater Logistics", value: 13200, prob: 100, close: "2026-07-28", stage: "Won" },
  { name: "Gift cards", org: "Harbor Retail", value: 8200, prob: 100, close: "2026-07-09", stage: "Won" },
  { name: "Self-checkout kiosks", org: "Orchard Market", value: 7800, prob: 0, close: "2026-11-05", stage: "Lost" },
  { name: "Analytics pilot", org: "Cobalt Software", value: 11000, prob: 0, close: "2026-10-16", stage: "Lost" },
];

const MONTHS = [
  { key: "2026-07", label: "Jul 2026" },
  { key: "2026-08", label: "Aug 2026" },
  { key: "2026-09", label: "Sep 2026" },
  { key: "2026-10", label: "Oct 2026" },
  { key: "2026-11", label: "Nov 2026" },
  { key: "2026-12", label: "Dec 2026 (to date)" },
];

const ACTIVITY = [
  { date: "1 Dec", type: "Stage change", text: "Driver app (Summit Freight) moved from Negotiation to Won" },
  { date: "1 Dec", type: "Stage change", text: "ERP rollout (Granite Tools) moved from Proposal to Negotiation" },
  { date: "1 Dec", type: "Call", text: "Priya Shah, Orchard Market: questions on loyalty program pricing" },
  { date: "30 Nov", type: "Email", text: "Tom Becker, Acme Corp: renewal proposal sent" },
  { date: "28 Nov", type: "Note", text: "MES integration (Northwind): IT review booked for 9 Dec" },
];

const FOLLOW_UPS = [
  { due: "25 Nov", state: "overdue", text: "Send revised quote to Dana Ruiz, Cobalt Software" },
  { due: "29 Nov", state: "overdue", text: "Confirm route planning scope with Summit Freight" },
  { due: "3 Dec", state: "due", text: "Call Priya Shah about loyalty program terms" },
  { due: "5 Dec", state: "due", text: "Check in with Kestrel Health on intake forms" },
  { due: "1 Dec", state: "done", text: "Book demo with Brightline Logistics" },
];

// ---------- derived numbers ----------

const isOpen = (d) => d.stage !== "Won" && d.stage !== "Lost";
const isLate = (d) => isOpen(d) && d.close < TODAY;
const expected = (d) => (d.value * d.prob) / 100;
const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

function stageTotals(stage) {
  const ds = DEALS.filter((d) => d.stage === stage);
  return { deals: ds, count: ds.length, value: sum(ds, (d) => d.value), expected: sum(ds, expected) };
}

const OPEN = (() => {
  const ds = DEALS.filter(isOpen);
  return { count: ds.length, value: sum(ds, (d) => d.value), expected: sum(ds, expected), late: ds.filter(isLate).length };
})();

const WON_BY_MONTH = MONTHS.map((m) => {
  const ds = DEALS.filter((d) => d.stage === "Won" && d.close.startsWith(m.key));
  return { ...m, revenue: sum(ds, (d) => d.value), count: ds.length };
});

// Value reaching each stage: open deals currently at that stage or further along.
const FUNNEL = OPEN_STAGES.map((s, i) => {
  const later = OPEN_STAGES.slice(i).map((x) => x.key);
  const ds = DEALS.filter((d) => later.includes(d.stage));
  return { ...s, value: sum(ds, (d) => d.value), count: ds.length };
});

// ---------- formatting ----------

const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const moneyK = (n) => (n === 0 ? "$0" : "$" + Math.round(n / 1000) + "k");
function shortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const opts = { day: "numeric", month: "short" };
  if (y !== 2026) opts.year = "numeric";
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", opts);
}

// ---------- SVG charts ----------

// Month axis label; a partial month puts "(to date)" on a second line.
function monthLabel(x, y, label, short, theme) {
  const [main, note] = label.split(" (");
  const text = short ? main.replace(" 2026", "") : main;
  let s = `<text x="${x}" y="${y}" text-anchor="middle" class="axis-label" fill="${theme.muted}">${text}`;
  if (note) s += `<tspan x="${x}" dy="14" font-size="11">(${note}</tspan>`;
  return s + "</text>";
}
// theme: { ink, muted, grid, line, fill, bar, panel }

function lineChart({ w = 560, h = 240, theme, tooltipIndex = null, shortLabels = false }) {
  const pad = { l: 64, r: 44, t: 16, b: 44 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = 60000, ticks = [0, 20000, 40000, 60000];
  const x = (i) => pad.l + (iw * i) / (WON_BY_MONTH.length - 1);
  const y = (v) => pad.t + ih - (ih * v) / max;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by close month">`;
  ticks.forEach((t) => {
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${theme.grid}" stroke-width="1"/>`;
    s += `<text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="axis-num" fill="${theme.muted}">${moneyK(t)}</text>`;
  });
  s += `<text transform="translate(14 ${pad.t + ih / 2}) rotate(-90)" text-anchor="middle" class="axis-title" fill="${theme.muted}">Revenue won ($)</text>`;
  WON_BY_MONTH.forEach((m, i) => {
    s += monthLabel(x(i), h - pad.b + 20, m.label, shortLabels, theme);
  });
  const pts = WON_BY_MONTH.map((m, i) => `${x(i)},${y(m.revenue)}`).join(" ");
  s += `<polygon points="${pad.l},${y(0)} ${pts} ${x(WON_BY_MONTH.length - 1)},${y(0)}" fill="${theme.fill}"/>`;
  s += `<polyline points="${pts}" fill="none" stroke="${theme.line}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  WON_BY_MONTH.forEach((m, i) => {
    const last = i === WON_BY_MONTH.length - 1;
    s += `<circle cx="${x(i)}" cy="${y(m.revenue)}" r="${last ? 5 : 4.5}" fill="${last ? theme.panel : theme.line}" stroke="${theme.line}" stroke-width="2.5"/>`;
  });
  if (tooltipIndex !== null) {
    const m = WON_BY_MONTH[tooltipIndex];
    const tx = x(tooltipIndex), ty = y(m.revenue);
    const text = `Revenue won, ${m.label}: ${money(m.revenue)}`;
    const tw = text.length * 6.6 + 20;
    s += `<line x1="${tx}" x2="${tx}" y1="${ty}" y2="${y(0)}" stroke="${theme.muted}" stroke-dasharray="3 3"/>`;
    const left = tx - tw - 12 < pad.l ? tx + 12 : tx - tw - 12;
    s += `<g transform="translate(${left} ${ty - 14})"><rect width="${tw}" height="28" rx="8" fill="${theme.ink}"/>`;
    s += `<text x="10" y="18" class="tip" fill="${theme.panel}">${text}</text></g>`;
  }
  return s + "</svg>";
}

function barChart({ w = 560, h = 240, theme, shortLabels = false }) {
  const pad = { l: 64, r: 16, t: 16, b: 44 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = 4;
  const slot = iw / WON_BY_MONTH.length, bw = Math.min(44, slot * 0.5);
  const y = (v) => pad.t + ih - (ih * v) / max;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won by close month">`;
  for (let t = 0; t <= max; t++) {
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${theme.grid}" stroke-width="1"/>`;
    s += `<text x="${pad.l - 10}" y="${y(t) + 4}" text-anchor="end" class="axis-num" fill="${theme.muted}">${t}</text>`;
  }
  s += `<text transform="translate(14 ${pad.t + ih / 2}) rotate(-90)" text-anchor="middle" class="axis-title" fill="${theme.muted}">Deals won</text>`;
  WON_BY_MONTH.forEach((m, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const top = y(m.count);
    const r = 6;
    if (m.count > 0) {
      s += `<path d="M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z" fill="${theme.bar}"/>`;
    }
    s += `<text x="${cx}" y="${top - 7}" text-anchor="middle" class="axis-num strong" fill="${theme.ink}">${m.count}</text>`;
    s += monthLabel(cx, h - pad.b + 20, m.label, shortLabels, theme);
  });
  return s + "</svg>";
}

// Funnel as horizontal bars, centred, width proportional to value reaching the stage.
function funnelChart({ w = 520, rowH = 44, theme, labelW = 110, valueW = 96 }) {
  const max = FUNNEL[0].value;
  const bwMax = w - labelW - valueW - 16;
  const h = FUNNEL.length * rowH;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Open pipeline value by stage">`;
  FUNNEL.forEach((f, i) => {
    const bw = Math.max(24, (bwMax * f.value) / max);
    const x = labelW + (bwMax - bw) / 2;
    const yy = i * rowH + 6;
    s += `<text x="0" y="${yy + rowH / 2}" class="axis-label strong" fill="${theme.ink}">${f.key}</text>`;
    s += `<rect x="${x}" y="${yy}" width="${bw}" height="${rowH - 12}" rx="8" fill="${f.color}"/>`;
    s += `<text x="${w}" y="${yy + rowH / 2 - 1}" text-anchor="end" class="axis-num strong" fill="${theme.ink}">${money(f.value)}</text>`;
  });
  return s + "</svg>";
}
