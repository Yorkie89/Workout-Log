// Starts the app, draws the screen and responds to taps.
import { S, UI, activeProgramme, blankProgramme, blankShare, programmeProgress, saveProgrammes, allCats, allSessions, allEquipment, blankForm, byNewest, changeCount, colourOf, commit, library, load, loadImages, meta, onChange, onOtherTab, onSaved,
  saveActive, saveBackupTime, saveCats, saveEquipment, saveFav, savePrefs } from "./state.js";
import { memory } from "./store.js";
import { elapsedText, finished, forEditing, fromEditing, hasFigures, isComplete, newWorkout, noTimer, restAfter, review, setsFor, tidyTarget, withLast } from "./logic.js";
import { clock, esc, isoDate, newId, size, tidyNumber, toNumber } from "./util.js";
import { check, makeBackup, readFile, restore, unlock } from "./backup.js";
import { KINDS_SHARED, addShare, makeShare, readShare, shareable } from "./share.js";
import { summary } from "./views/share.js";
import { restarted, withNewItems } from "./programme.js";
import { addReadyMade } from "./readymade.js";
import * as cloud from "./cloud.js";
import { beep, keepAwake, unlockSound } from "./device.js";
import { canTick, editScreen, greyFor, summaryScreen, workoutScreen } from "./views/workout.js";
import { backupDue } from "./views/dashboard.js";
import { exerciseEditor, exerciseList, homeScreen } from "./views/home.js";
import { page } from "./views/settings.js";
import { readChart } from "./views/trend.js";

const app = document.getElementById("app"), timerBar = document.getElementById("timer");
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const top_ = window.top;
let storageText = "", loadError = null, ready = false;

/* ---------- drawing ---------- */
const banner = () => (document.documentElement.dataset.preview ? `<p class="alert"><b>Preview copy: nothing you enter here is saved.</b></p>` : "")
  + (memory.only && !document.documentElement.dataset.preview ? `<p class="alert"><b>Nothing is being saved. This is for looking round only.</b></p>` : "")
  + (UI.saveFailed ? `<p class="alert" role="alert"><b>Your last change was not saved.</b> Storage may be full or blocked. Make a backup before closing the app.</p>` : "")
  + (UI.notice ? `<p class="note" role="status">${esc(UI.notice)}</p>` : "");

function screen() {
  if (loadError) return `<h1>Spotter</h1><div class="note" role="alert"><h2>Your records couldn’t be opened</h2>
    <p>Nothing has been changed or erased. Close the app fully, open it again, or try now.</p><button class="big go" data-a="retry">Try again</button><button class="big" data-a="lookRound">Look round without saving</button></div>`;
  if (UI.exForm) return exerciseEditor();
  if (S.active) return workoutScreen();
  if (UI.editing) return editScreen();
  if (UI.summary) return summaryScreen();
  if (UI.page) return page(storageText);
  return homeScreen(isApple && !isInstalled && !memory.only);
}
function draw() {
  waitingDraw = false;
  // Keep opened details open, and keep keyboard and VoiceOver focus on the button just used.
  const open = [...app.querySelectorAll("details[open][data-id]")].map(d => d.dataset.id), f = document.activeElement?.closest?.("button[data-a]")?.dataset;
  let page;
  try { page = screen(); } catch (err) {
    console.error(err);
    page = `<h1>Spotter</h1><div class="note" role="alert"><h2>This screen couldn’t be shown</h2><p>Your records are safe. You can still use the rest of the app, and make a backup.</p><button class="big go" data-a="tab" data-k="1">Go to Workouts</button><button class="big" data-a="escape">Go to Backup</button></div>`;
  }
  app.innerHTML = banner() + page;
  open.forEach(id => app.querySelector(`details[data-id="${CSS.escape(id)}"]`)?.setAttribute("open", ""));
  if (f) [...app.querySelectorAll(`button[data-a="${f.a}"]`)].find(b => ["i", "j", "k"].every(k => b.dataset[k] === f[k]))?.focus({ preventScroll: true });
  tick(); keepAwake(); getBackupReady();
}
/** For changes that arrive by themselves: wait until typing stops, so the keyboard never closes. */
let waitingDraw = false;
const typing = () => document.activeElement?.matches?.("#app input, #app select, #app textarea");
const drawSoon = () => { if (!ready) return; if (typing()) waitingDraw = true; else draw(); };
document.addEventListener("focusout", () => setTimeout(() => { if (waitingDraw && !typing()) draw(); }, 300));

function applyTheme() {
  const t = S.prefs.theme === "auto" ? matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark" : S.prefs.theme;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "light" ? "#eef0ec" : "#1e2126");
}
matchMedia("(prefers-color-scheme: light)").addEventListener("change", applyTheme);

/** Make the backup file before it is asked for, so saving it takes one tap. */
let making = false;
async function getBackupReady() {
  const wanted = !S.active && ready && (UI.page === "backup" || (UI.tab === 0 && !UI.page && backupDue()));
  if (!wanted || making || UI.quick?.stamp === changeCount()) return;
  making = true; UI.quick = null;
  const stamp = changeCount();
  try { UI.quick = { stamp, file: await makeBackup() }; } catch (err) { console.error(err); UI.backup.msg = "The backup couldn’t be made."; }
  making = false;
  if (UI.quick) drawSoon();
}

let lastSecond = -1;
function tick() {
  const w = S.active, t = w?.timer, on = !!t && !!(t.end || t.left) && !UI.exForm;
  timerBar.hidden = !on;
  if (w) { const el = document.getElementById("elapsed"); if (el) el.textContent = elapsedText(w); }
  if (!on) { lastSecond = -1; return; }
  const now = Date.now(), s = t.end ? Math.max(0, Math.ceil((t.end - now) / 1000)) : t.left;
  if (t.end && s !== lastSecond) {
    if (s > 0 && s <= 3 && lastSecond > 0) beep(false);
    if (!s && lastSecond > 0 && now - t.end < 1500) beep(true);
    lastSecond = s;
  }
  if (t.end && now - t.end > 30000) { w.timer = noTimer(); saveActive(); timerBar.hidden = true; return; }
  document.getElementById("clock").textContent = s ? clock(s) : "Go!";
  timerBar.className = `${colourOf(w.sessionId)} ${s ? "" : "up"}`;
  timerBar.style.setProperty("--left", `${Math.min(100, 100 * (t.end ? Math.max(0, t.end - now) / 1000 : t.left) / (t.total || 1))}%`);
  const pause = timerBar.querySelector("[data-a=timerPause]");
  pause.textContent = t.left ? "Resume" : "Pause"; pause.hidden = !s;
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
  S.log = [record, ...S.log].sort(byNewest); S.active = null; UI.tab = 0; UI.finishing = false; UI.demo = false; UI.summary = record; top();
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
  UI.exForm = { id: x?.id ?? newId(), isNew: !x, name: x?.name ?? "", type: x?.load ? "c" : x?.type ?? "w", side: !!x?.side, count: x?.count ?? 2, cats: [...(x?.cats ?? UI.filters)], url: x?.url ?? "", how: x?.custom ? x.how ?? "" : "", target: x?.target ?? "", needs: [...(x ? x.needs ?? [] : UI.kit.filter(id => id !== "none"))], own: !x || !!x.custom, imgs: [...imgs], msg: "" };
  UI.newCat = ""; top();
}
function removeLast(sets, no, key, apply) {
  if (no <= 1) return;
  if (sets.filter(s => s.no === no).some(hasFigures) && !confirmed(key)) return;
  apply(); keep();
}

const nowFollowing = (name, was) => `You are now following ${name}.${was && was !== name ? ` ${was} is paused with its place kept.` : ""}`;

/* ---------- actions: one per data-a value. b = the button's data ---------- */
const actions = {
  // Moving round
  escape: () => { UI.editing = UI.exForm = UI.summary = null; UI.page = "backup"; top(); },
  welcome: () => { S.prefs.welcomed = true; return savePrefs(); },
  tab: b => { UI.editing = UI.summary = null; if (UI.tab === 3 && +b.k !== 3) { if (UI.form.id) UI.form = blankForm(); if (UI.prog.id) UI.prog = blankProgramme(); } UI.tab = +b.k; UI.filters = []; UI.kit = []; UI.search = ""; UI.page = ""; top(); },
  page: async b => {
    UI.from = UI.page; UI.page = b.k; UI.backup = { pictures: true, pass: "", pass2: "", file: null, msg: "" }; UI.restore = { found: null, locked: null, pass: "", msg: "" }; describeStorage(); top();
    if (b.k === "share") UI.share = blankShare();
    if (b.k === "backup") await getSignInReady();
  },
  pref: b => { S.prefs[b.k] = !S.prefs[b.k]; savePrefs(); },
  theme: b => { S.prefs.theme = b.k; savePrefs(); applyTheme(); },
  closeSummary: () => { UI.summary = null; top(); },
  dashView: b => { UI.dashView = +b.k; },
  range: b => { S.prefs.range = b.k; savePrefs(); },
  overall: b => { UI.overall = b.k; },
  saveWeight: async () => {
    const f = UI.weigh, kg = toNumber(f.kg), date = f.date || isoDate();
    f.msg = !(kg >= 20 && kg <= 400) ? "Type your weight in kg." : !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > isoDate() ? "Choose a date up to today." : "";
    if (f.msg) return;
    const list = [...S.weights.filter(w => w.date !== date), { date, kg }].sort((x, y) => x.date.localeCompare(y.date)); // one a day: a second replaces the first
    if (await commit([meta("weights", list)])) { S.weights = list; UI.weigh = { date: "", kg: "", msg: "" }; UI.notice = `${kg} kg saved.`; }
  },
  deleteWeight: async b => { if (!confirmed("deleteWeight" + b.k)) return; const list = S.weights.filter(w => w.date !== b.k); if (await commit([meta("weights", list)])) S.weights = list; },
  demo: () => { UI.demo = !UI.demo; top(); },
  workoutFilter: b => { UI.workoutFilter = b.k; },
  retry: () => start(),
  lookRound: () => { memory.only = true; return start(); },
  update: () => { updating = true; waiting?.postMessage("activate"); },

  // Choosing workouts
  start: b => { const t = allSessions().find(x => x.id === b.k); S.active = newWorkout(t, library(), S.log); UI.finishing = false; UI.open.clear(); keep(); top(); },
  favourite: b => { if (S.fav[b.k]) delete S.fav[b.k]; else S.fav[b.k] = true; saveFav(); },
  editSession: b => {
    const t = allSessions().find(x => x.id === b.k);
    UI.form = { ...fromSession(t), id: t.id, builtIn: !!t.builtIn, name: t.name }; UI.tab = 3; UI.making = "workout"; UI.filters = []; UI.kit = []; UI.search = ""; top();
  },
  deleteSession: async b => {
    if (!confirmed("deleteSession" + b.k) || !await commit([{ store: "templates", del: b.k }])) return;
    S.templates = S.templates.filter(t => t.id !== b.k); UI.notice = UI.form.builtIn ? "The original is back." : "Workout deleted."; UI.form = blankForm(); UI.tab = 1; top();
  },
  hideSession: async b => {
    if (!confirmed("hideSession" + b.k)) return;
    const hidden = [...S.hidden, b.k], fav = { ...S.fav }; delete fav[b.k];
    if (!await commit([meta("hidden", hidden), meta("fav", fav)])) return;
    S.hidden = hidden; S.fav = fav; UI.notice = `${UI.form.name} removed. You can bring it back at the bottom of Workouts.`; UI.form = blankForm(); UI.tab = 1; top();
  },
  showSessions: async () => { if (await commit([meta("hidden", [])])) S.hidden = []; },

  // Programmes
  making: b => { UI.making = b.k; },
  newWorkout: () => { UI.page = ""; UI.tab = 3; UI.making = "workout"; top(); },
  newProgramme: () => { UI.page = ""; UI.tab = 3; UI.making = "programme"; if (UI.prog.id) UI.prog = blankProgramme(); top(); },
  editProgramme: b => {
    const p = S.programmes.list.find(x => x.id === b.k), have = allSessions().map(t => t.id);
    UI.prog = { id: p.id, name: p.name, items: p.items.filter(id => have.includes(id)), days: [...p.days], perWeek: p.perWeek ? String(p.perWeek) : "", weeks: p.weeks ? String(p.weeks) : "", msg: "" }; UI.tab = 3; UI.making = "programme"; top();
  },
  progAdd: b => { UI.prog.items.push(b.k); UI.prog.msg = ""; },
  progAddAll: () => { UI.prog.items.push(...allSessions().map(t => t.id)); UI.prog.msg = ""; },
  progRemove: b => { UI.prog.items.splice(b.i, 1); },
  progMove: b => { const l = UI.prog.items, i = +b.i; l.splice(i + +b.k, 0, l.splice(i, 1)[0]); },
  progDay: b => { const f = UI.prog, d = +b.k; f.days = f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d].sort(); },
  saveProgramme: async () => {
    const f = UI.prog, name = f.name.trim(), n = v => /^\d+$/.test(v.trim()) ? +v : NaN, { list, active } = S.programmes;
    const perWeek = f.days.length || (f.perWeek.trim() ? n(f.perWeek) : 0), weeks = f.weeks.trim() ? n(f.weeks) : 0;
    f.msg = !name ? "Add a name." : list.some(p => p.id !== f.id && p.name.toLowerCase() === name.toLowerCase()) ? "You already have a programme with that name."
      : !f.items.length ? "Add at least one workout." : (f.perWeek.trim() || f.days.length) && !(perWeek >= 1 && perWeek <= 7) ? "Workouts a week must be a whole number from 1 to 7, or blank to go at your own pace." : !(weeks >= 0 && weeks <= 104) ? "Weeks must be a whole number up to 104, or blank to keep going."
      : weeks && !perWeek ? "To set a number of weeks, also add workouts a week or training days." : "";
    if (f.msg) return;
    const old = list.find(p => p.id === f.id), shared = { name, perWeek, weeks, days: f.days };
    let p;
    if (old) p = { ...(JSON.stringify(old.items) === JSON.stringify(f.items) ? old : withNewItems(old, [...f.items], S.log, allSessions().map(t => t.id))), ...shared };
    else p = { id: newId(), items: [...f.items], startedAt: 0, from: 0, before: 0, skips: [], created: Date.now(), ...shared };
    const follow = !old && !activeProgramme();
    if (follow) p = restarted(p);
    if (!await saveProgrammes(old ? list.map(x => x.id === p.id ? p : x) : [...list, p], follow ? p.id : active)) return;
    UI.prog = blankProgramme(); UI.making = "workout"; UI.tab = follow || p.id === active ? 0 : 1; UI.notice = follow ? `You are now following ${name}.` : `${name} saved.`; top();
  },
  cancelProgramme: () => { if (UI.prog.id) { UI.tab = 1; UI.making = "workout"; } UI.prog = blankProgramme(); top(); },
  useReadyMade: async b => {
    const was = activeProgramme()?.name, p = await addReadyMade(b.k); if (!p) return;
    UI.page = ""; UI.tab = 0; UI.notice = nowFollowing(p.name, was); top();
  },
  programmeFollow: async b => {
    // Following one again carries on from where it was.
    const was = activeProgramme()?.name;
    const list = S.programmes.list.map(p => p.id === b.k && !p.startedAt ? restarted(p) : p);
    if (await saveProgrammes(list, b.k)) { UI.page = ""; UI.tab = 0; UI.notice = nowFollowing(activeProgramme().name, was); top(); }
  },
  programmeStop: async () => { const name = activeProgramme()?.name; if (await saveProgrammes(S.programmes.list, null)) UI.notice = `${name} is paused. Carry on with it whenever you like.`; },
  programmeAgain: b => saveProgrammes(S.programmes.list.map(p => p.id === b.k ? restarted(p) : p), b.k),
  programmeRestart: async b => { if (confirmed("programmeRestart" + b.k) && await actions.programmeAgain(b)) { UI.prog = blankProgramme(); UI.making = "workout"; UI.tab = 0; top(); } },
  deleteProgramme: async b => { if (confirmed("deleteProgramme" + b.k) && await saveProgrammes(S.programmes.list.filter(p => p.id !== b.k), S.programmes.active === b.k ? null : S.programmes.active)) { UI.prog = blankProgramme(); UI.making = "workout"; UI.tab = 1; UI.notice = "Programme deleted."; top(); } },
  skipNext: () => {
    if (!confirmed("skipNext")) return;
    const p = activeProgramme(), sessionId = programmeProgress(p).next;
    return saveProgrammes(S.programmes.list.map(x => x.id === p.id ? { ...x, skips: [...x.skips, { at: Date.now(), sessionId }] } : x), p.id);
  },
  undoSkip: () => { const p = activeProgramme(), s = programmeProgress(p).lastSkip; return saveProgrammes(S.programmes.list.map(x => x.id === p.id ? { ...x, skips: x.skips.filter(y => y.at !== s.at) } : x), p.id); },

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
      if (s.d) { const rest = restAfter(w, e, s); if (rest) { w.timer = { end: Date.now() + rest * 1000, left: 0, total: rest }; lastSecond = -1; } }
      if (w.ex.every(x => x.sets.every(q => q.d))) w.timer = noTimer();
    }
    keep();
  },
  addSet: b => { const e = current().ex[b.k]; e.sets.push(...setsFor(e, e.sets.at(-1).no + 1)); keep(); },
  removeSet: b => { const e = current().ex[b.k], no = e.sets.at(-1).no; removeLast(e.sets, no, "removeSet" + b.k, () => { e.sets = e.sets.filter(s => s.no !== no); }); },
  addRound: () => { const w = current(); w.rounds++; w.ex.forEach(e => e.sets.push(...setsFor(e, w.rounds))); keep(); },
  removeRound: () => { const w = current(), no = w.rounds; removeLast(w.ex.flatMap(e => e.sets), no, "removeRound", () => { w.ex.forEach(e => { e.sets = e.sets.filter(s => s.no !== no); }); w.rounds--; }); },
  pauseWorkout: () => { const w = S.active; if (w.pausedAt) { w.pausedFor += Date.now() - w.pausedAt; w.pausedAt = 0; resumeTimer(w.timer); } else { w.pausedAt = Date.now(); pauseTimer(w.timer); } keep(); },
  timerPause: () => { const t = S.active.timer; if (t.left) resumeTimer(t); else pauseTimer(t); keep(); },
  timerMore: () => { const t = S.active.timer; if (t.left) t.left += 30; else t.end = Math.max(t.end, Date.now()) + 30000; t.total = t.left || Math.max(t.total, (t.end - Date.now()) / 1000); keep(); },
  timerStop: () => { S.active.timer = noTimer(); keep(); },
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
  clearFilters: () => { UI.filters = []; UI.kit = []; },
  kitFilter: b => {
    if (UI.kit.includes(b.k)) UI.kit = UI.kit.filter(id => id !== b.k);
    else UI.kit = b.k === "none" ? ["none"] : [...UI.kit.filter(id => id !== "none"), b.k]; // "no equipment" stands alone
  },
  canDo: () => { UI.canDo = !UI.canDo; },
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
  exNeeds: b => { const f = UI.exForm; f.needs = f.needs.includes(b.k) ? f.needs.filter(c => c !== b.k) : [...f.needs, b.k]; },
  exSide: () => { UI.exForm.side = !UI.exForm.side; },
  removePicture: b => { UI.exForm.imgs.splice(b.k, 1); },
  cancelExercise: () => { UI.exForm = null; },
  saveExercise: async () => {
    const f = UI.exForm, name = f.name.trim(), url = f.url.trim(), old = library()[f.id];
    if (!name) { f.msg = "Add a name."; return; }
    if (Object.values(library()).some(x => x.id !== f.id && x.name.toLowerCase() === name.toLowerCase())) { f.msg = "An exercise with that name already exists."; return; }
    if (url && !/^https?:\/\/\S+$/.test(url)) { f.msg = "The link needs to start with https://"; return; }
    const target = f.target.trim() ? tidyTarget(f.target) : "tc".includes(f.type) ? "30" : "10";
    if (!target) { f.msg = "The target needs to be a number or a range, such as 8-12."; return; }
    const count = "wc".includes(f.type) ? f.count : 1, shared = { id: f.id, count, target, needs: f.needs, cats: f.cats, url };
    const x = f.own ? { ...shared, custom: true, name, type: f.type === "c" ? "t" : f.type, ...(f.type === "c" ? { load: true } : {}), side: f.side, ...(f.how.trim() ? { how: f.how.trim() } : {}), ...(old?.tip ? { tip: old.tip } : {}), ...(old?.from ? { from: old.from } : {}) } : shared;
    if (!await commit([{ store: "exercises", put: x }, { store: "images", put: { id: f.id, imgs: f.imgs } }])) return;
    S.exercises[f.id] = x; UI.images[f.id] = f.imgs; UI.exForm = null;
    if (f.isNew && UI.tab === 3 && !S.active) UI.form.ex.push({ id: f.id, target: "" });
  },
  deleteExercise: async b => {
    if (S.active?.ex.some(e => e.id === b.k)) { UI.exForm.msg = "Finish the workout you are in first."; return; }
    const only = S.templates.find(t => t.ex.length && t.ex.every(x => x.id === b.k));
    if (only) { UI.exForm.msg = `It is the only exercise in ${only.name}. Change that workout first.`; return; }
    if (!confirmed("deleteExercise" + b.k)) return;
    const changed = S.templates.filter(t => t.ex.some(x => x.id === b.k)).map(t => ({ ...t, ex: t.ex.filter(x => x.id !== b.k) }));
    if (!await commit([{ store: "exercises", del: b.k }, { store: "images", del: b.k }, ...changed.map(put => ({ store: "templates", put }))])) return;
    delete S.exercises[b.k]; delete UI.images[b.k]; S.templates = S.templates.map(t => changed.find(c => c.id === t.id) ?? t);
    UI.form.ex = UI.form.ex.filter(x => x.id !== b.k); UI.exForm = null; UI.notice = "Exercise deleted. Its history is kept."; top();
  },

  // Equipment
  own: b => { const h = { ...S.equipment.have }; if (b.k in h) delete h[b.k]; else h[b.k] = ""; S.equipment.have = h; saveEquipment(); },
  equipmentOn: () => { S.equipment.on = !S.equipment.on; saveEquipment(); },
  addKit: () => {
    const name = UI.newKit.trim(); if (!name) return;
    const q = allEquipment().find(x => x.name.toLowerCase() === name.toLowerCase()) ?? { id: newId(), name };
    if (!allEquipment().includes(q)) S.equipment.custom = [...S.equipment.custom, q];
    S.equipment.have = { ...S.equipment.have, [q.id]: S.equipment.have[q.id] ?? "" }; UI.newKit = ""; saveEquipment();
  },
  deleteKit: b => { if (!confirmed("deleteKit" + b.k)) return; S.equipment.custom = S.equipment.custom.filter(x => x.id !== b.k); const h = { ...S.equipment.have }; delete h[b.k]; S.equipment.have = h; saveEquipment(); },

  // Creating workouts
  formMode: b => { UI.form.mode = b.k; },
  formExercise: b => { const l = UI.form.ex, q = l.findIndex(x => x.id === b.k); if (q >= 0) l.splice(q, 1); else l.push({ id: b.k, target: "" }); },
  move: b => { const l = UI.form.ex, i = +b.i; l.splice(i + +b.k, 0, l.splice(i, 1)[0]); },
  clearForm: () => { if (UI.form.id) UI.tab = 1; UI.form = blankForm(); top(); },
  saveSession: async () => {
    const f = UI.form, name = f.name.trim(), n = k => /^\d+$/.test(String(f[k]).trim()) ? +f[k] : NaN, c = f.mode === "circuit";
    const secs = v => v >= 0 && v <= 3600;
    f.msg = !name ? "Add a name." : allSessions().some(t => t.id !== f.id && t.name.toLowerCase() === name.toLowerCase()) ? "You already have a workout with that name."
      : !(n("count") >= 1 && n("count") <= 20) ? `${c ? "Rounds" : "Sets"} must be a whole number from 1 to 20.` : !secs(n("rest")) || (c && !secs(n("roundRest"))) ? "Rest must be a whole number of seconds, from 0 to 3600."
      : !f.ex.length ? "Choose at least one exercise." : f.ex.some(x => x.target.trim() && !tidyTarget(x.target)) ? "Targets need to be a number or a range, such as 8-12." : "";
    if (f.msg) return;
    const before = S.templates.find(t => t.id === f.id);
    const t = { id: f.id ?? newId(), ...(f.builtIn ? { builtIn: true } : {}), name, mode: f.mode, count: n("count"), rest: n("rest"), roundRest: c ? n("roundRest") : 0, ex: f.ex.map(x => ({ id: x.id, target: x.target.trim() ? tidyTarget(x.target) : "" })), created: before?.created ?? Date.now(), ...(before?.from ? { from: before.from } : {}) };
    if (!await commit([{ store: "templates", put: t }])) return;
    if (before) S.templates[S.templates.indexOf(before)] = t; else S.templates.push(t);
    UI.form = blankForm(); UI.tab = 1; UI.workoutFilter = "all"; UI.filters = []; UI.kit = []; UI.notice = `${name} saved.`; top();
  },

  // Sharing. The file is remade after each change, so sending it takes one tap.
  shareSide: b => { UI.share = blankShare(b.k); },
  sharePick: b => { flip(UI.share.pick[b.j], b.k); return prepareShare(); },
  shareAll: b => { const p = UI.share.pick, ids = shareable()[b.k].map(x => x.id); p[b.k] = new Set(p[b.k].size === ids.length ? [] : ids); return prepareShare(); },
  sharePictures: () => { UI.share.pictures = !UI.share.pictures; return prepareShare(); },
  shareOne: b => { UI.from = ""; UI.page = "share"; UI.share = blankShare(); UI.share.pick[b.j].add(b.k); top(); return prepareShare(); },
  shareSend: () => { if (UI.share.file) return giveFile(UI.share.file, () => { UI.notice = "Shared. They can add it under Settings, then Share and import."; }, text => { UI.share.msg = text; }); },
  takeKind: b => { const h = UI.share, ids = h.inFile[b.k].filter(x => x.picked).map(x => x.id); h.take[b.k] = new Set(h.take[b.k].size ? [] : ids); },
  takePick: b => flip(UI.share.take[b.j], b.k),
  takeCancel: () => { UI.share = blankShare("take"); },
  takeAdd: async () => {
    const h = UI.share, added = await addShare(h.inFile, h.take);
    if (!added) { h.msg = "That didn’t work. Nothing was added."; return; }
    UI.share = blankShare("take"); UI.page = ""; UI.tab = added.programmes.length || added.templates.length ? 1 : 2; UI.workoutFilter = "all"; UI.notice = summary(added); top();
  },

  // Backup and restore
  quickBackup: () => { if (UI.quick) saveFile(UI.quick.file); },
  makeBackup: async () => {
    const b = UI.backup;
    if (!b.pass) { b.msg = "Type a password first."; return; }
    if (b.pass.length < 8) { b.msg = "Use at least 8 characters. A few random words work well."; return; }
    if (b.pass !== b.pass2) { b.msg = "The two passwords don’t match."; return; }
    try { b.file = await makeBackup(b); b.msg = ""; b.pass = b.pass2 = ""; } catch (err) { console.error(err); b.msg = "The backup couldn’t be made. Try again without pictures."; }
  },
  cancelBackup: () => { UI.backup.file = null; },
  saveBackup: () => saveFile(UI.backup.file),
  cloudConnect: () => cloudJob(async () => { await cloud.connect(UI.code); UI.code = ""; UI.signIn = null; }, "That code didn’t work. Tap Open Dropbox to get a new one."),
  cloudUse: b => { if (b.k === "merge" || confirmed("cloudUsereplace")) return cloudJob(() => cloud.useFound(b.k)); },
  cloudForget: () => { UI.cloudFound = null; return getSignInReady(true); },
  cloudResolve: () => cloudJob(cloud.resolveClash),
  cloudNow: () => { cloud.sync(); },
  cloudOff: async b => { if (b.k === "again" || confirmed("cloudOff")) { await cloud.disconnect(); await getSignInReady(true); } },
  unlock: async () => { const r = UI.restore; try { r.found = check(await unlock(r.locked, r.pass)); r.locked = null; r.msg = ""; } catch (err) { r.msg = err.message; } r.pass = ""; },
  cancelRestore: () => { UI.restore = { found: null, locked: null, pass: "", msg: "" }; },
  merge: () => finishRestore(false),
  replace: () => { if (confirmed("replace")) return finishRestore(true); },
};
/** Share sheet on iPhone, an ordinary download elsewhere. */
function giveFile(f, done, say) {
  if (isApple && navigator.canShare?.({ files: [f] })) {
    // Not awaited, so a share sheet that never reports back can't lock the app.
    navigator.share({ files: [f] }).then(done, err => say(err.name === "AbortError" ? "Not sent. Tap again to try once more." : "The file couldn’t be shared. Try again.")).then(draw);
    return;
  }
  const a = document.createElement("a"), url = URL.createObjectURL(f);
  a.href = url; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return done();
}
function saveFile(f) {
  const say = text => { UI.backup.msg = UI.page === "backup" ? text : ""; if (UI.page !== "backup") UI.notice = text; };
  return giveFile(f, async () => { UI.backup.file = null; await saveBackupTime(); say("Saved. Check the file is where you put it."); }, say);
}
const flip = (set, id) => { if (set.has(id)) set.delete(id); else set.add(id); };
async function prepareShare() {
  const h = UI.share; h.file = null; h.msg = "";
  if (KINDS_SHARED.some(([k]) => h.pick[k].size)) h.file = await makeShare(h.pick, h.pictures);
}
async function openShare(file) {
  const h = UI.share = blankShare("take"); if (!file) return;
  try {
    if (file.size > 6e7) throw new Error("That file is too big.");
    h.inFile = readShare(await file.text());
    for (const [k] of KINDS_SHARED) h.take[k] = new Set(h.inFile[k].filter(x => x.picked).map(x => x.id));
    if (!KINDS_SHARED.some(([k]) => h.take[k].size)) { h.inFile = null; h.msg = "There is nothing to add in that file."; }
  } catch (err) { h.inFile = null; h.msg = err.message; }
}

/* ---------- automatic backup ---------- */
async function getSignInReady(fresh) {
  if (!cloud.available() || S.cloud) return;
  UI.signIn = (!fresh && await cloud.signIn()) || await cloud.prepareSignIn();
}
async function cloudJob(work, wrongCode = "Dropbox needs you to sign in again.") {
  UI.cloudMsg = "Working…"; UI.cloudBusy = true; draw();
  try { UI.cloudMsg = await work() ?? ""; }
  catch (err) {
    console.warn(err); UI.cloudMsg = { offline: "There is no internet connection. Try again when there is.", signin: wrongCode, busy: "Dropbox is busy. Try again in a minute." }[err.kind] ?? (err.kind ? "That didn’t work. Try again." : err.message);
    if (err.kind === "signin" && !S.cloud) await getSignInReady(true);
  }
  UI.cloudBusy = false;
}
cloud.onStatus(drawSoon);
onChange(() => cloud.schedule());
addEventListener("online", () => cloud.schedule(500));

/** A session as the Create form shows it. */
const fromSession = c => ({ ...blankForm(), mode: c.mode, count: String(c.count), rest: String(c.rest), roundRest: String(c.roundRest || 90), ex: c.ex.filter(x => library()[x.id]).map(x => ({ ...x })) });

async function finishRestore(replace) {
  const done = await restore(UI.restore.found, replace);
  UI.restore = { found: done ? null : UI.restore.found, locked: null, pass: "", msg: done ?? "The restore failed. Nothing was changed." };
}

/* ---------- events ---------- */
let busy = false;
document.addEventListener("click", async ev => {
  unlockSound();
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

// Tap or slide along a line chart to read it. Scrolling the page still works.
for (const type of ["pointerdown", "pointermove"]) document.addEventListener(type, ev => {
  const svg = ev.target.closest?.("svg[data-trend]");
  if (svg && (type === "pointerdown" || ev.buttons || ev.pointerType === "mouse")) readChart(svg, ev.clientX);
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
  else if ("newKit" in d) UI.newKit = t.value;
  else if ("code" in d) UI.code = t.value;
  else if ("search" in d) { UI.search = t.value; document.getElementById("results").innerHTML = exerciseList(); }
  else if (d.target) UI.form.ex[d.target].target = t.value;
  else if (d.form) UI.form[d.form] = t.value;
  else if (d.prog) UI.prog[d.prog] = t.value;
  else if (d.weigh) UI.weigh[d.weigh] = d.weigh === "kg" ? (t.value = tidyNumber(t.value, true)) : t.value;
  else if (d.ex && d.ex !== "type") UI.exForm[d.ex] = t.value;
  else if (d.backup) UI.backup[d.backup] = t.value;
  else if (d.restore) UI.restore[d.restore] = t.value;
});

document.addEventListener("change", async ev => {
  const t = ev.target, d = t.dataset;
  if (d.pick) UI[d.pick] = t.value;
  else if ("goal" in d) { S.prefs.goal = +t.value; savePrefs(); }
  else if (d.kit) { S.equipment.have = { ...S.equipment.have, [d.kit]: t.value.trim() }; saveEquipment(); return; }
  else if (d.ex === "type") UI.exForm.type = t.value;
  else if ("copy" in d) {
    const c = allSessions().find(x => x.id === t.value);
    UI.form = c ? { ...fromSession(c), name: `${c.name} copy` } : blankForm();
  }
  else if ("pictures" in d) await addPictures(UI.exForm, [...t.files]);
  else if ("backupFile" in d) await openBackup(t.files[0]);
  else if ("shareFile" in d) await openShare(t.files[0]);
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
    if (UI.page === "settings") drawSoon();
  } catch { /* older browsers can't say */ }
}

/* ---------- starting up and staying in step ---------- */
async function start() {
  if (document.documentElement.dataset.preview) memory.only = true;
  // Refuse to run inside someone else's page, where taps could be hijacked.
  else if (self !== top_) { app.innerHTML = "<h1>Spotter</h1><p>Open Spotter at its own address to use it.</p>"; return; }
  try { await load(); loadError = null; ready = true; applyTheme(); cloud.schedule(1500); } catch (err) { console.error(err); loadError = err; }
}
/** Pick up anything saved in another tab. Redraws only if something changed, so an open file picker isn't disturbed. */
async function refresh() {
  if (!ready || memory.only) return;
  const before = JSON.stringify(S);
  try { await load(); if (JSON.stringify(S) !== before) { applyTheme(); draw(); } } catch (err) { console.error(err); }
}
onSaved(draw);
onOtherTab(refresh);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); keepAwake(); cloud.schedule(1000); } });

let waiting = null, updating = false;
async function offline() {
  if (!("serviceWorker" in navigator) || !isSecureContext || document.documentElement.dataset.preview) return;
  const found = worker => { waiting = worker; UI.updateReady = true; if (!S.active) drawSoon(); };
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating) location.reload(); });
  const reg = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
  if (reg.waiting) found(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) found(w); });
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
}
start().then(() => { if (!ready && !loadError) return; draw(); setInterval(tick, 200); });
offline().catch(err => console.warn("Offline use is not available:", err));
