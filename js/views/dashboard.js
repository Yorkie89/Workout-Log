import { S, UI, activeProgramme, allSessions, colourOf, library, programmeProgress, weekTarget } from "../state.js";
import { SESSIONS } from "../data.js";
import { REMIND_AFTER } from "../config.js";
import { schedule } from "../programme.js";
import { programmePanel } from "./programme.js";
import { exampleLog, exampleWeights, feedback, history, inWeek, nextSession, totals } from "../logic.js";
import { esc, monday, plural, ukDate } from "../util.js";
import { exerciseChart } from "./charts.js";
import { RANGES, inRange, overall, overallIn, series, work } from "../trends.js";
import { trendChart, workChart } from "./trend.js";
import { KINDS, icon, options, segments, weekBar } from "./parts.js";

/** The last five weeks as small stacks, one plate for each workout. */
function pastWeeks(log) {
  const now = monday(new Date());
  if (log.length === inWeek(log, now).length) return ""; // nothing before this week yet
  return `<h2>Last five weeks</h2><div class="weeks">${[5, 4, 3, 2, 1].map(q => {
    const d = new Date(now); d.setDate(d.getDate() - q * 7);
    const done = inWeek(log, d);
    return `<div><span class="stack" aria-hidden="true">${done.slice(0, 7).map(w => `<i class="${colourOf(w.sessionId)}"></i>`).join("")}</span><b>${done.length}${weekTarget() ? `<small>/${weekTarget()}</small>` : ""}</b><small>${d.getDate()}/${d.getMonth() + 1}</small></div>`;
  }).join("")}</div>`;
}

const weighRow = () => { const w = S.weights.at(-1); return `<button class="link" data-a="page" data-k="weight"><span><b>Body weight: ${w.kg} kg</b><small>${ukDate(w.date)}. Tap to add today’s.</small></span>${icon("down")}</button>`; };

function hero(log) {
  const start = monday(new Date()), n = inWeek(log, start).length, target = weekTarget(), left = target - n;
  const title = !target ? n ? `${plural(n, "workout")} this week` : "Ready when you are" : left > 0 ? `${left} to go this week` : left ? `${n} this week` : "Bar loaded";
  const p = activeProgramme(), g = p && programmeProgress(p), when = p ? schedule(p, S.log).when : "";
  const t = p && !g.finished ? allSessions().find(x => x.id === g.next) : p ? null : nextSession(allSessions(), S.fav, log);
  return `<section class="hero"><h1>${title}</h1>${weekBar(log, start)}
    ${t ? `<button class="next ${colourOf(t.id)}" data-a="start" data-k="${esc(t.id)}"><span><small>Next up${when ? `, ${when}` : ""}</small><b>${esc(t.name)}</b><small>${KINDS[t.mode]}, ${plural(t.ex.length, "exercise")}</small></span><strong>Start</strong></button>` : p && g.finished ? "" : `<button class="big go" data-a="newWorkout">Create a workout</button>`}
    ${p ? programmePanel(p, g) : `<button class="link" data-a="${S.programmes.list.length ? "tab" : "page"}" data-k="${S.programmes.list.length ? 1 : "readymade"}"><span><b>Follow a programme</b><small>${S.programmes.list.length ? "Carry on with one of yours, or pick a new one." : "Pick a ready-made one, or build your own."}</small></span>${icon("down")}</button>`}</section>`;
}

/** Recent sessions set by set, or one line over a longer time. x: history, oldest first. */
function progressChart(id, x, log, weights) {
  const range = S.prefs.range;
  if (range === "recent") return exerciseChart(x);
  const s = series(id, log, weights), side = x.at(-1).e.side;
  return `<p class="measure">${s.name}${side ? ", weaker side" : ""}</p>${trendChart(id, inRange(s.points, range), { ...s, short: { max: "Est. max", sec: "Time", reps: "Reps", assist: "Assistance", carry: "Kg × s" }[s.kind] })}
    ${s.rough ? "<p>A rough guide here, as most of these sets are over 12 reps. Watch the direction, not the number.</p>" : ""}
    ${s.needsWeight ? `<p>Add your body weight and assisted, unassisted and weighted sessions can share one line. <button class="small" data-a="page" data-k="weight">Add body weight</button></p>` : ""}`;
}
/** What the line means. Shown once with the longer ranges, folded away until wanted. */
const maxNote = () => `<details class="explain" data-id="explain"><summary>How this is worked out</summary>
  <p>For weighted exercises, the line shows your <b>estimated max</b>: the most you could probably lift once. It uses the Epley formula on your best set of each session.</p>
  <p class="formula">Estimated max = weight × (1 + reps ÷ 30)</p>
  <p>So 20 kg for 10 reps gives 26.7 kg. Doing more sets doesn’t raise it, but more weight or more reps does.</p>
  <p><b>It is most accurate when:</b></p>
  <ul><li>the set is 10 reps or fewer</li><li>you stop close to the point where you couldn’t do another rep</li><li>your effort and technique are much the same each time</li></ul>
  <p>If you usually stop 2–3 reps short, it reads low, but the trend still holds. Use it to follow your progress, not as a weight to try.</p>
  <p>Timed exercises show your longest time instead, or weight × seconds if you hold weights, and bodyweight ones your best reps. Pull-ups use the formula once you add your body weight.</p></details>`;
const ranges = () => segments("range", RANGES, S.prefs.range) + (S.prefs.range === "recent" ? "" : maxNote());

function overview(log, weights) {
  const range = S.prefs.range === "recent" ? "3" : S.prefs.range, show = UI.overall;
  let body;
  if (show === "strength") {
    const o = overall(log), p = overallIn(o, range);
    body = `<p class="measure">Average change in estimated max across ${plural(o.used, "weighted exercise")}</p>${trendChart("overall", p, { name: "Overall strength", short: "Change", unit: "%", signed: true, best: false, dot: "One week" })}${maxNote()}`;
  } else if (show === "work") body = `<p class="measure">How much you trained, not how strong you are</p>${workChart(work(log, range))}`;
  else body = weights.length ? `${weightChart(weights, range)}<button class="big" data-a="page" data-k="weight">Add or change</button>` : `<p>Nothing recorded yet.</p><button class="big go" data-a="page" data-k="weight">Add body weight</button>`;
  return `${segments("overall", [["strength", "Strength"], ["work", "Work done"], ["weight", "Body weight"]], show)}${body}`;
}
export const weightChart = (weights, range) => trendChart("weight", inRange(weights.map(w => ({ ...w, day: Date.parse(w.date) / 864e5, v: w.kg, say: "" })), range), { name: "Body weight", short: "Weight", unit: " kg", best: false, dot: "One weigh-in" });

function byWorkout(log, weights) {
  const names = new Map(log.map(w => [w.sessionId, w.name]).reverse());
  if (!names.has(UI.dashWorkout)) UI.dashWorkout = log[0].sessionId;
  const h = log.filter(w => w.sessionId === UI.dashWorkout).reverse(), c = totals(h.at(-1)), p = h.length > 1 && totals(h.at(-2));
  const stat = (f, name, unit = "") => {
    const d = p ? c[f] - p[f] : 0;
    return `<div><dt>${name}</dt><dd>${c[f].toLocaleString("en-GB")}<small>${unit}</small></dd><small>${!p ? "First session" : d ? `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toLocaleString("en-GB")} on last time` : "Same as last time"}</small></div>`;
  };
  const ids = [...new Set([...h].reverse().flatMap(w => w.ex.map(e => e.id)))];
  return `<label class="hide" for="dw">Workout</label><select id="dw" data-pick="dashWorkout">${options([...names].sort((a, b) => a[1].localeCompare(b[1])), UI.dashWorkout)}</select>
    <dl class="stats">${stat("kg", "Weight lifted", " kg")}${stat("r", "Total reps")}${stat("n", "Sets done")}${stat("min", "Minutes")}</dl>
    ${ids.map(id => {
      const x = history(id, [...h].reverse());
      return x.length ? `<section><h2>${esc(x.at(-1).e.name)}</h2>${x.at(-1).e.side && S.prefs.range === "recent" ? "<p>Each side: the lower reps are shown.</p>" : ""}${progressChart(id, x, [...h].reverse(), weights)}</section>` : "";
    }).join("")}`;
}

function byExercise(log, weights) {
  const names = new Map(log.flatMap(w => w.ex.filter(e => e.sets.some(s => s.d)).map(e => [e.id, e.name])).reverse()), last = log[0];
  if (!names.has(UI.dashExercise)) UI.dashExercise = last.ex.find(e => e.sets.some(s => s.d))?.id;
  const h = history(UI.dashExercise, log), show = v => v ?? "–", e = h.at(-1)?.e;
  if (!e) return "<p>No finished sets yet.</p>";
  return `<label class="hide" for="de">Exercise</label><select id="de" data-pick="dashExercise">${options([...names].sort((a, b) => a[1].localeCompare(b[1])), UI.dashExercise)}</select>
    ${progressChart(UI.dashExercise, h, log, weights)}<p>${esc(feedback(h))}</p>
    <div class="scroll"><table><tr><th>Date</th><th>${e.assist ? "Assist kg" : "Top kg"}</th><th>Best reps</th><th>Secs</th><th>Sets</th></tr>
    ${[...h].reverse().map(x => `<tr><td>${ukDate(x.date)}</td><td>${show(x.kg)}${x.e.assist && !e.assist ? " assist" : ""}</td><td>${show(x.r)}</td><td>${show(x.sec)}</td><td>${x.n}</td></tr>`).join("")}</table></div>
    <section><h2>Latest: ${esc(last.name)}, ${ukDate(last.date)}</h2>${last.ex.filter(e => e.sets.some(s => s.d)).map(e => `<div class="line"><b>${esc(e.name)}</b><p>${esc(feedback(history(e.id, log)))}</p></div>`).join("")}</section>`;
}

export const backupDue = () => {
  if (S.cloud?.state === "ok") return 0;
  const n = S.log.filter(w => (w.savedAt || w.startedAt) > S.lastBackup).length;
  return n >= REMIND_AFTER ? n : 0;
};
function reminder() {
  if (S.cloud && S.cloud.state !== "ok") return `<div class="note"><b>Automatic backup has stopped</b><p>${S.cloud.state === "clash" ? "Another device changed the backup in Dropbox." : "Dropbox needs you to sign in again."}</p><button data-a="page" data-k="backup">Sort it out</button></div>`;
  const n = backupDue();
  return n ? `<div class="note"><b>${plural(n, "workout")} not backed up</b><p>Your records are only on this device.</p><button data-a="quickBackup" ${UI.quick ? "" : "disabled"}>Back up now</button></div>` : "";
}

export function dashboard() {
  const demo = UI.demo && !S.log.length, log = demo ? exampleLog(SESSIONS, library()) : S.log, weights = demo ? exampleWeights() : S.weights;
  if (!log.length) return `${hero(log)}<p>Each workout adds a plate to the bar, and your progress will build up here.</p><button class="big" data-a="demo">See it with example data</button>`;
  return `${demo ? `<div class="note"><b>Example data</b><p>These figures are made up and are not saved.</p><button data-a="demo">Hide example data</button></div>` : reminder()}
    ${hero(log)}${pastWeeks(log)}${S.weights.length ? weighRow() : ""}<h2>Progress</h2>${segments("dashView", [[0, "By workout"], [1, "By exercise"], [2, "Overall"]], UI.dashView)}
    ${UI.dashView === 2 ? segments("range", RANGES.slice(1), S.prefs.range === "recent" ? "3" : S.prefs.range) : ranges()}
    ${[byWorkout, byExercise, overview][UI.dashView](log, weights)}`;
}
