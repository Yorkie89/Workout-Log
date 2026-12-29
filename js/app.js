// Starts the app, draws the screen and responds to taps.
import { S, UI, allCats, allSessions, blankForm, byNewest, commit, library, load, loadImages, meta, onOtherTab, onSaved, saveActive, saveBackupTime, saveCats, saveFav } from "./state.js";
import { memory } from "./store.js";
import { elapsedText, finished, forEditing, fromEditing, hasFigures, isComplete, newWorkout, restAfter, review, setsFor, withLast } from "./logic.js";
import { clock, esc, newId, size, tidyNumber, toNumber } from "./util.js";
import { check, makeBackup, readFile, restore, unlock } from "./backup.js";
import { canTick, editScreen, greyFor, workoutScreen } from "./views/workout.js";
import { exerciseEditor, homeScreen } from "./views/home.js";
import { settingsScreen } from "./views/settings.js";

const app = document.getElementById("app"), timerBar = document.getElementById("timer");
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let storageText = "", loadError = null, ready = false;

/* ---------- drawing ---------- */
const banner = () => (document.documentElement.dataset.preview ? `<p class="alert"><b>Preview copy: nothing you enter here is saved.</b></p>` : "")
  + (memory.only && !document.documentElement.dataset.preview ? `<p class="alert"><b>Nothing is being saved. This is for looking round only.</b></p>` : "")
  + (UI.saveFailed ? `<p class="alert" role="alert"><b>Your last change was not saved.</b> Storage may be full or blocked. Make a backup before closing the app.</p>` : "")
  + (UI.notice ? `<p class="card panel" role="status">${esc(UI.notice)}</p>` : "");

function screen() {
  if (loadError) return `<h1>Workout log</h1><div class="card panel" role="alert"><h2>Your records couldn’t be opened</h2>
    <p>Nothing has been changed or erased. Close the app fully, open it again, or try now.</p><button class="big go" data-a="retry">Try again</button><button class="big" data-a="lookRound">Look round without saving</button></div>`;
  if (UI.exForm) return exerciseEditor();
  if (S.active) return workoutScreen();
  if (UI.editing) return editScreen();
  if (UI.settings) return settingsScreen(storageText);
  return homeScreen(isApple && !isInstalled && !memory.only);
}
function draw() {
  // Keep opened details open, and keep keyboard and VoiceOver focus on the button just used.
  const open = [...app.querySelectorAll("details[open][data-id]")].map(d => d.dataset.id), f = document.activeElement?.closest?.("button[data-a]")?.dataset;
  app.innerHTML = banner() + screen();
  open.forEach(id => app.querySelector(`details[data-id="${CSS.escape(id)}"]`)?.setAttribute("open", ""));
  if (f) [...app.querySelectorAll(`button[data-a="${f.a}"]`)].find(b => ["i", "j", "k"].every(k => b.dataset[k] === f[k]))?.focus({ preventScroll: true });
  tick();
}
function tick() {
  const w = S.active, t = w?.timer, on = !!t && !!(t.end || t.left) && !UI.exForm;
  timerBar.hidden = !on;
  if (w) { const el = document.getElementById("elapsed"); if (el) el.textContent = elapsedText(w); }
  if (!on) return;
  const s = t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : t.left;
  document.getElementById("clock").textContent = s ? clock(s) : "Go!";
  timerBar.querySelector("[data-a=timerPause]").textContent = t.left ? "Resume" : "Pause";
}
const top = () => scrollTo(0, 0);

/* ---------- rest timer ---------- */
const pauseTimer = t => { if (t.end) { t.left = Math.max(1, Math.ceil((t.end - Date.now()) / 1000)); t.end = 0; } };
const resumeTimer = t => { if (t.left) { t.end = Date.now() + t.left * 1000; t.left = 0; } };

/* ---------- helpers for actions ---------- */
/** The workout on screen: a live one, or a past one being corrected. */
const current = () => S.active ?? UI.editing;
const keep = () => { if (S.active) saveActive(); };
/** First tap asks, second tap goes ahead. */
const confirmed = key => { if (UI.ask === key) { UI.ask = ""; return true; } UI.ask = key; return false; };

async function saveLive(w) {
  const record = finished(w);
  if (!await commit([{ store: "workouts", put: record }, meta("active", null)])) return; // stays on screen if saving failed
  S.log = [record, ...S.log].sort(byNewest); S.active = null; UI.tab = 0; UI.finishing = false; UI.demo = false; top();
  navigator.storage?.persist?.().then(describeStorage, () => {});
}
async function saveEdit(w) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.date)) return;
  const record = fromEditing(w);
  if (!await commit([{ store: "workouts", put: record }])) return;
  S.log = S.log.map(x => x.id === w.id ? record : x).sort(byNewest); UI.editing = null; UI.finishing = false; UI.notice = "Changes saved."; top();
}
const saveCurrent = w => w === S.active ? saveLive(w) : saveEdit(w);

async function openExerciseForm(x) {
  const imgs = x ? await loadImages(x.id) : [];
  UI.exForm = { id: x?.id ?? newId(), isNew: !x, name: x?.name ?? "", type: x?.type ?? "w", side: !!x?.side, count: x?.count ?? 2, cats: [...(x?.cats ?? UI.filters)], url: x?.url ?? "", imgs: [...imgs], msg: "" };
  UI.newCat = ""; top();
}
function removeLast(sets, no, key, apply) {
  if (no <= 1) return;
  if (sets.filter(s => s.no === no).some(hasFigures) && !confirmed(key)) return;
  apply(); keep();
}

/* ---------- actions: one per data-a value. b = the button's data ---------- */
const actions = {
  // Moving round
  tab: b => { UI.tab = +b.k; UI.filters = []; top(); },
  settings: () => { UI.settings = !UI.settings; UI.backup = { pictures: true, pass: "", pass2: "", file: null, msg: "" }; UI.restore = { found: null, locked: null, pass: "", msg: "" }; describeStorage(); top(); },
  dashView: b => { UI.dashView = +b.k; },
  demo: () => { UI.demo = !UI.demo; top(); },
  workoutFilter: b => { UI.workoutFilter = b.k; },
  retry: () => start(),
  lookRound: () => { memory.only = true; return start(); },
  update: () => { updating = true; waiting?.postMessage("activate"); },

  // Choosing workouts
  start: b => { const t = allSessions().find(x => x.id === b.k); S.active = newWorkout(t, library(), S.log); UI.finishing = false; UI.open.clear(); keep(); top(); },
  favourite: b => { if (S.fav[b.k]) delete S.fav[b.k]; else S.fav[b.k] = true; saveFav(); },
  deleteSession: async b => { if (confirmed("deleteSession" + b.k) && await commit([{ store: "templates", del: b.k }])) S.templates = S.templates.filter(t => t.id !== b.k); },

  // Logging
  showLast: () => { S.active.showLast = !S.active.showLast; keep(); },
  assist: b => { const e = current().ex[b.i]; e.assist = !e.assist; keep(); },
  tick: b => {
    const w = current(), e = w.ex[b.i], s = e.sets[b.j];
    if (!s.d) {
      const full = withLast(e, s, greyFor(w, e, s));
      if (!isComplete(e, full)) return;
      Object.assign(s, full);
    }
    s.d = !s.d;
    if (w === S.active) {
      if (s.d) { const rest = restAfter(w, e, s); if (rest) w.timer = { end: Date.now() + rest * 1000, left: 0 }; }
      if (w.ex.every(x => x.sets.every(q => q.d))) w.timer = { end: 0, left: 0 };
    }
    keep();
  },
  addSet: b => { const e = current().ex[b.k]; e.sets.push(...setsFor(e, e.sets.at(-1).no + 1)); keep(); },
  removeSet: b => { const e = current().ex[b.k], no = e.sets.at(-1).no; removeLast(e.sets, no, "removeSet" + b.k, () => { e.sets = e.sets.filter(s => s.no !== no); }); },
  addRound: () => { const w = current(); w.rounds++; w.ex.forEach(e => e.sets.push(...setsFor(e, w.rounds))); keep(); },
  removeRound: () => { const w = current(), no = w.rounds; removeLast(w.ex.flatMap(e => e.sets), no, "removeRound", () => { w.ex.forEach(e => { e.sets = e.sets.filter(s => s.no !== no); }); w.rounds--; }); },
  pauseWorkout: () => { const w = S.active; if (w.pausedAt) { w.pausedFor += Date.now() - w.pausedAt; w.pausedAt = 0; resumeTimer(w.timer); } else { w.pausedAt = Date.now(); pauseTimer(w.timer); } keep(); },
  timerPause: () => { const t = S.active.timer; if (t.left) resumeTimer(t); else pauseTimer(t); keep(); },
  timerMore: () => { const t = S.active.timer; if (t.left) t.left += 30; else t.end = Math.max(t.end, Date.now()) + 30000; keep(); },
  timerStop: () => { S.active.timer = { end: 0, left: 0 }; keep(); },
  finish: async () => {
    const w = current(), r = review(w);
    if (r.done && !r.ready.length && !r.partial && !r.blank) return saveCurrent(w);
    UI.finishing = true;
  },
  finishAll: () => { const w = current(); review(w).ready.forEach(x => { x.s.d = true; }); keep(); return saveCurrent(w); },
  finishTicked: () => saveCurrent(current()),
  keepGoing: () => { UI.finishing = false; },
  discard: async () => { if (confirmed("discard") && await commit([meta("active", null)])) { S.active = null; UI.finishing = false; top(); } },

  // Correcting history
  editWorkout: b => { UI.editing = forEditing(S.log.find(w => w.id === b.k)); UI.finishing = false; UI.open.clear(); top(); },
  cancelEdit: () => { UI.editing = null; UI.finishing = false; },
  deleteWorkout: async b => { if (confirmed("deleteWorkout" + b.k) && await commit([{ store: "workouts", del: b.k }])) { S.log = S.log.filter(w => w.id !== b.k); UI.editing = null; UI.finishing = false; UI.notice = "Workout deleted."; top(); } },

  // Exercises
  info: async b => { if (UI.open.has(b.k)) UI.open.delete(b.k); else { await loadImages(b.k); UI.open.add(b.k); } },
  filter: b => { UI.filters = UI.filters.includes(b.k) ? UI.filters.filter(c => c !== b.k) : [...UI.filters, b.k]; },
  clearFilters: () => { UI.filters = []; },
  addCategory: () => {
    const n = UI.newCat.trim(); if (!n) return;
    const c = allCats().find(x => x.toLowerCase() === n.toLowerCase()) ?? n;
    if (!allCats().includes(c)) { S.cats = [...S.cats, c]; saveCats(); }
    if (UI.exForm && !UI.exForm.cats.includes(c)) UI.exForm.cats.push(c);
    UI.newCat = "";
  },
  newExercise: () => openExerciseForm(),
  editExercise: b => openExerciseForm(library()[b.k]),
  exCategory: b => { const f = UI.exForm; f.cats = f.cats.includes(b.k) ? f.cats.filter(c => c !== b.k) : [...f.cats, b.k]; },
  exCount: b => { UI.exForm.count = +b.k; },
  exSide: () => { UI.exForm.side = !UI.exForm.side; },
  removePicture: b => { UI.exForm.imgs.splice(b.k, 1); },
  cancelExercise: () => { UI.exForm = null; },
  saveExercise: async () => {
    const f = UI.exForm, name = f.name.trim(), url = f.url.trim(), old = library()[f.id];
    if (!name) { f.msg = "Add a name."; return; }
    if (f.isNew && Object.values(library()).some(x => x.name.toLowerCase() === name.toLowerCase())) { f.msg = "An exercise with that name already exists."; return; }
    if (url && !/^https?:\/\/\S+$/.test(url)) { f.msg = "The link needs to start with https://"; return; }
    const own = f.isNew || old?.custom, count = f.type === "w" ? f.count : 1;
    const x = own ? { id: f.id, custom: true, name, type: f.type, side: f.side, count, target: old?.target ?? (f.type === "t" ? "30" : "10"), cats: f.cats, url } : { id: f.id, count, cats: f.cats, url };
    if (!await commit([{ store: "exercises", put: x }, { store: "images", put: { id: f.id, imgs: f.imgs } }])) return;
    S.exercises[f.id] = x; UI.images[f.id] = f.imgs; UI.exForm = null;
    if (f.isNew && UI.tab === 3 && !S.active) UI.form.ex.push(f.id);
  },

  // Creating workouts
  formMode: b => { UI.form.mode = b.k; },
  formExercise: b => { const l = UI.form.ex, q = l.indexOf(b.k); if (q >= 0) l.splice(q, 1); else l.push(b.k); },
  clearForm: () => { UI.form = blankForm(); top(); },
  saveSession: async () => {
    const f = UI.form, name = f.name.trim(), n = k => /^\d+$/.test(String(f[k]).trim()) ? +f[k] : NaN, c = f.mode === "circuit";
    const secs = v => v >= 0 && v <= 3600;
    f.msg = !name ? "Add a name." : allSessions().some(t => t.name.toLowerCase() === name.toLowerCase()) ? "You already have a workout with that name."
      : !(n("count") >= 1 && n("count") <= 20) ? `${c ? "Rounds" : "Sets"} must be a whole number from 1 to 20.` : !secs(n("rest")) || (c && !secs(n("roundRest"))) ? "Rest must be a whole number of seconds, from 0 to 3600."
      : !f.ex.length ? "Choose at least one exercise." : "";
    if (f.msg) return;
    const t = { id: newId(), name, mode: f.mode, count: n("count"), rest: n("rest"), roundRest: c ? n("roundRest") : 0, ex: [...f.ex], created: Date.now() };
    if (!await commit([{ store: "templates", put: t }])) return;
    S.templates.push(t); UI.form = blankForm(); UI.tab = 1; UI.workoutFilter = "all"; UI.filters = []; UI.notice = `${name} saved.`; top();
  },

  // Backup and restore
  backupPictures: () => { UI.backup.pictures = !UI.backup.pictures; },
  makeBackup: async () => {
    const b = UI.backup;
    if (b.pass !== b.pass2) { b.msg = "The two passwords don’t match."; return; }
    try { b.file = await makeBackup(b); b.msg = ""; b.pass = b.pass2 = ""; } catch (err) { console.error(err); b.msg = "The backup couldn’t be made. Try again without pictures."; }
  },
  cancelBackup: () => { UI.backup.file = null; },
  saveBackup: () => {
    const b = UI.backup, f = b.file;
    const saved = async () => { b.file = null; b.msg = "Check the file is where you saved it."; await saveBackupTime(); };
    if (isApple && navigator.canShare?.({ files: [f] })) {
      // Not awaited, so a share sheet that never reports back can't lock the app.
      navigator.share({ files: [f] }).then(saved, err => { b.msg = err.name === "AbortError" ? "Not saved. Tap Save the file to try again." : "The file couldn’t be shared. Try again."; }).then(draw);
    } else {
      const a = document.createElement("a"), url = URL.createObjectURL(f);
      a.href = url; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      return saved();
    }
  },
  unlock: async () => { const r = UI.restore; try { r.found = check(await unlock(r.locked, r.pass)); r.locked = null; r.msg = ""; } catch (err) { r.msg = err.message; } r.pass = ""; },
  cancelRestore: () => { UI.restore = { found: null, locked: null, pass: "", msg: "" }; },
  merge: () => finishRestore(false),
  replace: () => { if (confirmed("replace")) return finishRestore(true); },
};
async function finishRestore(replace) {
  const done = await restore(UI.restore.found, replace);
  UI.restore = { found: done ? null : UI.restore.found, locked: null, pass: "", msg: done ?? "The restore failed. Nothing was changed." };
}

/* ---------- events ---------- */
let busy = false;
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-a]");
  if (!b || busy || !actions[b.dataset.a]) return;
  busy = true; UI.notice = "";
  const asked = UI.ask;
  try { await actions[b.dataset.a](b.dataset); }
  catch (err) { console.error(err); UI.notice = "Something went wrong. Your saved records have not changed."; }
  finally { busy = false; }
  if (UI.ask === asked) UI.ask = ""; // any other tap cancels a "tap again"
  draw();
  if (UI.finishing) document.getElementById("finish")?.scrollIntoView({ block: "center" });
});

document.addEventListener("input", ev => {
  const t = ev.target, d = t.dataset;
  if (d.f) {
    const w = current(), e = w.ex[d.i], s = e.sets[d.j], v = tidyNumber(t.value, d.f === "kg");
    if (t.value !== v) t.value = v;
    s[d.f] = v;
    if (!isComplete(e, s)) s.d = false;
    const b = app.querySelector(`[data-a=tick][data-i="${d.i}"][data-j="${d.j}"]`);
    b.setAttribute("aria-pressed", s.d); b.disabled = !s.d && !canTick(w, e, s);
    keep();
  }
  else if (d.w) UI.editing[d.w] = d.w === "mins" ? (t.value = tidyNumber(t.value)) : t.value;
  else if ("newCat" in d) UI.newCat = t.value;
  else if (d.form) UI.form[d.form] = t.value;
  else if (d.ex && d.ex !== "type") UI.exForm[d.ex] = t.value;
  else if (d.backup) UI.backup[d.backup] = t.value;
  else if (d.restore) UI.restore[d.restore] = t.value;
});

document.addEventListener("change", async ev => {
  const t = ev.target, d = t.dataset;
  if (d.pick) UI[d.pick] = t.value;
  else if (d.ex === "type") UI.exForm.type = t.value;
  else if ("copy" in d) {
    const c = allSessions().find(x => x.id === t.value), lib = library();
    UI.form = c ? { name: `${c.name} copy`, mode: c.mode, count: String(c.count), rest: String(c.rest), roundRest: String(c.roundRest || 90), ex: c.ex.filter(id => lib[id]), msg: "" } : blankForm();
  }
  else if ("pictures" in d) await addPictures(UI.exForm, [...t.files]);
  else if ("backupFile" in d) await openBackup(t.files[0]);
  else return;
  draw();
});

/** Shrink pictures to 1000 pixels so they don't fill the phone. */
async function addPictures(form, files) {
  form.msg = "";
  for (const f of files) {
    try {
      const b = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(b.width, b.height)), c = document.createElement("canvas");
      c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
      form.imgs.push(c.toDataURL("image/jpeg", .75));
    } catch { form.msg = "One picture couldn’t be read."; }
  }
}
async function openBackup(file) {
  const r = UI.restore = { found: null, locked: null, pass: "", msg: "", size: file?.size ?? 0 };
  if (!file) return;
  try { const f = readFile(await file.text()); if (f.locked) r.locked = f; else r.found = check(f); } catch (err) { r.msg = err.message; }
}
async function describeStorage() {
  try {
    const { usage } = await navigator.storage.estimate(), safe = await navigator.storage.persisted();
    storageText = `Using about ${size(usage ?? 0)}. ${safe ? "This device has agreed to keep the data." : "This device may clear the data if it runs short of space."}`;
    if (UI.settings) draw();
  } catch { /* older browsers can't say */ }
}

/* ---------- starting up and staying in step ---------- */
async function start() {
  if (document.documentElement.dataset.preview) memory.only = true;
  try { await load(); loadError = null; ready = true; } catch (err) { console.error(err); loadError = err; }
}
/** Pick up anything saved in another tab. Redraws only if something changed, so an open file picker isn't disturbed. */
async function refresh() {
  if (!ready || memory.only) return;
  const before = JSON.stringify(S);
  try { await load(); if (JSON.stringify(S) !== before) draw(); } catch (err) { console.error(err); }
}
onSaved(draw);
onOtherTab(refresh);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

let waiting = null, updating = false;
async function offline() {
  if (!("serviceWorker" in navigator) || !isSecureContext || document.documentElement.dataset.preview) return;
  const found = worker => { waiting = worker; UI.updateReady = true; if (ready && !S.active) draw(); };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating) location.reload(); });
  const reg = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
  if (reg.waiting) found(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) found(w); });
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
}
start().then(() => { draw(); setInterval(tick, 500); });
offline().catch(err => console.warn("Offline use is not available:", err));
