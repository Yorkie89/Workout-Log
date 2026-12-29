import { S, UI, activeProgramme, allSessions, colourOf, library, programmeProgress, weekTarget } from "../state.js";
import { SESSIONS } from "../data.js";
import { REMIND_AFTER } from "../config.js";
import { schedule } from "../programme.js";
import { programmePanel } from "./programme.js";
import { exampleLog, feedback, history, inWeek, nextSession, totals } from "../logic.js";
import { esc, monday, plural, ukDate } from "../util.js";
import { exerciseChart } from "./charts.js";
import { KINDS, icon, options, segments, weekBar } from "./parts.js";

/** The last five weeks as small stacks, one plate for each workout. */
function pastWeeks(log) {
  const now = monday(new Date());
  if (log.length === inWeek(log, now).length) return ""; // nothing before this week yet
  return `<h2>Last five weeks</h2><div class="weeks">${[5, 4, 3, 2, 1].map(q => {
    const d = new Date(now); d.setDate(d.getDate() - q * 7);
    const done = inWeek(log, d);
    return `<div><span class="stack" aria-hidden="true">${done.slice(0, 7).map(w => `<i class="${colourOf(w.sessionId)}"></i>`).join("")}</span><b>${done.length}<small>/${weekTarget()}</small></b><small>${d.getDate()}/${d.getMonth() + 1}</small></div>`;
  }).join("")}</div>`;
}

function hero(log) {
  const start = monday(new Date()), n = inWeek(log, start).length, left = weekTarget() - n;
  const p = activeProgramme(), g = p && programmeProgress(p), when = p ? schedule(p, S.log).when : "";
  const t = p && !g.finished ? allSessions().find(x => x.id === g.next) : p ? null : nextSession(allSessions(), S.fav, log);
  return `<section class="hero"><h1>${left > 0 ? `${left} to go this week` : left ? `${n} this week` : "Bar loaded"}</h1>${weekBar(log, start)}
    ${t ? `<button class="next ${colourOf(t.id)}" data-a="start" data-k="${esc(t.id)}"><span><small>Next up${when ? `, ${when}` : ""}</small><b>${esc(t.name)}</b><small>${KINDS[t.mode]}, ${plural(t.ex.length, "exercise")}</small></span><strong>Start</strong></button>` : p && g.finished ? "" : `<button class="big go" data-a="newWorkout">Create a workout</button>`}
    ${p ? programmePanel(p, g) : allSessions().length ? `<button class="link" data-a="newProgramme"><span><b>Follow a programme</b><small>Put your workouts in order and always know what’s next.</small></span>${icon("down")}</button>` : ""}</section>`;
}

function byWorkout(log) {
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
      return x.length ? `<section><h2>${esc(x.at(-1).e.name)}</h2>${x.at(-1).e.side ? "<p>Each side: the lower reps are shown.</p>" : ""}${exerciseChart(x)}</section>` : "";
    }).join("")}`;
}

function byExercise(log) {
  const names = new Map(log.flatMap(w => w.ex.filter(e => e.sets.some(s => s.d)).map(e => [e.id, e.name])).reverse()), last = log[0];
  if (!names.has(UI.dashExercise)) UI.dashExercise = last.ex.find(e => e.sets.some(s => s.d))?.id;
  const h = history(UI.dashExercise, log), show = v => v ?? "–", e = h.at(-1).e;
  return `<label class="hide" for="de">Exercise</label><select id="de" data-pick="dashExercise">${options([...names].sort((a, b) => a[1].localeCompare(b[1])), UI.dashExercise)}</select>
    ${exerciseChart(h)}<p>${esc(feedback(h))}</p>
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
  const demo = UI.demo && !S.log.length, log = demo ? exampleLog(SESSIONS, library()) : S.log;
  if (!log.length) return `${hero(log)}<p>Each workout adds a plate. Fill the bar with ${weekTarget()} a week, and your progress will build up here.</p><button class="big" data-a="demo">See it with example data</button>`;
  return `${demo ? `<div class="note"><b>Example data</b><p>These figures are made up and are not saved.</p><button data-a="demo">Hide example data</button></div>` : reminder()}
    ${hero(log)}${pastWeeks(log)}<h2>Progress</h2>${segments("dashView", [[0, "By workout"], [1, "By exercise"]], UI.dashView)}
    ${UI.dashView ? byExercise(log) : byWorkout(log)}`;
}
