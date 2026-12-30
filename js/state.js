// What the app knows (S), what the screen is showing (UI), and the only functions that save.
import { CATEGORIES, EQUIPMENT, EXERCISES, SESSIONS } from "./data.js";
import { readAll, readOne, write } from "./store.js";
import { progress, settle } from "./programme.js";

/** Saved on the device. */
export const S = {
  active: null, log: [], templates: [], exercises: {}, cats: [], fav: {}, lastBackup: 0,
  weights: [],                                         // body weight: { date, kg }, oldest first, one a day
  hidden: [],                                          // ids of built-in sessions the user removed
  programmes: { list: [], active: null },              // see programme.js. active = id of the one being followed
  equipment: { on: true, have: {}, custom: [] },       // have: { id: "weights or notes" }
  prefs: { sound: true, awake: true, theme: "dark", range: "recent" },  // for this device only
  cloud: null,                                         // Dropbox: see cloud.js
};

export const blankForm = () => ({ id: null, builtIn: false, name: "", mode: "standard", count: "3", rest: "60", roundRest: "90", ex: [], msg: "" });
export const blankShare = (side = "send") => ({ side, pick: { exercises: new Set(), templates: new Set(), programmes: new Set() }, pictures: false, file: null, inFile: null, take: { exercises: new Set(), templates: new Set(), programmes: new Set() }, msg: "" });
export const blankProgramme = () => ({ id: null, name: "", items: [], days: [], perWeek: "", weeks: "", msg: "" });
/** Screen only: forgotten when the app closes. */
export const UI = {
  tab: 0, page: "", filters: [], kit: [], search: "", canDo: false, newCat: "", newKit: "", open: new Set(), ask: "", notice: "",
  dashView: 0, overall: "strength", weigh: { date: "", kg: "", msg: "" }, dashWorkout: "", dashExercise: "", demo: false, workoutFilter: "all", summary: null,
  form: blankForm(), making: "workout", prog: blankProgramme(), share: blankShare(), exForm: null, editing: null, finishing: false,
  images: {}, saveFailed: false, updateReady: false, quick: null, code: "", cloudMsg: "", cloudBusy: false, cloudFound: null,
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
    // Version 1.0 saved a plain list of exercise ids.
    S.templates = d.templates.sort((a, b) => a.created - b.created).map(t => ({ ...t, ex: t.ex.map(x => typeof x === "string" ? { id: x, target: "" } : x) }));
    S.exercises = Object.fromEntries(d.exercises.map(e => [e.id, e]));
    S.cats = meta.cats ?? [];
    S.fav = meta.fav ?? {};
    S.lastBackup = meta.lastBackup ?? 0;
    S.hidden = meta.hidden ?? [];
    S.weights = meta.weights ?? [];
    S.programmes = meta.programmes ?? { list: [], active: null };
    S.equipment = meta.equipment ?? { on: true, have: {}, custom: [] };
    S.prefs = { sound: true, awake: true, theme: "dark", range: "recent", ...meta.prefs };
    S.cloud = meta.cloud ?? null;
    return;
  }
}
/** Another tab saved something. */
export const onOtherTab = fn => others?.addEventListener("message", fn);

/* ---------- saving ---------- */
let afterSave = () => {}, afterChange = () => {};
export const onSaved = fn => { afterSave = fn; };
/** Runs after anything that belongs in a backup changes. */
export const onChange = fn => { afterChange = fn; };
export const changeCount = () => kept;
let kept = 0; // counts changes that belong in a backup

const inRecords = o => ["workouts", "templates", "exercises"].includes(o.store) || (o.store === "meta" && ["cats", "fav", "equipment", "hidden", "programmes", "weights"].includes(o.put?.id));

/** Save in order. Resolves true or false; a failure also shows a banner. */
export function commit(ops) {
  changes++;
  const records = ops.some(inRecords), pictures = ops.some(o => o.store === "images"), matters = records || pictures;
  if (matters) kept++;
  if (matters && S.cloud) { // note what still has to reach Dropbox, in the same save
    S.cloud.todo = { records: S.cloud.todo.records || records, pictures: S.cloud.todo.pictures || pictures };
    ops = [...ops, meta("cloud", S.cloud)];
  }
  const job = queue.then(() => write(ops));
  queue = job.catch(() => {});
  return job.then(() => { others?.postMessage(1); return true; }, err => { console.error(err); return false; })
    .then(ok => { if (UI.saveFailed === ok) { UI.saveFailed = !ok; afterSave(); } if (ok && matters) afterChange(); return ok; });
}
export const meta = (id, value) => ({ store: "meta", put: { id, value } });
export const saveActive = () => commit([meta("active", S.active)]);
export const saveCats = () => commit([meta("cats", S.cats)]);
export const saveFav = () => commit([meta("fav", S.fav)]);
export const saveEquipment = () => commit([meta("equipment", S.equipment)]);
export const savePrefs = () => commit([meta("prefs", S.prefs)]);
export const saveCloud = () => commit([meta("cloud", S.cloud)]);
export function saveBackupTime() { S.lastBackup = Date.now(); return commit([meta("lastBackup", S.lastBackup)]); }

/* ---------- lookups ---------- */
/** Built-in exercises with the user's changes on top, plus their own. */
export function library() {
  const all = Object.assign(Object.create(null), Object.fromEntries(EXERCISES.map(e => [e.id, e])));
  for (const e of Object.values(S.exercises)) {
    if (all[e.id]) all[e.id] = { ...all[e.id], ...e };
    else if (e.custom) all[e.id] = e;
  }
  return all;
}
export const allCats = () => [...CATEGORIES, ...S.cats];
/** Built-in sessions (with the user's edits, if any), then their own. */
export const everySession = () => [
  ...SESSIONS.map(t => S.templates.find(x => x.id === t.id) ?? t),
  ...S.templates.filter(t => !SESSIONS.some(x => x.id === t.id)),
];
/** The same, without built-in ones the user has removed. */
export const allSessions = () => everySession().filter(t => !S.hidden.includes(t.id));
/** Each session keeps one of the four plate colours, even in history after it is removed. */
export function colourOf(sessionId) {
  const i = everySession().findIndex(t => t.id === sessionId);
  return i < 0 ? "c-none" : `c${i % 4}`;
}

/* ---------- programmes ---------- */
export const activeProgramme = () => S.programmes.list.find(p => p.id === S.programmes.active) ?? null;
export const programmeProgress = p => progress(p, S.log, allSessions().map(t => t.id));
/** Workouts that fill the bar each week. 0 = no weekly number, which is how everyone starts. */
export const weekTarget = () => activeProgramme()?.perWeek || S.prefs.goal || 0;
/** Save the list and which one is followed together. */
export async function saveProgrammes(list, active) {
  const value = { list: settle(list, active), active };
  if (!await commit([meta("programmes", value)])) return false;
  S.programmes = value; return true;
}

/* ---------- equipment: advice only, it never stops an exercise ---------- */
export const allEquipment = () => [...EQUIPMENT, ...S.equipment.custom];
export const usingEquipment = () => S.equipment.on && Object.keys(S.equipment.have).length > 0;
/** Names of what this exercise needs and the user doesn't have. Empty if equipment isn't set up. */
export function missing(x) {
  if (!usingEquipment() || !x?.needs?.length) return [];
  const have = new Set(Object.keys(S.equipment.have));
  EQUIPMENT.forEach(q => { if (have.has(q.id)) q.covers?.forEach(id => have.add(id)); });
  return allEquipment().filter(q => x.needs.includes(q.id) && !have.has(q.id)).map(q => q.name);
}

/** Equipment that at least one exercise uses, for filtering. */
export const equipmentInUse = () => { const used = new Set(Object.values(library()).flatMap(e => e.needs ?? [])); return allEquipment().filter(q => used.has(q.id) || q.covers?.some(id => used.has(id))); };
/** Does this exercise use the equipment? An adjustable bench also finds flat bench exercises. */
const uses = (x, id) => id === "none" ? !x.needs?.length : [id, ...(EQUIPMENT.find(q => q.id === id)?.covers ?? [])].some(i => x.needs?.includes(i));

export function filteredExercises() {
  const words = UI.search.toLowerCase().split(/\s+/).filter(Boolean);
  return Object.values(library())
    .filter(e => UI.filters.every(c => e.cats.includes(c)) && UI.kit.every(id => uses(e, id)) && (!UI.canDo || !missing(e).length)
      && words.every(w => `${e.name} ${e.cats.join(" ")}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Pictures are read only when an exercise is opened, to keep the app light. */
export async function loadImages(id) {
  if (!UI.images[id]) UI.images[id] = (await readOne("images", id))?.imgs ?? [];
  return UI.images[id];
}
