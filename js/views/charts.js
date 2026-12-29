// Weight and reps on two axes, grouped by date and set.
import { needsKg } from "../logic.js";
import { esc, ukDate } from "../util.js";

export function exerciseChart(full) {
  const e = full.at(-1).e, timed = e.type === "t", f = timed ? "sec" : "r", unit = timed ? "secs" : "reps";
  // Assistance and added weight mean opposite things, so never share a chart.
  const h = full.filter(x => !!x.e.assist === !!e.assist).slice(-6);
  const data = h.map(x => {
    const by = {};
    for (const s of x.e.sets.filter(s => s.d)) {
      const v = { kg: s.kg ?? 0, v: s[f] ?? 0 }, o = by[s.no];
      by[s.no] = o ? { kg: Math.max(o.kg, v.kg), v: Math.min(o.v, v.v) } : v;
    }
    return { date: x.date, sets: Object.entries(by) };
  });
  const all = data.flatMap(d => d.sets.map(s => s[1]));
  const top = k => Math.max(1, Math.ceil(Math.max(...all.map(s => s[k])) * 1.1 / 4)) * 4;
  const K = top("kg"), R = top("v"), hasKg = all.some(s => s.kg), gw = 292 / data.length, y = (v, m) => 170 - v / m * 150;
  const text = (x, yy, t, a = "middle", c = "") => `<text x="${x}" y="${yy}" text-anchor="${a}" class="${c}">${esc(t)}</text>`;
  let g = [0, 1, 2, 3, 4].map(q => {
    const yy = 170 - q * 37.5;
    return `<line x1="30" x2="322" y1="${yy}" y2="${yy}"/>${hasKg ? text(24, yy + 4, K * q / 4, "end", "kg") : ""}${text(328, yy + 4, R * q / 4, "start", "rep")}`;
  }).join("");
  data.forEach((d, i) => {
    const x0 = 30 + i * gw, n = d.sets.length || 1, w = Math.min(18, (gw - 8) / n), pad = (gw - w * n) / 2;
    if (i % 2) g += `<rect class="band" x="${x0}" y="20" width="${gw}" height="182"/>`;
    d.sets.forEach(([no, s], j) => {
      const x = x0 + pad + j * w;
      if (hasKg) g += `<rect class="kg" x="${x + 1}" y="${y(s.kg, K)}" width="${w - 2}" height="${170 - y(s.kg, K)}" rx="2"/>`;
      g += `<rect class="rep" x="${x + w * .3}" y="${y(s.v, R)}" width="${w * .4}" height="${170 - y(s.v, R)}" rx="1.5"/>${text(x + w / 2, 183, no)}`;
    });
    g += text(x0 + gw / 2, 199, ukDate(d.date).slice(0, 5));
  });
  const each = needsKg(e) && e.count > 1 ? " each" : "", kgName = e.assist ? "Assistance, kg (left, lower is better)" : `Weight, kg${each} (left)`;
  const say = s => (s.kg ? `${s.kg} kg${each} × ` : "") + s.v + (timed ? " s" : "");
  return `<div class="key">${hasKg ? `<span><i class="kg"></i>${kgName}</span>` : ""}<span><i class="rep"></i>${unit} (right)</span></div>
    <svg class="chart" viewBox="0 0 352 206" role="img" aria-label="${kgName} and ${unit} for each set by date">${g}</svg>
    <p>Latest: ${data.at(-1).sets.map(([, s]) => say(s)).join(", ")}</p>
    <details data-id="fig-${esc(e.id)}"><summary>Show figures</summary>${[...data].reverse().map(d => `<p>${ukDate(d.date)}: ${d.sets.map(([no, s]) => `set ${no}, ${say(s)}`).join("; ")}</p>`).join("")}</details>`;
}
