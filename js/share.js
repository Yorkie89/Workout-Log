/*
  Sharing exercises, workouts and programmes with other people. Not a backup: a shared file never holds
  recorded workouts, body weight or settings, and adding one only ever adds.

  Everything added gets a new id, so it can't touch existing records or progress. If a name is taken, a number
  goes on the end. "from" remembers the original id, so a second file that needs the same exercise uses the
  one already here instead of adding it again.

  File: { app, format, created, exercises, templates, programmes, equipment, images }
  Each item has picked: true if the sender chose it, or false if it only came along because something needs it.
*/
import { EXERCISES, SESSIONS } from "./data.js";
import { S, UI, allCats, allEquipment, allSessions, commit, everySession, library, load, meta } from "./state.js";
import { readAll } from "./store.js";
import { BackupError, arr, cleanExercise, cleanImages, cleanList, link, oneOf, str, whole } from "./backup.js";
import { isoDate, newId } from "./util.js";

const APP = "spotter-share", FORMAT = 1;
export const KINDS_SHARED = [["exercises", "Exercises"], ["templates", "Workouts"], ["programmes", "Programmes"]];
const builtInExercise = new Set(EXERCISES.map(e => e.id)), builtInSession = new Set(SESSIONS.map(t => t.id));
const changedSession = id => S.templates.some(t => t.id === id);

/* ---------- sending ---------- */
/** What can be shared: things the user made or changed. Everyone already has the rest. */
export function shareable() {
  const lib = library(), byName = (a, b) => a.name.localeCompare(b.name);
  return {
    exercises: Object.keys(S.exercises).map(id => lib[id]).filter(Boolean).sort(byName),
    templates: allSessions().filter(t => !builtInSession.has(t.id) || changedSession(t.id)),
    programmes: S.programmes.list,
  };
}
/** Follow what the chosen items need, so nothing arrives with parts missing. */
export function needed(pick) {
  const sessions = allSessions(), programmes = S.programmes.list.filter(p => pick.programmes.has(p.id));
  const templates = new Set([...pick.templates, ...programmes.flatMap(p => p.items)].filter(id => sessions.some(t => t.id === id)));
  const exercises = new Set([...pick.exercises, ...sessions.filter(t => templates.has(t.id)).flatMap(t => t.ex.map(x => x.id))].filter(id => library()[id]));
  return { exercises, templates, programmes: new Set(pick.programmes) };
}
export async function makeShare(pick, pictures) {
  const all = needed(pick), lib = library();
  const exercises = [...all.exercises].map(id => { const { custom, from, ...e } = lib[id]; return { ...e, builtIn: builtInExercise.has(id), picked: pick.exercises.has(id) }; });
  const templates = allSessions().filter(t => all.templates.has(t.id)).map(({ id, name, mode, count, rest, roundRest, ex }) =>
    ({ id, name, mode, count, rest, roundRest, ex, builtIn: builtInSession.has(id) && !changedSession(id), picked: pick.templates.has(id) }));
  // Where someone has got to in a programme is progress, so it stays behind.
  const programmes = S.programmes.list.filter(p => all.programmes.has(p.id)).map(({ id, name, items, perWeek, days, weeks }) => ({ id, name, items, perWeek, days, weeks, picked: true }));
  const kit = new Set(exercises.flatMap(e => e.needs ?? [])), mine = new Set(exercises.filter(e => !e.builtIn || e.picked).map(e => e.id));
  const body = {
    app: APP, format: FORMAT, created: new Date().toISOString(), exercises, templates, programmes, equipment: S.equipment.custom.filter(q => kit.has(q.id)),
    images: pictures ? (await readAll(["images"])).images.filter(i => i.imgs.length && mine.has(i.id)) : [],
  };
  const n = exercises.filter(e => e.picked).length + templates.filter(t => t.picked).length + programmes.length, only = [...programmes, ...templates, ...exercises].find(x => x.picked);
  const label = n === 1 ? only.name.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) : isoDate();
  return new File([JSON.stringify(body)], `spotter-share-${label || isoDate()}.json`, { type: "application/json" });
}

/* ---------- reading a file. Nothing in it is trusted until it has been checked ---------- */
export function readShare(text) {
  let f; try { f = JSON.parse(text); } catch { throw new BackupError("That file isn’t a Spotter shared file, or it is damaged."); }
  if (f?.app === "workout-log") throw new BackupError("That is a backup, not a shared file. To use it, go to Settings, then Backup, then Restore.");
  if (f?.app !== APP) throw new BackupError("That file isn’t a Spotter shared file.");
  if (!(f.format <= FORMAT)) throw new BackupError("That file was made by a newer version. Update the app, then try again.");
  const named = list => arr(list).slice(0, 1000).filter(x => str(x?.id) && str(x?.name).trim()), once = list => [...new Map(list.map(x => [x.id, x])).values()], tick = x => x.picked === true;
  return {
    created: str(f.created),
    exercises: once(named(f.exercises).map(e => ({ ...cleanExercise(e), cats: arr(e.cats).map(c => str(c, 30).trim()).filter(Boolean), needs: arr(e.needs).map(x => str(x)).filter(Boolean), url: link(e.url), builtIn: !!e.builtIn, picked: tick(e) }))),
    templates: once(named(f.templates).map(t => ({ id: str(t.id), name: str(t.name, 60).trim(), mode: oneOf(t.mode, ["standard", "circuit"]), count: whole(t.count, 1, 20, 3), rest: whole(t.rest, 0, 3600, 60), roundRest: whole(t.roundRest, 0, 3600, 90), ex: cleanList(t.ex), builtIn: !!t.builtIn, picked: tick(t) }))),
    programmes: once(named(f.programmes).map(p => ({ id: str(p.id), name: str(p.name, 60).trim(), items: arr(p.items).map(x => str(x)).filter(Boolean), perWeek: whole(p.perWeek, 1, 7, 4), weeks: whole(p.weeks, 0, 104, 0), days: [...new Set(arr(p.days).filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort(), picked: true }))),
    equipment: arr(f.equipment).map(q => ({ id: str(q?.id), name: str(q?.name, 40).trim() })).filter(q => q.id && q.name),
    images: cleanImages(f.images),
  };
}

/* ---------- working out what adding a file would do ---------- */
/** "Name", or "Name 1", "Name 2" and so on if it is taken. */
function freeName(name, taken, max) {
  let out = name;
  for (let n = 1; taken.has(out.toLowerCase()); n++) out = `${name.slice(0, max - String(n).length - 1).trim()} ${n}`;
  taken.add(out.toLowerCase());
  return out;
}
const mineAlready = (list, id) => list.find(x => x.id === id || x.from === id);

/** take: { exercises, templates, programmes } as Sets of ids from the file. Changes nothing. */
export function plan(f, take) {
  const lib = library(), now = Date.now(), added = { exercises: [], templates: [], programmes: [] }, ids = { exercises: new Map(), templates: new Map() };
  const names = { exercises: new Set(Object.values(lib).map(e => e.name.toLowerCase())), templates: new Set(everySession().map(t => t.name.toLowerCase())), programmes: new Set(S.programmes.list.map(p => p.name.toLowerCase())) };
  const cats = [...S.cats], custom = [...S.equipment.custom], kit = new Map();
  const kitId = id => {
    if (allEquipment().some(q => q.id === id)) return id;
    if (kit.has(id)) return kit.get(id);
    const q = f.equipment.find(x => x.id === id); if (!q) return null;
    let have = [...allEquipment(), ...custom].find(x => x.name.toLowerCase() === q.name.toLowerCase());
    if (!have) { have = { id: newId(), name: q.name }; custom.push(have); }
    kit.set(id, have.id); return have.id;
  };
  const addExercise = (e, chosen) => {
    const id = newId(), { builtIn, picked, ...x } = e;
    for (const c of x.cats) if (![...allCats(), ...cats].some(k => k.toLowerCase() === c.toLowerCase())) cats.push(c);
    const known = [...allCats(), ...cats];
    added.exercises.push({ chosen, was: e.id, item: { ...x, id, custom: true, name: freeName(x.name, names.exercises, 80), cats: [...new Set(x.cats.map(c => known.find(k => k.toLowerCase() === c.toLowerCase())))], needs: x.needs.map(kitId).filter(Boolean), from: e.id } });
    return id;
  };
  const addTemplate = (t, chosen) => {
    const ex = t.ex.map(x => ({ id: exerciseId(x.id), target: x.target })).filter(x => x.id); if (!ex.length) return null;
    const id = newId();
    added.templates.push({ chosen, was: t.id, item: { id, name: freeName(t.name, names.templates, 60), mode: t.mode, count: t.count, rest: t.rest, roundRest: t.roundRest, ex, created: now + added.templates.length, from: t.id } });
    return id;
  };
  // Built-in exercises always point to this person's own, so "last time" and progress carry on as normal.
  const exerciseId = id => {
    if (builtInExercise.has(id)) return id;
    if (!ids.exercises.has(id)) { const e = f.exercises.find(x => x.id === id); ids.exercises.set(id, mineAlready(Object.values(S.exercises), id)?.id ?? (e ? addExercise(e, false) : null)); }
    return ids.exercises.get(id);
  };
  const alike = (x, t) => ["mode", "count", "rest", "roundRest"].every(k => x[k] === t[k]) && x.ex.length === t.ex.length && x.ex.every((e, i) => e.target === t.ex[i].target && (e.id === t.ex[i].id || S.exercises[e.id]?.from === t.ex[i].id));
  const templateId = id => {
    if (!ids.templates.has(id)) {
      const t = f.templates.find(x => x.id === id), same = builtInSession.has(id) && (!t || t.builtIn) && !S.hidden.includes(id) && !changedSession(id);
      // If this person has changed or removed a built-in workout, add the original as its own workout.
      // Several people may each have their own version of a built-in one, so an earlier copy must match exactly.
      const had = builtInSession.has(id) ? t && S.templates.find(x => x.from === id && alike(x, t)) : mineAlready(S.templates, id);
      ids.templates.set(id, same ? id : had?.id ?? (t ? addTemplate(t, false) : null));
    }
    return ids.templates.get(id);
  };
  for (const e of f.exercises) if (take.exercises.has(e.id)) { const id = addExercise(e, true); if (!builtInExercise.has(e.id)) ids.exercises.set(e.id, id); }
  for (const t of f.templates) if (take.templates.has(t.id)) ids.templates.set(t.id, addTemplate(t, true));
  for (const p of f.programmes) if (take.programmes.has(p.id)) {
    const items = p.items.map(templateId).filter(Boolean); if (!items.length) continue;
    added.programmes.push({ chosen: true, was: p.id, item: { id: newId(), name: freeName(p.name, names.programmes, 60), items, perWeek: p.perWeek, days: p.days, weeks: p.weeks, startedAt: 0, from: 0, before: 0, skips: [], created: now, origin: p.id } });
  }
  return { added, cats, custom };
}
/** Already on this device, from this file or one like it. */
export const already = (kind, id) => kind === "programmes" ? S.programmes.list.some(p => p.id === id || p.origin === id)
  : kind === "templates" ? !!mineAlready(S.templates, id) : !!mineAlready(Object.values(S.exercises), id);

/** Add it all in one step, or nothing. Only new records are written; none are changed. */
export async function addShare(f, take) {
  const { added, cats, custom } = plan(f, take), ops = [];
  for (const { item, was } of added.exercises) {
    ops.push({ store: "exercises", put: item });
    const pics = f.images.find(i => i.id === was); if (pics?.imgs.length) ops.push({ store: "images", put: { id: item.id, imgs: pics.imgs } });
  }
  added.templates.forEach(({ item }) => ops.push({ store: "templates", put: item }));
  if (added.programmes.length) ops.push(meta("programmes", { list: [...S.programmes.list, ...added.programmes.map(p => p.item)], active: S.programmes.active }));
  if (cats.length > S.cats.length) ops.push(meta("cats", cats));
  if (custom.length > S.equipment.custom.length) ops.push(meta("equipment", { ...S.equipment, custom }));
  if (!ops.length || !await commit(ops)) return null;
  UI.images = {}; await load();
  return added;
}
