// Programmes: the panel on the Dashboard, the list in Workouts and the form in Create.
import { S, UI, activeProgramme, allSessions, colourOf, programmeProgress } from "../state.js";
import { DAYS, schedule } from "../programme.js";
import { esc, plural } from "../util.js";
import { KINDS, icon, pick, twice } from "./parts.js";

const nameOf = id => allSessions().find(t => t.id === id)?.name ?? "";
const count = g => g.total ? `${g.done} of ${plural(g.total, "workout")}` : `${plural(g.done, "workout")} so far`;

/** "Upper B, Thursday": used after finishing a workout. */
export function nextLine() {
  const p = activeProgramme(); if (!p) return "";
  const g = programmeProgress(p), when = schedule(p, S.log).when;
  if (g.finished) return `<div class="note"><b>${esc(p.name)} is complete</b><p>That was the last of its ${plural(g.total, "workout")}.</p></div>`;
  return g.next ? `<p class="then">Next in ${esc(p.name)}: <b>${esc(nameOf(g.next))}</b>${when ? `, ${when}` : ""}</p>` : "";
}

export function programmePanel(p, g) {
  const { behind } = schedule(p, S.log);
  if (g.finished) return `<div class="note"><b>${esc(p.name)} is complete</b><p>That was the last of its ${plural(g.total, "workout")}. Go round again, or choose something new.</p><div class="pair"><button data-a="programmeAgain" data-k="${esc(p.id)}">Start it again</button><button data-a="programmeStop">Stop following</button></div></div>`;
  return `<div class="programme"><div class="title"><h2>${esc(p.name)}</h2><button class="i" data-a="editProgramme" data-k="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">${icon("edit")}</button></div>
    <p>${count(g)}</p>${g.total ? `<progress class="plain-bar" max="${g.total}" value="${g.done}" aria-label="${count(g)}"></progress>` : ""}
    <ol class="steps">${g.steps.map(s => `<li class="${colourOf(s.sessionId)} ${s.state}"><i aria-hidden="true">${s.state === "done" ? icon("check") : ""}</i>${esc(nameOf(s.sessionId))}<span class="hide">, ${{ done: "done", skipped: "skipped", todo: "to do" }[s.state]}</span>${s.state === "skipped" ? "<small> skipped</small>" : ""}</li>`).join("")}</ol>
    ${behind ? `<p>${plural(behind, "workout")} behind this week. No need to double up, just carry on with the next one.</p>` : ""}
    ${g.lastSkip ? `<button class="small" data-a="undoSkip">Undo skip</button>` : g.next ? twice("skipNext", "", `Skip ${esc(nameOf(g.next))}`, "Tap again to skip it", "small") : ""}</div>`;
}

export function programmeList() {
  const { list, active } = S.programmes;
  return `<section class="programmes"><h2>Programmes</h2>${list.map(p => { const on = p.id === active, n = p.items.filter(nameOf).length;
    return `<div class="wo"><button class="main" data-a="editProgramme" data-k="${esc(p.id)}"><b>${esc(p.name)}</b><small>${plural(n, "workout")}, ${p.perWeek} a week${p.weeks ? `, ${plural(p.weeks, "week")}` : ""}${p.startedAt ? `. ${count(programmeProgress(p))}` : ""}</small></button>
      <button class="follow" data-a="${on ? "programmeStop" : "programmeFollow"}" data-k="${esc(p.id)}" aria-pressed="${on}">${on ? "Following" : "Follow"}</button></div>`; }).join("")
    || "<p>Put workouts in order and the Dashboard will always show which is next.</p>"}
    <button class="big" data-a="newProgramme">Create a programme</button></section>`;
}

export function programmeForm() {
  const f = UI.prog, all = allSessions(), saved = S.programmes.list.find(p => p.id === f.id);
  return `<label>Name<input data-prog="name" maxlength="60" value="${esc(f.name)}" placeholder="Such as Upper lower"></label>
    <section><h2>Order</h2>${f.items.map((id, i) => `<div class="chosen step ${colourOf(id)}"><i aria-hidden="true"></i><b>${i + 1}. ${esc(nameOf(id))}</b>
      <button data-a="progMove" data-i="${i}" data-k="-1" ${i ? "" : "disabled"} aria-label="Move ${esc(nameOf(id))} up">${icon("up")}</button><button data-a="progMove" data-i="${i}" data-k="1" ${i < f.items.length - 1 ? "" : "disabled"} aria-label="Move ${esc(nameOf(id))} down">${icon("down")}</button><button data-a="progRemove" data-i="${i}" aria-label="Remove ${esc(nameOf(id))}">${icon("close")}</button></div>`).join("") || "<p>Nothing yet. Add workouts below, in the order you want to do them.</p>"}
      ${f.items.length ? "<p>After the last one it goes back to the first.</p>" : ""}
      <h2 class="gap">Add workouts</h2>${all.map(t => `<div class="row choose"><button class="main" data-a="progAdd" data-k="${esc(t.id)}"><b>${esc(t.name)}</b><small>${KINDS[t.mode]}, ${plural(t.ex.length, "exercise")}</small></button><span aria-hidden="true">${icon("create")}</span></div>`).join("") || "<p>Create a workout first.</p>"}
      ${all.length > 1 ? `<button class="big gap" data-a="progAddAll">Add all ${all.length}</button>` : ""}</section>
    <section><h2>Training days (optional)</h2><p>The Dashboard will show which day the next workout is on.</p><div class="days">${DAYS.map((d, i) => `<button class="pick" data-a="progDay" data-k="${i}" aria-pressed="${f.days.includes(i)}" aria-label="${d}">${d.slice(0, 2)}</button>`).join("")}</div>
      <div class="pair">${f.days.length ? `<label>Workouts a week<input value="${f.days.length}" disabled></label>` : `<label>Workouts a week<input inputmode="numeric" data-prog="perWeek" value="${esc(f.perWeek)}" placeholder="${Math.min(7, f.items.length || 4)}"></label>`}<label>Weeks (optional)<input inputmode="numeric" data-prog="weeks" value="${esc(f.weeks)}" placeholder="Keeps going"></label></div></section>
    <p class="error" role="alert">${esc(f.msg)}</p><button class="big go" data-a="saveProgramme">${f.id ? "Save changes" : "Save programme"}</button><button class="big" data-a="cancelProgramme">${f.id ? "Cancel" : "Clear"}</button>
    ${f.id ? `<button class="big plain" data-a="shareOne" data-j="programmes" data-k="${esc(f.id)}">Share this programme</button>` : ""}
    ${saved?.startedAt ? twice("programmeRestart", f.id, "Start again from the beginning", "Tap again to restart. Your history is kept.", "big plain") : ""}
    ${f.id ? twice("deleteProgramme", f.id, "Delete this programme", "Tap again to delete. Workouts and history are kept.", "big plain") : ""}`;
}
