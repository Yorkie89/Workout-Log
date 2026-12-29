// What the app knows (S), what the screen is showing (UI), and the only functions that save.
import { CATEGORIES, EXERCISES, SESSIONS } from "./data.js";
import { readAll, readOne, write } from "./store.js";

/** Saved on the device. */
export const S = { active: null, log: [], templates: [], exercises: {}, cats: [], fav: {}, lastBackup: 0 };

export const blankForm = () => ({ name: "", mode: "standard", count: "3", rest: "60", roundRest: "90", ex: [], msg: "" });
/** Screen only: forgotten when the app closes. */
export const UI = {
  tab: 0, settings: false, filters: [], newCat: "", open: new Set(), ask: "", notice: "",
  dashView: 0, dashWorkout: "", dashExercise: "", demo: false, workoutFilter: "all",
  form: blankForm(), exForm: null, editing: null, finishing: false,
  images: {}, saveFailed: false, updateReady: false,
  backup: { pictures: true, pass: "", pass2: "", file: null, msg: "" },
  restore: { found: null, locked: null, pass: "", msg: "" },
};

export const byNewest = (a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt;

/* ---------- loading ---------- */
let changes = 0, queue = Promise.resolve();
const others = "BroadcastChannel" in self ? new BroadcastChannel("workout-log") : null;

/** Read everything from the device. If something is saved while reading, read again so nothing is lost. */
export async function load() {
  for (;;) {
    await queue.catch(() => {});
    const before = changes, d = await readAll(["workouts", "templates", "exercises", "meta"]);
    if (before !== changes) continue;
    const meta = Object.fromEntries(d.meta.map(m => [m.id, m.value]));
    S.active = meta.active ?? null;
    S.log = d.workouts.sort(byNewest);
    S.templates = d.templates.sort((a, b) => a.created - b.created);
    S.exercises = Object.fromEntries(d.exercises.map(e => [e.id, e]));
    S.cats = meta.cats ?? [];
    S.fav = meta.fav ?? {};
    S.lastBackup = meta.lastBackup ?? 0;
    return;
  }
}
/** Another tab saved something. */
export const onOtherTab = fn => others?.addEventListener("message", fn);

/* ---------- saving ---------- */
let afterSave = () => {};
export const onSaved = fn => { afterSave = fn; };

/** Save in order. Resolves true or false; a failure also shows a banner. */
export function commit(ops) {
  changes++;
  const job = queue.then(() => write(ops));
  queue = job.catch(() => {});
  return job.then(() => { others?.postMessage(1); return true; }, err => { console.error(err); return false; })
    .then(ok => { if (UI.saveFailed === ok) { UI.saveFailed = !ok; afterSave(); } return ok; });
}
export const meta = (id, value) => ({ store: "meta", put: { id, value } });
export const saveActive = () => commit([meta("active", S.active)]);
export const saveCats = () => commit([meta("cats", S.cats)]);
export const saveFav = () => commit([meta("fav", S.fav)]);
export function saveBackupTime() { S.lastBackup = Date.now(); return commit([meta("lastBackup", S.lastBackup)]); }

/* ---------- lookups ---------- */
/** Built-in exercises with the user's changes on top, plus their own. */
export function library() {
  const all = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
  for (const e of Object.values(S.exercises)) {
    if (all[e.id]) all[e.id] = { ...all[e.id], ...e };
    else if (e.custom) all[e.id] = e;
  }
  return all;
}
export const allCats = () => [...CATEGORIES, ...S.cats];
export const allSessions = () => [...SESSIONS, ...S.templates];
export function filteredExercises() {
  return Object.values(library())
    .filter(e => UI.filters.every(c => e.cats.includes(c)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Pictures are read only when an exercise is opened, to keep the app light. */
export async function loadImages(id) {
  if (!UI.images[id]) UI.images[id] = (await readOne("images", id))?.imgs ?? [];
  return UI.images[id];
}
