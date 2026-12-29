// Logging screen, also used to correct a past workout.
import { S, UI, library } from "../state.js";
import { elapsedText, isComplete, lastSet, review, withLast } from "../logic.js";
import { esc, plural } from "../util.js";
import { exerciseInfo, twice } from "./parts.js";

const kgLabel = e => e.type === "w" ? (e.count > 1 ? "kg each" : "kg") : e.assist ? "Assist kg" : "Added kg";
export const greyFor = (w, e, s) => w.showLast && w === S.active ? lastSet(e, s, w.sessionId, S.log) : null;
export const canTick = (w, e, s) => isComplete(e, withLast(e, s, greyFor(w, e, s)));

function row(w, e, s, i, j, label) {
  const grey = greyFor(w, e, s), who = `${e.name}, ${s.side ? { L: "left", R: "right" }[s.side] + ", " : ""}set ${s.no}`;
  const box = (f, text) => `<label class="f">${text}<input inputmode="${f === "kg" ? "decimal" : "numeric"}" autocomplete="off" data-i="${i}" data-j="${j}" data-f="${f}"
    value="${esc(s[f])}" placeholder="${esc(grey?.[f] ?? "")}" aria-label="${esc(`${text}, ${who}`)}"></label>`;
  return `<div class="set"><span>${label}</span>${e.type === "t" ? box("sec", "Seconds") : box("kg", kgLabel(e)) + box("r", "Reps")}
    <button class="tick" data-a="tick" data-i="${i}" data-j="${j}" aria-pressed="${s.d}" aria-label="${esc(`Done: ${who}`)}" ${s.d || canTick(w, e, s) ? "" : "disabled"}>✓</button></div>`;
}

function heading(e, i, lib) {
  const x = lib[e.id] ?? { ...e, cats: [] }, on = UI.open.has(e.id);
  return `<div class="title"><h2>${esc(e.name)}</h2><button class="i" data-a="info" data-k="${esc(e.id)}" aria-label="About ${esc(e.name)}" aria-expanded="${on}"><span>i</span></button></div>
    ${on ? exerciseInfo(x) : ""}<p>${esc(e.target)} ${e.type === "t" ? "seconds" : "reps"}${e.side ? " each side" : ""}</p>
    ${e.type === "a" ? `<button class="small pick" data-a="assist" data-i="${i}" aria-pressed="${e.assist}">Assisted: ${e.assist ? "on" : "off"}</button>` : ""}`;
}

function body(w) {
  const lib = library();
  if (w.mode === "circuit") {
    return Array.from({ length: w.rounds }, (_, r) => `<section><h2 class="round">Round ${r + 1} of ${w.rounds}</h2>
      ${w.ex.map((e, i) => heading(e, i, lib) + e.sets.map((s, j) => s.no === r + 1 ? row(w, e, s, i, j, s.side) : "").join("")).join("")}</section>`).join("")
      + `<div class="pair"><button data-a="addRound">Add round</button>${twice("removeRound", "", "Remove round", "Has figures. Tap to remove")}</div>`;
  }
  return w.ex.map((e, i) => `<section>${heading(e, i, lib)}${e.sets.map((s, j) => row(w, e, s, i, j, s.side ? `${s.no}${s.side}` : `Set ${s.no}`)).join("")}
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
  return `<div class="card panel" role="alert" id="finish"><h2>${edit ? "Before you save" : "Before you finish"}</h2><p>${lines.join(" ")}</p>
    ${r.ready.length ? `<button class="big go" data-a="finishAll">Tick ${r.ready.length === 1 ? "it" : "them"} and ${verb}</button>` : ""}
    ${r.done ? `<button class="big" data-a="finishTicked">${edit ? "Save" : "Finish"} with ticked sets only</button>` : ""}
    <button class="big" data-a="keepGoing">Keep going</button></div>`;
}

export function workoutScreen() {
  const w = S.active;
  return `<div class="bar"><b>${w.pausedAt ? "Paused" : "Time"} <span id="elapsed">${elapsedText(w)}</span></b><button data-a="pauseWorkout">${w.pausedAt ? "Resume workout" : "Pause workout"}</button></div>
    <h1>${esc(w.name)}</h1><button class="big pick" data-a="showLast" aria-pressed="${w.showLast}">Show last time: ${w.showLast ? "on" : "off"}</button>
    ${w.showLast ? `<p>Grey figures are from last time. Tick a set to use them, or type over them.</p>` : ""}
    ${body(w)}<p></p>${UI.finishing ? finishPanel(w) : `<button class="big go" data-a="finish">Finish workout</button>`}
    ${twice("discard", "", "Discard workout", "Tap again to discard this workout", "big")}`;
}

export function editScreen() {
  const w = UI.editing;
  return `<h1>Edit ${esc(w.name)}</h1><p>Only ticked sets count towards your progress.</p>
    <div class="pair"><label>Date<input type="date" data-w="date" value="${esc(w.date)}"></label><label>Minutes<input inputmode="numeric" data-w="mins" value="${esc(w.mins)}"></label></div>
    ${body(w)}<p></p>${UI.finishing ? finishPanel(w) : `<button class="big go" data-a="finish">Save changes</button>`}
    <button class="big" data-a="cancelEdit">Cancel</button>${twice("deleteWorkout", w.id, "Delete this workout", "Tap again to delete for good", "big")}`;
}
