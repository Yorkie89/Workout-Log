// Rules for sets, totals, history and feedback. No screen code, so this can be tested on its own.
import { clock, isoDate, monday, fromIso, newId, round2, toNumber } from "./util.js";

/* ---------- building and checking sets ---------- */
export const setsFor = (e, no) => (e.side ? ["L", "R"] : [""]).map(side => ({ no, side, kg: "", r: "", sec: "", d: false }));

/** A copy of the exercise as it is today, so later edits never change old records. */
export const snapshot = (x, count) => ({
  id: x.id, name: x.name, type: x.type, target: x.target, count: x.count ?? 1, side: !!x.side, ...(x.load ? { load: true } : {}), assist: false,
  sets: Array.from({ length: count }, (_, i) => setsFor(x, i + 1)).flat(),
});

/** end = when it finishes, left = seconds held while paused, total = full length for the progress bar. */
export const noTimer = () => ({ end: 0, left: 0, total: 0 });

export function newWorkout(session, lib, log) {
  const w = {
    id: newId(), sessionId: session.id, name: session.name, mode: session.mode, rounds: session.count,
    rest: session.rest, roundRest: session.roundRest, startedAt: Date.now(), pausedAt: 0, pausedFor: 0,
    showLast: false, timer: noTimer(),
    ex: session.ex.filter(x => lib[x.id]).map(x => snapshot({ ...lib[x.id], target: x.target || lib[x.id].target }, session.count)),
  };
  // Start with the assisted switch where it was left last time.
  w.ex.forEach(e => { if (e.type === "a") e.assist = !!lastRecord(e.id, w.sessionId, log)?.assist; });
  return w;
}

export const needsKg = e => e.type === "w" || !!e.load;
export const isComplete = (e, s) => e.type === "t"
  ? toNumber(s.sec) > 0 && (!e.load || toNumber(s.kg) !== null)
  : toNumber(s.r) > 0 && (!needsKg(e) || toNumber(s.kg) !== null);
export const hasFigures = s => [s.kg, s.r, s.sec].some(v => toNumber(v) !== null);

/* ---------- last time ---------- */
const didAny = e => e.sets.some(s => s.d);
/** Most recent time this exercise was actually done: in the same session if possible, otherwise in any. */
export function lastRecord(exId, sessionId, log) {
  const find = list => { for (const w of list) { const e = w.ex.find(x => x.id === exId && didAny(x)); if (e) return e; } };
  return find(log.filter(w => w.sessionId === sessionId)) ?? find(log) ?? null;
}
/** Grey figures for one set. If last time had fewer sets, use its final one. */
export function lastSet(e, s, sessionId, log) {
  const last = lastRecord(e.id, sessionId, log);
  if (!last || !!last.assist !== !!e.assist) return null;
  const done = last.sets.filter(x => x.d && x.side === s.side);
  return done.find(x => x.no === s.no) ?? done.filter(x => x.no < s.no).at(-1) ?? null;
}
/** What the set would hold if ticked now: typed figures first, then grey ones for any blanks. */
export function withLast(e, s, last) {
  const fill = f => toNumber(s[f]) !== null || !last || last[f] === null ? s[f] : String(last[f]);
  return e.type === "t" ? { ...s, ...(e.load ? { kg: fill("kg") } : {}), sec: fill("sec") } : { ...s, kg: fill("kg"), r: fill("r") };
}

/* ---------- time ---------- */
export const elapsed = (w, now = Date.now()) =>
  Math.max(0, Math.floor(((w.pausedAt || now) - w.startedAt - w.pausedFor) / 1000));
export const elapsedText = w => clock(elapsed(w));

/** Seconds of rest due after ticking set s, or 0. */
export function restAfter(w, e, s) {
  const all = w.ex.flatMap(x => x.sets);
  if (w.pausedAt || all.every(x => x.d)) return 0;                                  // finished: nothing to rest for
  if (e.side && !e.sets.filter(x => x.no === s.no).every(x => x.d)) return 0;       // other side still to do
  return w.mode === "circuit" && all.filter(x => x.no === s.no).every(x => x.d) ? w.roundRest : w.rest;
}

/* ---------- finishing ---------- */
export function review(w) {
  const rows = w.ex.flatMap(e => e.sets.map(s => ({ e, s })));
  return {
    done: rows.filter(x => x.s.d).length,
    ready: rows.filter(x => !x.s.d && isComplete(x.e, x.s)),                        // figures typed, not ticked
    partial: rows.filter(x => !x.s.d && hasFigures(x.s) && !isComplete(x.e, x.s)).length,
    blank: rows.filter(x => !x.s.d && !hasFigures(x.s)).length,
  };
}
const toStored = s => ({ no: s.no, side: s.side, kg: toNumber(s.kg), r: toNumber(s.r), sec: toNumber(s.sec), d: s.d });
const toTyped = s => ({ ...s, kg: s.kg === null ? "" : String(s.kg), r: s.r === null ? "" : String(s.r), sec: s.sec === null ? "" : String(s.sec) });

export const finished = w => ({
  id: w.id, sessionId: w.sessionId, name: w.name, mode: w.mode, rounds: w.rounds, startedAt: w.startedAt,
  date: isoDate(new Date(w.startedAt)), mins: Math.round(elapsed(w) / 60), savedAt: Date.now(),
  ex: w.ex.map(e => ({ ...e, sets: e.sets.map(toStored) })),
});
export const forEditing = w => ({ ...structuredClone(w), mins: String(w.mins), ex: w.ex.map(e => ({ ...e, sets: e.sets.map(toTyped) })) });
export const fromEditing = w => ({ ...w, mins: toNumber(w.mins) ?? 0, savedAt: Date.now(), ex: w.ex.map(e => ({ ...e, sets: e.sets.map(toStored) })) });

/* ---------- totals ---------- */
export function totals(w) {
  let kg = 0, r = 0, n = 0;
  for (const e of w.ex) {
    const done = e.sets.filter(s => s.d);
    n += new Set(done.map(s => s.no)).size; // left and right count as one set
    if (e.type === "t") continue;
    for (const s of done) {
      r += s.r ?? 0;
      if (!e.assist) kg += (s.kg ?? 0) * (s.r ?? 0) * (e.type === "w" ? e.count : 1);
    }
  }
  return { kg: Math.round(kg), r, n, min: w.mins };
}
/** That week's workouts, oldest first. */
export const inWeek = (log, start) => log.filter(w => +monday(fromIso(w.date)) === +start).reverse();

/** The session to suggest: of the favourites, or built-in ones, or all, the one done longest ago. */
export function nextSession(sessions, fav, log) {
  const pool = sessions.filter(t => fav[t.id]), builtIn = sessions.filter(t => t.builtIn), list = pool.length ? pool : builtIn.length ? builtIn : sessions;
  const last = t => log.find(w => w.sessionId === t.id)?.startedAt ?? 0;
  return [...list].sort((a, b) => last(a) - last(b))[0];
}
/** Rep targets: "10", or a range such as "8–12". Returns null if it isn't one. */
export function tidyTarget(text) {
  const m = /^\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?\s*$/.exec(text);
  return m && +m[1] > 0 && (!m[2] || +m[2] > +m[1]) ? m[2] ? `${+m[1]}–${+m[2]}` : String(+m[1]) : null;
}

/* ---------- history and feedback ---------- */
const max = a => a.length ? Math.max(...a) : null;
function best(e) {
  const d = e.sets.filter(s => s.d), kgs = d.map(s => s.kg).filter(v => v !== null);
  const kg = !kgs.length ? null : e.assist ? Math.min(...kgs) : Math.max(...kgs); // least help is best
  return {
    kg, n: new Set(d.map(s => s.no)).size,
    r: e.type === "t" ? null : max(d.filter(s => kg === null || s.kg === kg).map(s => s.r)),
    sec: e.type === "t" ? max(d.map(s => s.sec)) : null,
  };
}
/** Every time an exercise was done, oldest first. */
export const history = (exId, log) => log
  .flatMap(w => w.ex.filter(e => e.id === exId && didAny(e)).map(e => ({ e, date: w.date, ...best(e) }))).reverse();

export function feedback(h) {
  const c = h.at(-1), p = h.at(-2), e = c.e, f = e.type === "t" ? "sec" : "r", unit = e.type === "t" ? " s" : " reps";
  let a = "First record. This is your starting point.";
  if (p) {
    const dk = round2((c.kg ?? 0) - (p.kg ?? 0)), dv = c[f] - p[f], amount = `${Math.abs(dk)} kg`;
    if (!!p.e.assist !== !!e.assist) a = e.assist ? "Done with assistance this time." : "Done without assistance this time.";
    else if (dk && e.assist) a = dk < 0 ? `${amount} less assistance than last time. That is progress.` : `${amount} more assistance than last time.`;
    else if (dk) a = `Weight ${dk > 0 ? "up" : "down"} ${amount}${needsKg(e) && e.count > 1 ? " each" : ""} since last time.`;
    else a = dv > 0 ? `Up ${dv}${unit} since last time.` : dv < 0 ? `Down ${-dv}${unit} on last time. One lower session is normal.` : "Matched last time.";
  }
  const top = +String(e.target).split("–").pop();
  if (!e.sets.every(s => s.d && s[f] >= top)) return `${a} Next time, aim to build towards ${top}${unit} on every set.`;
  const next = e.type === "t" ? "a few more seconds" : e.assist ? "a little less assistance" : e.type === "w" ? "a slightly heavier weight" : "a harder variation or an extra rep";
  const controlled = e.type === "t" ? "controlled" : "controlled, with 2–3 reps in reserve";
  return `${a} Every set reached ${top}${unit}. If it felt ${controlled}, try ${next} next time.`;
}

/* ---------- example data ---------- */
/** Six months of made-up sessions for looking at the dashboard. Never saved. */
export function exampleLog(sessions, lib) {
  const start = monday(new Date()), out = [], WEEKS = 26;
  const wobble = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }; // the same every time
  for (let wk = 0; wk < WEEKS; wk++) sessions.forEach((t, q) => {
    const d = new Date(start); d.setDate(d.getDate() - (WEEKS - 1 - wk) * 7 + [0, 1, 3, 5][q]);
    if (d > new Date() || (wk === WEEKS - 4 && q === 3) || (wk < WEEKS - 6 && wobble(wk * 4 + q) < .12)) return;
    const rounds = wk < 2 ? 2 : 3;
    const ex = t.ex.map(({ id }, x) => {
      const e = snapshot(lib[id], rounds), [lo, hi = lo + 2] = e.target.split("–").map(Number), at = wk + x, off = wobble(wk * 31 + q * 7 + x) < .25 ? 1 : 0;
      // Build reps up through the range, then add weight and start again.
      const kg = 12 + (x % 3) * 4 + 2 * Math.floor(at / 10), r = Math.min(hi, lo + Math.round((hi - lo) * (at % 10) / 9)) - off;
      e.sets = e.sets.map(s => ({ ...s, d: true, kg: needsKg(e) ? kg : null, r: e.type === "t" ? null : e.type === "a" ? 4 + Math.floor(wk / 5) - off : Math.max(1, r - (s.no === 3 ? 1 : 0)), sec: e.type === "t" ? 30 + wk - off * 4 : null }));
      return e;
    });
    out.push({ id: `example-${wk}-${q}`, sessionId: t.id, name: t.name, mode: "circuit", rounds, date: isoDate(d), startedAt: +d, mins: (rounds === 2 ? 31 : 43) + (wk + q) % 4, ex });
  });
  return out.reverse();
}
/** Made-up weigh-ins to go with it. */
export const exampleWeights = () => Array.from({ length: 26 }, (_, i) => { const d = monday(new Date()); d.setDate(d.getDate() - (25 - i) * 7); return { date: isoDate(d), kg: round2(84 - i * .14 + Math.sin(i * 2.1) * .5) }; });
