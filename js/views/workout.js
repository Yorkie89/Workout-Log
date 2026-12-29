// Logging screen, also used to correct a past workout.
import { S, UI, colourOf, library } from "../state.js";
import { elapsedText, needsKg, feedback, history, isComplete, lastSet, review, totals, withLast } from "../logic.js";
import { esc, fromIso, monday, plural } from "../util.js";
import { exerciseInfo, icon, needs, toggle, twice, weekBar } from "./parts.js";
import { nextLine } from "./programme.js";

const kgLabel = e => needsKg(e) ? (e.count > 1 ? "kg each" : "kg") : e.assist ? "Assist kg" : "Added kg";
export const greyFor = (w, e, s) => w.showLast && w === S.active ? lastSet(e, s, w.sessionId, S.log) : null;
export const canTick = (w, e, s) => isComplete(e, withLast(e, s, greyFor(w, e, s)));

function row(w, e, s, i, j, label) {
  const grey = greyFor(w, e, s), who = `${e.name}, ${s.side ? { L: "left", R: "right" }[s.side] + ", " : ""}set ${s.no}`;
  const box = (f, text) => `<label class="f">${text}<input inputmode="${f === "kg" ? "decimal" : "numeric"}" autocomplete="off" data-i="${i}" data-j="${j}" data-f="${f}"
    value="${esc(s[f])}" placeholder="${esc(grey?.[f] ?? "")}" aria-label="${esc(`${text}, ${who}`)}"></label>`;
  return `<div class="set"><span>${label}</span>${e.type === "t" ? (e.load ? box("kg", kgLabel(e)) : "") + box("sec", "Seconds") : box("kg", kgLabel(e)) + box("r", "Reps")}
    <button class="tick" data-a="tick" data-i="${i}" data-j="${j}" aria-pressed="${s.d}" aria-label="${esc(`Done: ${who}`)}" ${s.d || canTick(w, e, s) ? "" : "disabled"}>${icon("check")}</button></div>`;
}

function heading(e, i, lib) {
  const x = lib[e.id] ?? { ...e, cats: [] }, on = UI.open.has(e.id);
  return `<div class="title"><h2>${esc(e.name)}</h2><button class="i" data-a="info" data-k="${esc(e.id)}" aria-label="About ${esc(e.name)}" aria-expanded="${on}"><span>i</span></button></div>
    <p class="aim"><b>${esc(e.target)}</b> ${e.type === "t" ? "seconds" : "reps"}${e.side ? " each side" : ""} ${needs(x)}</p>${on ? exerciseInfo(x) : ""}
    ${e.type === "a" ? `<button class="small pick" data-a="assist" data-i="${i}" aria-pressed="${e.assist}">Assisted: ${e.assist ? "on" : "off"}</button>` : ""}`;
}

function body(w) {
  const lib = library();
  if (w.mode === "circuit") {
    return Array.from({ length: w.rounds }, (_, r) => `<section class="round"><h2>Round ${r + 1}<small> of ${w.rounds}</small></h2>
      ${w.ex.map((e, i) => `<div class="ex">${heading(e, i, lib)}${e.sets.map((s, j) => s.no === r + 1 ? row(w, e, s, i, j, s.side) : "").join("")}</div>`).join("")}</section>`).join("")
      + `<div class="pair"><button data-a="addRound">Add round</button>${twice("removeRound", "", "Remove round", "Has figures. Tap to remove")}</div>`;
  }
  return w.ex.map((e, i) => `<section class="ex">${heading(e, i, lib)}${e.sets.map((s, j) => row(w, e, s, i, j, s.side ? `${s.no}${s.side}` : `Set ${s.no}`)).join("")}
    <div class="pair"><button data-a="addSet" data-k="${i}">Add set</button>${twice("removeSet", i, "Remove set", "Has figures. Tap to remove")}</div></section>`).join("");
}

/** Shown when Finish is tapped and something would be left out. */
function finishPanel(w) {
  const r = review(w), edit = w === UI.editing, verb = edit ? "save" : "finish";
  const lines = [
    r.ready.length && `${plural(r.ready.length, "set")} ${r.ready.length === 1 ? "has" : "have"} figures but ${r.ready.length === 1 ? "isn’t" : "aren’t"} ticked.`,
    r.partial && `${plural(r.partial, "set")} ${r.partial === 1 ? "is" : "are"} missing a figure.`,
    r.blank && `${plural(r.blank, "set")} left blank.`,
    !r.done && !r.ready.length && (edit ? "At least one set must be ticked. To remove the whole workout, use Delete." : "There is nothing complete to save yet."),
  ].filter(Boolean);
  return `<div class="note" role="alert" id="finish"><h2>${edit ? "Before you save" : "Before you finish"}</h2><p>${lines.join(" ")}</p>
    ${r.ready.length ? `<button class="big go" data-a="finishAll">Tick ${r.ready.length === 1 ? "it" : "them"} and ${verb}</button>` : ""}
    ${r.done ? `<button class="big" data-a="finishTicked">${edit ? "Save" : "Finish"} with ticked sets only</button>` : ""}
    <button class="big" data-a="keepGoing">Keep going</button></div>`;
}

export const progress = w => { const all = w.ex.flatMap(e => e.sets); return `${all.filter(s => s.d).length}/${all.length}`; };

export function workoutScreen() {
  const w = S.active, all = w.ex.flatMap(e => e.sets), done = all.filter(s => s.d).length;
  return `<div class="session ${colourOf(w.sessionId)}"><div class="live"><div><h1>${esc(w.name)}</h1><span>${w.pausedAt ? "Paused at" : "Time"} <b id="elapsed">${elapsedText(w)}</b></span></div>
      <button data-a="pauseWorkout" aria-label="${w.pausedAt ? "Resume" : "Pause"} workout">${icon(w.pausedAt ? "play" : "pause")}</button>
      <progress max="${all.length}" value="${done}" aria-label="${done} of ${all.length} sets done"></progress></div>
    ${toggle("showLast", "", "Show last time", w.showLast, "Tick a set to use the grey figures, or type over them.")}
    ${body(w)}${UI.finishing ? finishPanel(w) : `<button class="big go" data-a="finish">Finish workout</button>`}
    ${twice("discard", "", "Discard workout", "Tap again to discard this workout", "big plain")}</div>`;
}

export function editScreen() {
  const w = UI.editing;
  return `<div class="session ${colourOf(w.sessionId)}"><h1>Edit ${esc(w.name)}</h1><p>Only ticked sets count towards your progress.</p>
    <div class="pair"><label>Date<input type="date" data-w="date" value="${esc(w.date)}"></label><label>Minutes<input inputmode="numeric" data-w="mins" value="${esc(w.mins)}"></label></div>
    ${body(w)}${UI.finishing ? finishPanel(w) : `<button class="big go" data-a="finish">Save changes</button>`}
    <button class="big" data-a="cancelEdit">Cancel</button>${twice("deleteWorkout", w.id, "Delete this workout", "Tap again to delete for good", "big plain")}</div>`;
}

/** Shown once, straight after finishing. */
export function summaryScreen() {
  const w = UI.summary, t = totals(w), start = monday(fromIso(w.date));
  return `<div class="session ${colourOf(w.sessionId)}"><h1 class="done-title">${esc(w.name)} done</h1>${weekBar(S.log, start, { fresh: w.id })}${nextLine()}
    <dl class="stats"><div><dt>Weight lifted</dt><dd>${t.kg.toLocaleString("en-GB")}<small> kg</small></dd></div><div><dt>Reps</dt><dd>${t.r}</dd></div><div><dt>Sets</dt><dd>${t.n}</dd></div><div><dt>Minutes</dt><dd>${t.min}</dd></div></dl>
    ${w.ex.filter(e => e.sets.some(s => s.d)).map(e => `<div class="line"><b>${esc(e.name)}</b><p>${esc(feedback(history(e.id, S.log.filter(x => x.date < w.date || (x.date === w.date && x.startedAt <= w.startedAt)))))}</p></div>`).join("")}
    <button class="big go" data-a="closeSummary">Done</button></div>`;
}
