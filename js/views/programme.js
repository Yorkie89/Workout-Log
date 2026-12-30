// Programmes: the panel on the Dashboard, the list in Workouts and the form in Create.
import { S, UI, activeProgramme, allEquipment, allSessions, colourOf, library, missing, programmeProgress } from "../state.js";
import { READY_MADE, madeNeeds, madeWorkouts, mineOf } from "../readymade.js";
import { DAYS, schedule } from "../programme.js";
import { esc, isoDate, plural, ukDate } from "../util.js";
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
  const { behind } = schedule(p, S.log), tips = READY_MADE.find(m => m.id === p.made)?.tips;
  if (g.finished) return `<div class="note"><b>${esc(p.name)} is complete</b><p>That was the last of its ${plural(g.total, "workout")}. Go round again, or choose something new.</p><div class="pair"><button data-a="programmeAgain" data-k="${esc(p.id)}">Start it again</button><button data-a="page" data-k="readymade">Choose another</button></div></div>`;
  return `<div class="programme"><p class="group">Following now</p><div class="title"><h2>${esc(p.name)}</h2><button class="i" data-a="editProgramme" data-k="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">${icon("edit")}</button></div>
    <p>${count(g)}</p>${g.total ? `<progress class="plain-bar" max="${g.total}" value="${g.done}" aria-label="${count(g)}"></progress>` : ""}
    <ol class="steps">${g.steps.map(s => `<li class="${colourOf(s.sessionId)} ${s.state}"><i aria-hidden="true">${s.state === "done" ? icon("check") : ""}</i>${esc(nameOf(s.sessionId))}<span class="hide">, ${{ done: "done", skipped: "skipped", todo: "to do" }[s.state]}</span>${s.state === "skipped" ? "<small> skipped</small>" : ""}</li>`).join("")}</ol>
    ${behind ? `<p>${plural(behind, "workout")} behind this week. No need to double up, just carry on with the next one.</p>` : ""}
    ${g.lastSkip ? `<button class="small" data-a="undoSkip">Undo skip</button>` : g.next ? twice("skipNext", "", `Skip ${esc(nameOf(g.next))}`, "Tap again to skip it", "small") : ""}<button class="small" data-a="tab" data-k="1">Change programme</button>
    ${tips ? `<details data-id="tips"><summary>How to follow it</summary>${tips.map(t => `<p>${t}</p>`).join("")}</details>` : ""}</div>`;
}

/** Where a programme stands, in a few words. */
function standing(p) {
  if (!p.startedAt) return "not started";
  const g = programmeProgress(p);
  return `${g.finished ? "finished, " : p.pausedAt ? `paused ${ukDate(isoDate(new Date(p.pausedAt)))}, ` : ""}${count(g)}`;
}
const programmeRow = p => { const on = p.id === S.programmes.active, facts = `${plural(p.items.filter(nameOf).length, "workout")}, ${p.perWeek ? `${p.perWeek} a week` : "at your own pace"}${p.weeks ? `, ${plural(p.weeks, "week")}` : ""}`, now = standing(p);
  return `<div class="wo${on ? " on" : ""}"><button class="main" data-a="editProgramme" data-k="${esc(p.id)}"><b>${esc(p.name)}</b><small>${facts}</small><small>${now[0].toUpperCase()}${now.slice(1)}</small></button>
    <button class="follow" data-a="${on ? "programmeStop" : "programmeFollow"}" data-k="${esc(p.id)}" aria-label="${on ? "Pause" : "Follow"} ${esc(p.name)}">${on ? "Pause" : p.pausedAt ? "Carry on" : "Follow"}</button></div>`; };

export function programmeList() {
  const p = activeProgramme(), last = x => x.pausedAt || x.created;
  const others = S.programmes.list.filter(x => x !== p).sort((a, b) => last(b) - last(a)), rows = others.map(programmeRow).join("");
  return `<section class="programmes"><h2>Programmes</h2>${p ? `<p class="group">Following now</p>${programmeRow(p)}` : others.length ? "<p>You’re not following one at the moment.</p>" : "<p>A programme puts workouts in order, so the Dashboard always shows which is next.</p>"}
    ${others.length > 4 ? `<details data-id="others"><summary>Your other programmes, ${others.length}</summary>${rows}</details>` : others.length ? `<p class="group">Your other programmes</p>${rows}` : ""}
    <button class="big" data-a="page" data-k="readymade">Ready-made programmes</button><button class="big" data-a="newProgramme">Create your own programme</button></section>`;
}

export function readyMadeList() {
  const lib = library(), p = activeProgramme();
  return `<p>Tap one to see its workouts. Nothing is added until you choose to use it, and then it’s yours to change.</p>${READY_MADE.map(m => {
    const mine = mineOf(m.id), uses = allEquipment().filter(q => madeNeeds(m).includes(q.id)), kit = uses.filter(q => !uses.some(o => o.covers?.includes(q.id))).map(q => q.name.toLowerCase()), short = missing({ needs: madeNeeds(m) });
    return `<details class="ready" data-id="r-${m.id}"><summary><b>${m.name}</b><small>${m.best}</small><small>${m.days}, about ${m.mins} minutes each</small><small>${kit.length ? `Uses ${kit.join(", ")}` : "No equipment needed"}</small>${short.length ? `<span class="need">Needs ${esc(short.join(", ").toLowerCase())}</span>` : ""}</summary>
      ${madeWorkouts(m).map(t => `<h2>${esc(t.name)}</h2><p>${plural(t.count, t.mode === "circuit" ? "round" : "set")}${t.mode === "circuit" ? "" : " of each"}, ${t.rest} seconds’ rest</p><ul>${t.ex.map(x => { const e = lib[x.id]; return e ? `<li>${esc(e.name)}, ${esc(x.target || e.target)}${e.type === "t" ? " seconds" : ""}${e.side ? " each side" : ""}</li>` : ""; }).join("")}</ul>`).join("")}
      <h2>How to follow it</h2>${m.tips.map(t => `<p>${t}</p>`).join("")}
      ${mine && mine === p ? "<p><b>You’re following this now.</b></p>" : `<button class="big go" data-a="${mine ? "programmeFollow" : "useReadyMade"}" data-k="${esc(mine ? mine.id : m.id)}">${mine ? mine.pausedAt ? "Carry on with this" : "Follow this" : "Use this programme"}</button>${p ? `<p>${esc(p.name)} will be paused. Its place is kept, so you can go back to it.</p>` : ""}`}</details>`; }).join("")}
    <button class="big" data-a="newProgramme">Create your own instead</button>`;
}

export function programmeForm() {
  const f = UI.prog, all = allSessions(), saved = S.programmes.list.find(p => p.id === f.id);
  return `${f.id ? "" : `<button class="link" data-a="page" data-k="readymade"><span><b>Ready-made programmes</b><small>Start from one instead of building your own.</small></span>${icon("down")}</button>`}<label>Name<input data-prog="name" maxlength="60" value="${esc(f.name)}" placeholder="Such as Upper lower"></label>
    <section><h2>Order</h2>${f.items.map((id, i) => `<div class="chosen step ${colourOf(id)}"><i aria-hidden="true"></i><b>${i + 1}. ${esc(nameOf(id))}</b>
      <button data-a="progMove" data-i="${i}" data-k="-1" ${i ? "" : "disabled"} aria-label="Move ${esc(nameOf(id))} up">${icon("up")}</button><button data-a="progMove" data-i="${i}" data-k="1" ${i < f.items.length - 1 ? "" : "disabled"} aria-label="Move ${esc(nameOf(id))} down">${icon("down")}</button><button data-a="progRemove" data-i="${i}" aria-label="Remove ${esc(nameOf(id))}">${icon("close")}</button></div>`).join("") || "<p>Nothing yet. Add workouts below, in the order you want to do them.</p>"}
      ${f.items.length ? "<p>After the last one it goes back to the first.</p>" : ""}
      <h2 class="gap">Add workouts</h2>${all.map(t => `<div class="row choose"><button class="main" data-a="progAdd" data-k="${esc(t.id)}"><b>${esc(t.name)}</b><small>${KINDS[t.mode]}, ${plural(t.ex.length, "exercise")}</small></button><span aria-hidden="true">${icon("create")}</span></div>`).join("") || "<p>Create a workout first.</p>"}
      ${all.length > 1 ? `<button class="big gap" data-a="progAddAll">Add all ${all.length}</button>` : ""}</section>
    <section><h2>Training days (optional)</h2><p>The Dashboard will show which day the next workout is on.</p><div class="days">${DAYS.map((d, i) => `<button class="pick" data-a="progDay" data-k="${i}" aria-pressed="${f.days.includes(i)}" aria-label="${d}">${d.slice(0, 2)}</button>`).join("")}</div>
      <div class="pair">${f.days.length ? `<label>Workouts a week<input value="${f.days.length}" disabled></label>` : `<label>Workouts a week (optional)<input inputmode="numeric" data-prog="perWeek" value="${esc(f.perWeek)}" placeholder="Own pace"></label>`}<label>Weeks (optional)<input inputmode="numeric" data-prog="weeks" value="${esc(f.weeks)}" placeholder="Keeps going"></label></div></section>
    <p class="error" role="alert">${esc(f.msg)}</p><button class="big go" data-a="saveProgramme">${f.id ? "Save changes" : "Save programme"}</button><button class="big" data-a="cancelProgramme">${f.id ? "Cancel" : "Clear"}</button>
    ${f.id ? `<button class="big plain" data-a="shareOne" data-j="programmes" data-k="${esc(f.id)}">Share this programme</button>` : ""}
    ${saved?.startedAt ? twice("programmeRestart", f.id, "Start again from the beginning", "Tap again to restart. Your history is kept.", "big plain") : ""}
    ${f.id ? twice("deleteProgramme", f.id, "Delete this programme", "Tap again to delete. Workouts and history are kept.", "big plain") : ""}`;
}
