// Workouts, Exercises and Create tabs, the exercise editor, and the frame around them.
import { S, UI, allSessions, filteredExercises, library } from "../state.js";
import { esc, plural, ukDate } from "../util.js";
import { KINDS, categoryPicker, exerciseInfo, filters, options, pick, twice } from "./parts.js";
import { dashboard } from "./dashboard.js";

const TABS = ["Dashboard", "Workouts", "Exercises", "Create"];

const setText = (e, s) => {
  const kg = s.kg === null || (!s.kg && e.type !== "w") ? "" : e.assist ? `${s.kg} kg assist` : `${s.kg} kg${e.type === "w" && e.count > 1 ? " each" : ""}`;
  return [s.side, kg, s.r !== null && e.type !== "t" && `${s.r} reps`, e.type === "t" && s.sec !== null && `${s.sec} s`].filter(Boolean).join(" ");
};

function workouts() {
  const shown = allSessions().filter(t => UI.workoutFilter === "all" || t.mode === UI.workoutFilter).sort((a, b) => !!S.fav[b.id] - !!S.fav[a.id]);
  return `<div class="chips">${[["all", "All"], ...Object.entries(KINDS)].map(([v, t]) => pick("workoutFilter", v, t, UI.workoutFilter === v)).join("")}</div>
    ${shown.map(t => `<div class="wo"><button class="big" data-a="start" data-k="${esc(t.id)}"><h2>${esc(t.name)}</h2>${KINDS[t.mode]}, ${plural(t.count, t.mode === "circuit" ? "round" : "set")}, ${plural(t.ex.length, "exercise")}</button>
      <button class="star" data-a="favourite" data-k="${esc(t.id)}" aria-pressed="${!!S.fav[t.id]}" aria-label="Favourite ${esc(t.name)}">${S.fav[t.id] ? "★" : "☆"}</button></div>
      ${t.builtIn ? "" : `<p>${twice("deleteSession", t.id, `Delete ${esc(t.name)}`, "Tap again to delete")}</p>`}`).join("")
      || "<p>No standard set workouts yet. Open Create to make one, or copy a workout and change its type.</p>"}
    <h2>History</h2>${S.log.map(w => `<details data-id="h-${esc(w.id)}"><summary>${esc(w.name)}, ${ukDate(w.date)} (${w.mins} min)</summary>
      ${w.ex.map(e => `<p><b>${esc(e.name)}</b><br>${e.sets.filter(s => s.d).map(s => esc(setText(e, s))).join(", ") || "Not done"}</p>`).join("")}
      <button data-a="editWorkout" data-k="${esc(w.id)}">Edit or delete</button></details>`).join("") || "<p>Finished workouts appear here.</p>"}`;
}

const exercises = () => `<button class="big go" data-a="newExercise">Create an exercise</button>${filters()}
  ${filteredExercises().map(x => { const on = UI.open.has(x.id); return `<section><h2>${esc(x.name)}</h2><button data-a="info" data-k="${esc(x.id)}" aria-expanded="${on}">${on ? "Less" : "More info"}</button>${on ? exerciseInfo(x) : ""}</section>`; }).join("") || "<p>No exercises match all these filters.</p>"}`;

function create() {
  const f = UI.form, c = f.mode === "circuit", lib = library(), list = filteredExercises();
  const num = (k, t) => `<label>${t}<input inputmode="numeric" data-form="${k}" value="${esc(f[k])}"></label>`;
  return `<p></p><label>Copy an existing workout<select data-copy><option value="">Start from blank</option>${options(allSessions().map(t => [t.id, t.name]))}</select></label>
    <label>Name<input data-form="name" maxlength="60" value="${esc(f.name)}"></label>
    <div class="pair">${pick("formMode", "standard", "Standard sets", !c)}${pick("formMode", "circuit", "Circuit", c)}</div><p></p>
    ${num("count", c ? "Rounds" : "Sets per exercise")}${num("rest", c ? "Rest between exercises (seconds)" : "Rest between sets (seconds)")}${c ? num("roundRest", "Rest between rounds (seconds)") : ""}
    <h2>Exercises</h2><p>Chosen, in order: ${f.ex.map(id => esc(lib[id]?.name)).join(", ") || "none yet"}</p><button class="big" data-a="newExercise">Create an exercise</button>${filters()}
    ${list.map(x => { const q = f.ex.indexOf(x.id); return pick("formExercise", x.id, `${q >= 0 ? `${q + 1}. ` : ""}${esc(x.name)}`, q >= 0, "big"); }).join("") || "<p>No exercises match all these filters.</p>"}
    <p role="alert"><b>${esc(f.msg)}</b></p><button class="big go" data-a="saveSession">Save workout</button><button class="big" data-a="clearForm">Clear form</button>`;
}

export function exerciseEditor() {
  const f = UI.exForm, own = f.isNew;
  return `<h1>${own ? "New exercise" : esc(f.name)}</h1>
    ${own ? `<label>Name<input data-ex="name" maxlength="80" value="${esc(f.name)}"></label>
      <label>Type<select data-ex="type">${options([["w", "Uses weights"], ["b", "Bodyweight reps"], ["a", "Bodyweight, can be assisted"], ["t", "Timed"]], f.type)}</select></label>
      ${pick("exSide", "", `Log left and right separately: ${f.side ? "yes" : "no"}`, f.side, "big")}` : ""}
    ${f.type === "w" ? `<h2>Weights held at once</h2><div class="pair">${pick("exCount", 1, "One", f.count === 1)}${pick("exCount", 2, "Two", f.count === 2)}</div><p>Always log the weight of one dumbbell. With two, the total lifted is doubled.</p>` : ""}
    <h2>Categories</h2>${categoryPicker(f.cats)}
    <label>YouTube link<input type="url" data-ex="url" value="${esc(f.url)}" placeholder="https://"></label>
    <label>Add screenshots or photos<input type="file" accept="image/*" multiple data-pictures></label>
    ${f.imgs.map((s, q) => `<img src="${esc(s)}" alt="Picture ${q + 1}"><button data-a="removePicture" data-k="${q}">Remove picture</button>`).join("")}
    <p role="alert"><b>${esc(f.msg)}</b></p><button class="big go" data-a="saveExercise">Save exercise</button><button class="big" data-a="cancelExercise">Cancel</button>`;
}

export const homeScreen = install => `<header><h1>Workout log</h1><button data-a="settings">Backup</button></header>
  <nav class="tabs">${TABS.map((t, q) => pick("tab", q, t, UI.tab === q)).join("")}</nav>
  ${UI.updateReady ? `<div class="card panel"><b>A new version is ready</b><p>Your records will not change.</p><button class="go" data-a="update">Update now</button></div>` : ""}
  ${install ? `<div class="card panel"><b>Add this to your Home Screen first</b><p>In Safari, tap Share, then Add to Home Screen, and open it from the new icon. Records made here in Safari do not carry over, and Safari can clear them.</p></div>` : ""}
  ${[dashboard, workouts, exercises, create][UI.tab]()}`;
