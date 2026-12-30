// Workouts, Exercises and Create tabs, the exercise editor, and the frame around them.
import { S, UI, activeProgramme, allCats, allEquipment, allSessions, colourOf, library, missing } from "../state.js";
import { SESSIONS } from "../data.js";
import { APP_NAME } from "../config.js";
import { needsKg } from "../logic.js";
import { esc, plural, ukDate } from "../util.js";
import { KINDS, categoryPicker, exerciseInfo, finder, icon, needs, options, pick, results, segments, twice } from "./parts.js";
import { dashboard } from "./dashboard.js";
import { programmeForm, programmeList } from "./programme.js";

const TABS = [["Dashboard", "home"], ["Workouts", "workouts"], ["Exercises", "exercises"], ["Create", "create"]];

const setText = (e, s) => {
  const kg = s.kg === null || (!s.kg && e.type !== "w") ? "" : e.assist ? `${s.kg} kg assist` : `${s.kg} kg${needsKg(e) && e.count > 1 ? " each" : ""}`;
  return [s.side, kg, s.r !== null && e.type !== "t" && `${s.r} reps`, e.type === "t" && s.sec !== null && `${s.sec} s`].filter(Boolean).join(" ");
};

function workouts() {
  const lib = library(), shown = allSessions().filter(t => UI.workoutFilter === "all" || t.mode === UI.workoutFilter).sort((a, b) => !!S.fav[b.id] - !!S.fav[a.id]);
  const row = t => { const m = [...new Set(t.ex.flatMap(x => missing(lib[x.id])))]; return `<div class="wo ${colourOf(t.id)}"><button class="main" data-a="start" data-k="${esc(t.id)}"><b>${esc(t.name)}</b><small>${KINDS[t.mode]}, ${plural(t.count, t.mode === "circuit" ? "round" : "set")}, ${plural(t.ex.length, "exercise")}</small>${m.length ? `<span class="need">Needs ${esc(m.join(", ").toLowerCase())}</span>` : ""}</button>
      <button class="star" data-a="favourite" data-k="${esc(t.id)}" aria-pressed="${!!S.fav[t.id]}" aria-label="Favourite ${esc(t.name)}">${icon("star")}</button><button data-a="editSession" data-k="${esc(t.id)}" aria-label="Edit ${esc(t.name)}">${icon("edit")}</button></div>`; };
  const p = activeProgramme(), mine = p ? shown.filter(t => p.items.includes(t.id)) : [], others = shown.filter(t => !mine.includes(t));
  return `<h1>Workouts</h1>${programmeList()}<h2>Workouts</h2>${segments("workoutFilter", [["all", "All"], ...Object.entries(KINDS)], UI.workoutFilter)}
    ${mine.length ? `<p class="group">In ${esc(p.name)}</p>${mine.map(row).join("")}${others.length ? `<p class="group">Other workouts</p>` : ""}` : ""}
    ${others.map(row).join("") || (mine.length ? "" : allSessions().length ? "<p>None of this type yet. Open Create to make one, or edit a workout and change its type.</p>" : `<p>You have no workouts yet.</p><button class="big go" data-a="newWorkout">Create a workout</button>`)}
    ${S.hidden.length ? `<button class="big plain" data-a="showSessions">Bring back ${plural(S.hidden.length, "built-in workout")}</button>` : ""}
    <section><h2>History</h2>${S.log.map(w => `<details data-id="h-${esc(w.id)}" class="past ${colourOf(w.sessionId)}"><summary><b>${esc(w.name)}</b> ${ukDate(w.date)}, ${w.mins} min</summary>
      ${w.ex.map(e => `<p><b>${esc(e.name)}</b><br>${e.sets.filter(s => s.d).map(s => esc(setText(e, s))).join(", ") || "Not done"}</p>`).join("")}
      <button class="small" data-a="editWorkout" data-k="${esc(w.id)}">Edit or delete</button></details>`).join("") || "<p>Finished workouts appear here.</p>"}</section>`;
}

const exerciseRow = x => { const on = UI.open.has(x.id); return `<div class="row"><button class="main" data-a="info" data-k="${esc(x.id)}" aria-expanded="${on}"><b>${esc(x.name)}</b><small>${esc(x.cats.join(", "))}</small>${needs(x)}</button>${on ? exerciseInfo(x) : ""}</div>`; };
const chooseRow = x => { const q = UI.form.ex.findIndex(e => e.id === x.id); return `<div class="row choose"><button class="main" data-a="formExercise" data-k="${esc(x.id)}" aria-pressed="${q >= 0}"><b>${esc(x.name)}</b>${needs(x)}</button><span aria-hidden="true">${q >= 0 ? q + 1 : icon("create")}</span></div>`; };
/** Only the list, so a search can refresh it without redrawing the search box. */
export const exerciseList = () => results(UI.tab === 3 ? chooseRow : exerciseRow);

function exercises() {
  const n = Object.keys(S.equipment.have).length;
  return `<h1>Exercises</h1><button class="link" data-a="page" data-k="equipment"><span><b>My equipment</b><small>${n ? `${plural(n, "item")}${S.equipment.on ? "" : ", not in use"}` : "Optional. Points out exercises you don’t have the kit for."}</small></span>${icon("down")}</button>
    ${finder()}<div id="results">${exerciseList()}</div><button class="big" data-a="newExercise">Create an exercise</button>`;
}

const kinds = () => segments("making", [["workout", "Workout"], ["programme", "Programme"]], UI.making);

function create() {
  const f = UI.form, c = f.mode === "circuit", lib = library(), changed = f.builtIn && S.templates.some(t => t.id === f.id);
  const num = (k, t) => `<label>${t}<input inputmode="numeric" data-form="${k}" value="${esc(f[k])}"></label>`;
  if (UI.making === "programme") return `<h1>${UI.prog.id ? `Edit ${esc(UI.prog.name || "programme")}` : "New programme"}</h1>${UI.prog.id ? "" : kinds()}${programmeForm()}`;
  return `<h1>${f.id ? `Edit ${esc(f.name || "workout")}` : "New workout"}</h1>${f.id ? "" : kinds()}
    ${f.id ? "<p>Past workouts keep what they had at the time.</p>" : `<label>Copy an existing workout<select data-copy><option value="">Start from blank</option>${options(allSessions().map(t => [t.id, t.name]))}</select></label>`}
    <label>Name<input data-form="name" maxlength="60" value="${esc(f.name)}"></label>${segments("formMode", Object.entries(KINDS), f.mode)}
    <div class="trio">${num("count", c ? "Rounds" : "Sets each")}${num("rest", "Rest, secs")}${c ? num("roundRest", "Between rounds") : ""}</div>
    <section><h2>In this workout</h2>${f.ex.map((x, i) => { const e = lib[x.id]; return `<div class="chosen"><b>${esc(e.name)}</b><label>${e.type === "t" ? "Seconds" : "Reps"}<input inputmode="text" autocomplete="off" data-target="${i}" value="${esc(x.target)}" placeholder="${esc(e.target)}" aria-label="Target for ${esc(e.name)}"></label>
      <button data-a="move" data-i="${i}" data-k="-1" ${i ? "" : "disabled"} aria-label="Move ${esc(e.name)} up">${icon("up")}</button><button data-a="move" data-i="${i}" data-k="1" ${i < f.ex.length - 1 ? "" : "disabled"} aria-label="Move ${esc(e.name)} down">${icon("down")}</button><button data-a="formExercise" data-k="${esc(x.id)}" aria-label="Remove ${esc(e.name)}">${icon("close")}</button></div>`; }).join("") || "<p>Nothing yet. Choose exercises from the list.</p>"}
      ${f.ex.length ? "<p>Targets can be a number or a range, such as 8-12.</p>" : ""}</section>
    <p class="error" role="alert">${esc(f.msg)}</p><button class="big go" data-a="saveSession">${f.id ? "Save changes" : "Save workout"}</button>
    <button class="big" data-a="clearForm">${f.id ? "Cancel" : "Clear"}</button>
    ${f.id && (changed || !f.builtIn) ? `<button class="big plain" data-a="shareOne" data-j="templates" data-k="${esc(f.id)}">Share this workout</button>` : ""}
    ${changed ? twice("deleteSession", f.id, "Go back to the original", "Tap again to undo your changes", "big plain") : ""}
    ${f.builtIn ? twice("hideSession", f.id, "Remove this workout", "Tap again to remove. Its history is kept.", "big plain") : f.id ? twice("deleteSession", f.id, "Delete this workout", "Tap again to delete. Its history is kept.", "big plain") : ""}
    <section><h2>Add exercises</h2>${finder()}<div id="results">${exerciseList()}</div><button class="big" data-a="newExercise">Create an exercise</button></section>`;
}

export function exerciseEditor() {
  const f = UI.exForm, used = S.templates.filter(t => t.ex.some(x => x.id === f.id)).length;
  return `<h1>${f.isNew ? "New exercise" : esc(f.name || "Exercise")}</h1>
    ${f.own ? `<label>Name<input data-ex="name" maxlength="80" value="${esc(f.name)}"></label>
      ${f.isNew ? `<label>Type<select data-ex="type">${options([["w", "Uses weights"], ["b", "Bodyweight reps"], ["a", "Bodyweight, can be assisted"], ["t", "Timed"], ["c", "Timed, holding weights"]], f.type)}</select></label>` : ""}
      ${pick("exSide", "", `Log left and right separately: ${f.side ? "yes" : "no"}`, f.side, "big")}` : ""}
    <label>Usual target, ${"tc".includes(f.type) ? "seconds" : "reps"}<input data-ex="target" autocomplete="off" value="${esc(f.target)}" placeholder="8-12"></label>
    ${"wc".includes(f.type) ? `<h2>Weights held at once</h2>${segments("exCount", [[1, "One"], [2, "Two"]], f.count)}<p>Always log the weight of one dumbbell. With two, both are counted.</p>` : ""}
    <h2>Equipment needed</h2><div class="chips">${allEquipment().map(q => pick("exNeeds", q.id, esc(q.name), f.needs.includes(q.id))).join("")}</div>
    <h2>Categories</h2>${categoryPicker(f.cats)}
    ${f.own ? `<label>How to do it (optional)<textarea data-ex="how" rows="4" maxlength="1000">${esc(f.how)}</textarea></label>` : ""}
    <label>YouTube link<input type="url" data-ex="url" value="${esc(f.url)}" placeholder="https://"></label>
    <label>Add screenshots or photos<input type="file" accept="image/*" multiple data-pictures></label>
    ${f.imgs.map((s, q) => `<img src="${esc(s)}" alt="Picture ${q + 1}"><button class="small" data-a="removePicture" data-k="${q}">Remove picture</button>`).join("")}
    <p class="error" role="alert">${esc(f.msg)}</p><button class="big go" data-a="saveExercise">Save exercise</button><button class="big" data-a="cancelExercise">Cancel</button>
    ${f.own && !f.isNew ? twice("deleteExercise", f.id, "Delete this exercise", `Tap again to delete${used ? ` and take it out of ${plural(used, "workout")}` : ""}. History is kept.`, "big plain") : ""}`;
}

export const homeScreen = install => `<header><img src="./brand/mark-on-dark.svg" class="on-dark" alt="" width="34" height="34"><img src="./brand/mark-on-light.svg" class="on-light" alt="" width="34" height="34"><span class="wordmark">${APP_NAME}</span><button class="round-button" data-a="page" data-k="settings" aria-label="Settings">${icon("settings")}</button></header>
  ${UI.updateReady ? `<div class="note"><b>A new version is ready</b><p>Your records will not change.</p><button data-a="update">Update now</button></div>` : ""}
  ${install ? `<div class="note"><b>Add this to your Home Screen first</b><p>In Safari, tap Share, then Add to Home Screen, and open it from the new icon. Records made here in Safari do not carry over, and Safari can clear them.</p></div>` : ""}
  ${!S.prefs.welcomed && !S.log.length && UI.tab === 0 ? `<div class="note"><b>Before you start</b><p>Your records stay on this device. Nobody else can see them, but nobody can recover them for you either, so make a backup now and then.</p><p>The workouts and instructions are general information, not medical advice. If you have an injury or a health condition, check with a professional first.</p><button data-a="welcome">Got it</button></div>` : ""}
  ${[dashboard, workouts, exercises, create][UI.tab]()}
  <nav class="tabs" aria-label="Main">${TABS.map(([t, i], q) => `<button data-a="tab" data-k="${q}" ${UI.tab === q ? 'aria-current="page"' : ""}>${icon(i)}${t}</button>`).join("")}</nav>`;
