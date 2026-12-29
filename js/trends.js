/*
  Long-term progress. No screen code.
  Estimated max uses the Epley formula: weight x (1 + reps / 30). It combines weight and reps, and extra sets
  don't inflate it. It assumes a set near your limit and is rougher above about 10 reps, so the direction
  matters more than the number.
*/
import { fromIso, inWeekKey, isoDate, monday, round2 } from "./util.js";
import { needsKg, totals } from "./logic.js";

export const estimatedMax = (kg, r) => !kg || !r ? 0 : r === 1 ? kg : kg * (1 + r / 30);
export const dayNo = iso => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const middle = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** Body weight on a date: the last one recorded by then, or the first one after it. */
export const bodyWeightAt = (weights, date) => (weights.filter(w => w.date <= date).at(-1) ?? weights[0])?.kg ?? null;

/** Best set of one session. Where left and right are logged, a set is as good as its weaker side. */
function bestSet(e, score) {
  const by = {};
  for (const s of e.sets.filter(s => s.d)) { const v = score(s), o = by[s.no]; if (!o || v < o.v) by[s.no] = { v, s }; }
  return Object.values(by).reduce((a, b) => !a || b.v > a.v ? b : a, null);
}

/**
  The one figure that best shows progress in an exercise.
  Returns { kind, name, unit, lower, rough, needsWeight, points: [{ date, day, v, say }] }, oldest first, one point a day.
*/
export function series(exId, log, weights) {
  const all = log.flatMap(w => w.ex.filter(e => e.id === exId && e.sets.some(s => s.d)).map(e => ({ e, date: w.date }))).reverse();
  if (!all.length) return null;
  const last = all.at(-1).e, each = needsKg(last) && last.count > 1 ? " each" : "";
  let kind, use = all, score, say, name, unit, lower = false, needsWeight = false;
  if (last.type === "w") {
    [kind, name, unit] = ["max", `Estimated max${each ? ", per dumbbell" : ""}`, " kg"];
    score = s => estimatedMax(s.kg, s.r); say = s => `${s.kg} kg${each} × ${s.r}`;
  } else if (last.load) {
    // Heavier usually means shorter, so neither figure alone shows progress.
    [kind, name, unit] = ["carry", "Weight × time (kg × seconds)", ""]; score = s => (s.kg ?? 0) * (s.sec ?? 0); say = s => `${s.kg} kg${each} for ${s.sec} s`;
  } else if (last.type === "t") {
    [kind, name, unit] = ["sec", "Longest time", " s"]; score = s => s.sec ?? 0; say = () => "";
  } else if (last.type === "a" && weights.length) {
    // With body weight known, assisted, unassisted and weighted all fit on one line.
    [kind, name, unit] = ["max", "Estimated max, body weight included", " kg"];
    score = (s, e, date) => estimatedMax(Math.max(0, bodyWeightAt(weights, date) + (e.assist ? -1 : 1) * (s.kg ?? 0)), s.r);
    say = (s, e) => `${s.kg ? `${s.kg} kg ${e.assist ? "assistance" : "added"}, ` : ""}${s.r} reps`;
  } else {
    needsWeight = last.type === "a"; use = all.filter(x => !!x.e.assist === !!last.assist);
    if (last.assist) { [kind, name, unit, lower] = ["assist", "Assistance used", " kg", true]; score = s => -(s.kg ?? 0); say = s => `${s.r} reps`; }
    else { [kind, name, unit] = ["reps", "Best reps in a set", " reps"]; score = s => s.r ?? 0; say = s => s.kg ? `with ${s.kg} kg added` : ""; }
  }
  const byDay = new Map(), reps = [];
  for (const { e, date } of use) {
    const b = bestSet(e, s => score(s, e, date)); if (!b) continue;
    const v = lower ? -b.v : b.v, o = byDay.get(date);
    if ((kind === "max" || kind === "carry") && !v) continue; // logged at 0 kg: nothing to estimate
    reps.push(b.s.r ?? 0);
    if (!o || (lower ? v < o.v : v > o.v)) byDay.set(date, { date, day: dayNo(date), v, say: say(b.s, e) });
  }
  const points = [...byDay.values()].sort((a, b) => a.day - b.day);
  let best = null;
  for (const p of points) { p.pb = best !== null && (lower ? p.v < best : p.v > best); if (best === null || p.pb) best = p.v; }
  return { kind, name, unit, lower, needsWeight, rough: kind === "max" && reps.length > 0 && middle(reps) > 12, points };
}

/* ---------- ranges ---------- */
export const RANGES = [["recent", "Recent"], ["3", "3 months"], ["6", "6 months"], ["all", "All"]];
export function rangeStart(range, now = new Date()) {
  if (range === "all") return "";
  const d = new Date(now); d.setMonth(d.getMonth() - Number(range));
  return isoDate(d);
}
export const inRange = (points, range, now) => { const s = rangeStart(range, now); return points.filter(p => p.date >= s); };

/**
  A smooth line through scattered sessions: at each point, a straight-line fit weighted towards its neighbours,
  so one good or bad day doesn't bend it. Needs 5 points; with fewer the dots are simply joined.
*/
export function smooth(points) {
  if (points.length < 5) return null;
  const width = Math.max(10, (points.at(-1).day - points[0].day) / 7);
  return points.map(({ day }) => {
    let w = 0, x = 0, y = 0, xx = 0, xy = 0;
    for (const p of points) { const d = p.day - day, k = Math.exp(-.5 * (d / width) ** 2); w += k; x += k * d; y += k * p.v; xx += k * d * d; xy += k * d * p.v; }
    const det = w * xx - x * x;
    return { day, v: det > 1e-9 ? (xx * y - x * xy) / det : y / w };
  });
}
/** Change across the range, from the smooth line where there is one. */
export function change(points) {
  if (points.length < 2) return null;
  const line = smooth(points) ?? points, a = line[0].v, b = line.at(-1).v;
  return { by: b - a, percent: a ? 100 * (b - a) / a : null, about: line !== points };
}

/**
  Overall strength: the average percentage change in estimated max across weighted exercises, week by week.
  Each week is compared with the one before using only exercises known in both, so starting a new exercise
  or dropping an old one never moves the line by itself.
*/
export function overall(log) {
  const ids = [...new Set(log.flatMap(w => w.ex.filter(e => e.type === "w").map(e => e.id)))], weeks = new Map();
  let used = 0;
  for (const id of ids) {
    const s = series(id, log, []); if (!s || s.kind !== "max") continue;
    const by = {};
    for (const p of s.points) { const k = inWeekKey(p.date); by[k] = Math.max(by[k] ?? 0, p.v); }
    if (Object.keys(by).length > 1) used++;
    for (const [k, v] of Object.entries(by)) { if (!weeks.has(k)) weeks.set(k, {}); weeks.get(k)[id] = v; }
  }
  const known = {}; let level = 0; const points = [];
  for (const k of [...weeks.keys()].sort()) {
    const now = weeks.get(k), steps = Object.keys(now).filter(id => known[id]).map(id => Math.log(now[id] / known[id]));
    // An exercise not trained this week hasn't changed, so it counts as no change.
    if (steps.length) level += steps.reduce((a, b) => a + b, 0) / Object.keys(known).length;
    Object.assign(known, now); points.push({ date: k, day: dayNo(k), level });
  }
  return { used, points };
}
/** As percentages, with the start of the range as nought. */
export function overallIn(o, range, now) {
  const p = inRange(o.points, range, now), base = p[0]?.level ?? 0;
  return p.map(x => ({ date: x.date, day: x.day, v: round2(100 * (Math.exp(x.level - base) - 1)), say: "" }));
}

/** Weight lifted, week by week, including weeks with nothing. Months once there are too many weeks to read. */
export function work(log, range, now = new Date()) {
  if (!log.length) return { by: "week", bars: [] };
  const first = [rangeStart(range, now), log.at(-1).date].sort().at(-1), thisWeek = isoDate(monday(now)), bars = [];
  for (const d = monday(fromIso(first)); isoDate(d) <= thisWeek; d.setDate(d.getDate() + 7)) bars.push({ date: isoDate(d), v: 0, n: 0, now: isoDate(d) === thisWeek });
  const at = Object.fromEntries(bars.map(b => [b.date, b]));
  for (const w of log) { const b = at[inWeekKey(w.date)]; if (b) { b.v += totals(w).kg; b.n++; } }
  if (bars.length <= 30) return { by: "week", bars };
  const months = {};
  for (const w of log.filter(w => w.date >= first)) { const k = `${w.date.slice(0, 7)}-01`; months[k] ??= { date: k, v: 0, n: 0, now: k.slice(0, 7) === isoDate(now).slice(0, 7) }; months[k].v += totals(w).kg; months[k].n++; }
  const out = [];
  for (const d = fromIso(`${first.slice(0, 7)}-01`); isoDate(d) <= isoDate(now); d.setMonth(d.getMonth() + 1)) out.push(months[isoDate(d)] ?? { date: isoDate(d), v: 0, n: 0, now: false });
  return { by: "month", bars: out };
}
