import { S, UI, library } from "../state.js";
import { SESSIONS } from "../data.js";
import { REMIND_AFTER, WEEK_TARGET } from "../config.js";
import { exampleLog, feedback, history, totals, workoutsInWeek } from "../logic.js";
import { esc, monday, plural, ukDate } from "../util.js";
import { exerciseChart } from "./charts.js";
import { options, pick } from "./parts.js";

function weeks(log) {
  const now = monday(new Date());
  return `<h2>Workouts each week</h2><div class="weeks">${[5, 4, 3, 2, 1, 0].map(q => {
    const d = new Date(now); d.setDate(d.getDate() - q * 7);
    const n = workoutsInWeek(log, d);
    return `<div class="${n >= WEEK_TARGET ? "met" : ""}"><b>${n}/${WEEK_TARGET}</b><small>${d.getDate()}/${d.getMonth() + 1}</small></div>`;
  }).join("")}</div>`;
}

function byWorkout(log) {
  const names = new Map(log.map(w => [w.sessionId, w.name]).reverse());
  if (!names.has(UI.dashWorkout)) UI.dashWorkout = log[0].sessionId;
  const h = log.filter(w => w.sessionId === UI.dashWorkout).reverse(), c = totals(h.at(-1)), p = h.length > 1 && totals(h.at(-2));
  const tile = (f, name) => {
    const d = p ? c[f] - p[f] : 0;
    return `<div class="card"><small>${name}</small><strong>${c[f].toLocaleString("en-GB")}</strong><small>${!p ? "First session" : d ? `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toLocaleString("en-GB")} on last time` : "Same as last time"}</small></div>`;
  };
  const ids = [...new Set([...h].reverse().flatMap(w => w.ex.map(e => e.id)))];
  return `<select data-pick="dashWorkout" aria-label="Workout">${options([...names].sort((a, b) => a[1].localeCompare(b[1])), UI.dashWorkout)}</select>
    <div class="tiles">${tile("kg", "Weight lifted, kg")}${tile("r", "Total reps")}${tile("n", "Sets done")}${tile("min", "Minutes")}</div>
    ${ids.map(id => {
      const x = history(id, [...h].reverse());
      return x.length ? `<div class="card"><h2>${esc(x.at(-1).e.name)}</h2>${x.at(-1).e.side ? "<small>Each side: the lower reps are shown.</small>" : ""}${exerciseChart(x)}</div>` : "";
    }).join("")}`;
}

function byExercise(log) {
  const names = new Map(log.flatMap(w => w.ex.filter(e => e.sets.some(s => s.d)).map(e => [e.id, e.name])).reverse()), last = log[0];
  if (!names.has(UI.dashExercise)) UI.dashExercise = last.ex.find(e => e.sets.some(s => s.d))?.id;
  const h = history(UI.dashExercise, log), show = v => v ?? "–", e = h.at(-1).e;
  return `<h2>Latest: ${esc(last.name)}, ${ukDate(last.date)}</h2>
    ${last.ex.filter(e => e.sets.some(s => s.d)).map(e => `<p><b>${esc(e.name)}</b><br>${esc(feedback(history(e.id, log)))}</p>`).join("")}
    <section><h2>Progress by exercise</h2><select data-pick="dashExercise" aria-label="Exercise">${options([...names].sort((a, b) => a[1].localeCompare(b[1])), UI.dashExercise)}</select>
    <div class="card">${exerciseChart(h)}</div>
    <div class="scroll"><table><tr><th>Date</th><th>${e.assist ? "Assist kg" : "Top kg"}</th><th>Best reps</th><th>Secs</th><th>Sets</th></tr>
    ${[...h].reverse().map(x => `<tr><td>${ukDate(x.date)}</td><td>${show(x.kg)}${x.e.assist && !e.assist ? " assist" : ""}</td><td>${show(x.r)}</td><td>${show(x.sec)}</td><td>${x.n}</td></tr>`).join("")}</table></div></section>`;
}

function reminder() {
  const n = S.log.filter(w => (w.savedAt || w.startedAt) > S.lastBackup).length;
  return n < REMIND_AFTER ? "" : `<div class="card panel"><b>${plural(n, "workout")} not backed up</b><p>Your records are only on this device.</p><button class="go" data-a="settings">Back up now</button></div>`;
}

export function dashboard() {
  const demo = UI.demo && !S.log.length, log = demo ? exampleLog(SESSIONS, library()) : S.log;
  if (!log.length) return `<div class="card"><h2>No workouts yet</h2><p>Finish a workout and your progress will appear here.</p>
    <button class="big go" data-a="tab" data-k="1">Choose a workout</button><button class="big" data-a="demo">See the dashboard with example data</button></div>`;
  return `${demo ? `<div class="card panel"><b>Example data</b><p>These figures are made up and are not saved.</p><button data-a="demo">Hide example data</button></div>` : reminder()}
    ${weeks(log)}<div class="chips">${["By workout", "By exercise"].map((n, q) => pick("dashView", q, n, UI.dashView === q)).join("")}</div>
    ${UI.dashView ? byExercise(log) : byWorkout(log)}`;
}
