// Line and bar charts for the longer ranges. Tap or drag on one to read any point.
import { esc, round2, ukDate } from "../util.js";
import { change, smooth } from "../trends.js";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const L = 36, R = 340, T = 14, B = 158;
const text = (x, y, t, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}">${esc(t)}</text>`;
const f1 = n => +n.toFixed(1);

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
function scale(lo, hi, zero) {
  if (zero) lo = Math.min(0, lo);
  if (hi - lo < 1e-9) { hi += Math.max(1, Math.abs(hi) * .1); if (!zero) lo -= Math.max(1, Math.abs(lo) * .1); }
  const raw = (hi - lo) / 3.5, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(m => m * p >= raw) * p;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, ticks = [];
  for (let v = a; v <= b + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { y: v => B - (v - a) / (b - a) * (B - T), ticks };
}
const short = v => Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(+v.toFixed(2));
const grid = (s, unit = "") => s.ticks.map(v => `<line x1="${L}" x2="${R}" y1="${f1(s.y(v))}" y2="${f1(s.y(v))}"/>${text(L - 5, f1(s.y(v)) + 4, short(v) + unit, "end")}`).join("");

/** Month names along the bottom, thinned so they never touch. */
function months(from, to, x) {
  const marks = [], d = new Date(from * 864e5); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
  for (; d / 864e5 <= to; d.setUTCMonth(d.getUTCMonth() + 1)) marks.push([d / 864e5, d.getUTCMonth(), d.getUTCFullYear()]);
  const every = Math.ceil(marks.length / 6);
  return marks.filter((_, i) => i % every === 0).map(([day, m, y]) => text(f1(x(day)), B + 16, m === 0 || marks.length > 12 ? `${MONTHS[m]} ${String(y).slice(2)}` : MONTHS[m])).join("");
}

/** points: { date, day, v, say, pb }. o: { name, unit, lower, zero, signed } */
export function trendChart(id, points, o) {
  if (points.length < 2) return `<p>${points.length ? `${o.dot ?? "One session"} so far: ${round2(+points[0].v.toFixed(1))}${o.unit}. The line starts with the next one.` : "Nothing recorded in this time. Try a longer range."}</p>`;
  const line = smooth(points), vs = [...points, ...(line ?? [])].map(p => p.v), s = scale(Math.min(...vs), Math.max(...vs), o.zero);
  const a = points[0].day, z = points.at(-1).day, x = d => L + 8 + (d - a) / (z - a || 1) * (R - L - 16), path = (line ?? points).map((p, i) => `${i ? "L" : "M"}${f1(x(p.day))} ${f1(s.y(p.v))}`).join("");
  const num = v => `${o.signed && v > 0 ? "+" : ""}${round2(+v.toFixed(o.signed ? 0 : 1))}${o.unit}`;
  const small = points.length > 40 ? 2.5 : 3.5, c = change(points), best = points.reduce((m, p) => (o.lower ? p.v < m.v : p.v > m.v) ? p : m);
  const dots = points.map(p => `<circle class="${p.pb ? "pb" : ""}" cx="${f1(x(p.day))}" cy="${f1(s.y(p.v))}" r="${p.pb ? small + 1 : small}" data-read="${esc(`${ukDate(p.date)}: ${num(p.v)}${p.say ? ` (${p.say})` : ""}${p.pb ? ". Personal best" : ""}`)}"/>`);
  const by = c.by, about = c.about ? "about " : "", amount = o.signed ? "" : `${round2(Math.abs(+by.toFixed(1)))}${o.unit}${c.percent !== null && !["reps", "s"].includes(o.unit.trim()) && !o.lower ? ` (${Math.abs(Math.round(c.percent))}%)` : ""}`;
  const verdict = o.signed ? (Math.abs(by) < .5 ? "Holding steady" : `${c.about ? "About " : ""}${Math.abs(Math.round(by))}% ${by >= 0 ? "stronger" : "weaker"}`) : Math.abs(by) < .05 ? "Holding steady" : `${by > 0 ? "Up" : "Down"} ${about}${amount}${o.lower && by < 0 ? ", which is progress" : ""}`;
  return `<div class="trend"><p class="verdict">${verdict}</p>
    <svg class="chart" data-trend viewBox="0 0 352 180" role="img" aria-label="${esc(`${o.name}. ${verdict} over this time.`)}">${grid(s, o.signed ? "%" : "")}${months(a, z, x)}<line class="cross" x1="0" x2="0" y1="${T}" y2="${B}" visibility="hidden"/>
      <path class="thread" d="${path}"/>${dots.join("")}</svg>
    <p class="read" aria-live="polite" data-rest="${esc(o.best === false ? `Latest: ${num(points.at(-1).v)}, ${ukDate(points.at(-1).date)}` : `Best: ${num(best.v)}, ${ukDate(best.date)}`)}">${o.best === false ? `Latest: ${num(points.at(-1).v)}, ${ukDate(points.at(-1).date)}` : `Best: ${num(best.v)}, ${ukDate(best.date)}`}</p>
    <div class="key"><span><i class="dot"></i>${o.dot ?? "One session"}</span>${points.some(p => p.pb) ? `<span><i class="dot pb"></i>Personal best</span>` : ""}${line ? `<span><i class="thread"></i>Trend</span>` : ""}</div>
    <details data-id="tr-${esc(id)}"><summary>Show figures</summary><div class="scroll"><table><tr><th>Date</th><th>${esc(o.short ?? o.name)}</th>${points.some(p => p.say) ? "<th>Set</th>" : ""}</tr>${[...points].reverse().map(p => `<tr><td>${ukDate(p.date)}</td><td>${num(p.v)}</td>${points.some(q => q.say) ? `<td>${esc(p.say)}</td>` : ""}</tr>`).join("")}</table></div></details></div>`;
}

export function workChart({ by, bars }) {
  if (!bars.some(b => b.v)) return "<p>No weight lifted in this time. Try a longer range.</p>";
  const s = scale(0, Math.max(...bars.map(b => b.v)), true), gw = (R - L) / bars.length, w = Math.min(24, gw - 2), full = bars.filter(b => !b.now), mean = full.length ? full.reduce((a, b) => a + b.v, 0) / full.length : 0;
  const name = b => by === "month" ? `${MONTHS[+b.date.slice(5, 7) - 1]} ${b.date.slice(0, 4)}` : `Week of ${ukDate(b.date)}`, kg = v => `${Math.round(v).toLocaleString("en-GB")} kg`;
  const every = Math.ceil(bars.length / 6), rest = mean ? `Average: ${kg(mean)} a ${by}` : `This ${by} so far: ${kg(bars.at(-1).v)}`;
  const g = bars.map((b, i) => { const x = L + i * gw + (gw - w) / 2, y = s.y(b.v), h = B - y;
    return `<rect class="work ${b.now ? "now" : ""}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${Math.min(3, w / 3)}" data-read="${esc(`${name(b)}${b.now ? " so far" : ""}: ${kg(b.v)} in ${b.n} workout${b.n === 1 ? "" : "s"}`)}" data-x="${f1(x + w / 2)}"/>${i % every === 0 ? text(f1(x + w / 2), B + 16, by === "month" ? `${MONTHS[+b.date.slice(5, 7) - 1]}${bars.length > 12 ? ` ${b.date.slice(2, 4)}` : ""}` : ukDate(b.date).slice(0, 5)) : ""}`; }).join("");
  return `<div class="trend"><svg class="chart" data-trend viewBox="0 0 352 180" role="img" aria-label="Weight lifted each ${by}. ${rest}">${grid(s)}<line class="cross" x1="0" x2="0" y1="${T}" y2="${B}" visibility="hidden"/>${g}</svg>
    <p class="read" aria-live="polite" data-rest="${esc(rest)}">${esc(rest)}</p>${bars.at(-1).now ? `<div class="key"><span><i class="work"></i>Full ${by}</span><span><i class="work now"></i>This ${by} so far</span></div>` : ""}
    <details data-id="tr-work"><summary>Show figures</summary><div class="scroll"><table><tr><th>${by === "month" ? "Month" : "Week of"}</th><th>Weight lifted</th><th>Workouts</th></tr>${[...bars].reverse().map(b => `<tr><td>${by === "month" ? name(b) : ukDate(b.date)}</td><td>${kg(b.v)}</td><td>${b.n}</td></tr>`).join("")}</table></div></details></div>`;
}

/** Show the figure nearest the finger. */
export function readChart(svg, clientX) {
  const box = svg.getBoundingClientRect(), x = (clientX - box.left) / box.width * 352, at = m => +(m.dataset.x ?? m.getAttribute("cx"));
  const m = [...svg.querySelectorAll("[data-read]")].reduce((a, b) => !a || Math.abs(at(b) - x) < Math.abs(at(a) - x) ? b : a, null); if (!m) return;
  svg.querySelector(".on")?.classList.remove("on"); m.classList.add("on");
  const c = svg.querySelector(".cross"); c.setAttribute("x1", at(m)); c.setAttribute("x2", at(m)); c.setAttribute("visibility", "visible");
  svg.parentElement.querySelector(".read").textContent = m.dataset.read;
}
