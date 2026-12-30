// Backup files: make, lock with a password, read back, check, and restore.
import { S, commit, meta, load, UI } from "./state.js";
import { readAll } from "./store.js";
import { isoDate } from "./util.js";
import { settle } from "./programme.js";

const APP = "workout-log", FORMAT = 2, ROUNDS = 600000;

/* ---------- password protection: PBKDF2-SHA-256 key, AES-256-GCM ---------- */
const toB64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const fromB64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
async function key(pass, salt, iterations) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

/** Everything worth keeping. Settings for this device and the Dropbox sign-in are left out. */
export const recordsBody = () => ({
  app: APP, format: FORMAT, created: new Date().toISOString(), pictures: false,
  data: { workouts: S.log, templates: S.templates, exercises: Object.values(S.exercises), images: [], cats: S.cats, fav: S.fav, equipment: S.equipment, hidden: S.hidden, programmes: S.programmes, weights: S.weights },
});
export async function makeBackup({ pictures = true, pass = "" } = {}) {
  const body = recordsBody(), { created } = body;
  if (pictures) { body.pictures = true; body.data.images = (await readAll(["images"])).images.filter(i => i.imgs.length); }
  let text = JSON.stringify(body);
  if (pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const locked = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(pass, salt, ROUNDS), new TextEncoder().encode(text));
    text = JSON.stringify({ app: APP, format: FORMAT, created, locked: true, iterations: ROUNDS, salt: toB64(salt), iv: toB64(iv), payload: toB64(new Uint8Array(locked)) });
  }
  return new File([text], `spotter-${isoDate()}${pass ? "-locked" : ""}.json`, { type: "application/json" });
}

/* ---------- reading a file. Nothing in it is trusted until it has been checked ---------- */
export class BackupError extends Error {}
export function readFile(text) {
  if (text.length > MAX_FILE) throw new BackupError("That file is too big to be a Spotter backup.");
  let f;
  try { f = JSON.parse(text); } catch { throw new BackupError("That file isn’t a Spotter backup, or it is damaged."); }
  if (f?.app === "spotter-share") throw new BackupError("That is a shared file, not a backup. To add it, go to Settings, then Share and import.");
  if (f?.app !== APP) throw new BackupError("That file isn’t a Spotter backup.");
  if (!(f.format <= FORMAT)) throw new BackupError("That backup was made by a newer version. Update the app, then try again.");
  return f;
}
export async function unlock(f, pass) {
  let text;
  try {
    const iterations = Math.min(Math.max(+f.iterations, 1), 5e6);
    text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(f.iv) }, await key(pass, fromB64(f.salt), iterations), fromB64(f.payload)));
  } catch { throw new BackupError("That password didn’t open the file."); }
  return readFile(text);
}

// Drops hidden characters: control codes, and the ones that can make text read backwards to disguise it.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
export const str = (v, max = 200) => typeof v === "string" ? v.replace(HIDDEN, "").slice(0, max) : "";
/** A real date between 2000 and 2100. */
const isDate = v => /^20\d{2}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const MAX_FILE = 1e8;
const num = v => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
export const whole = (v, lo, hi, or) => Number.isInteger(v) && v >= lo && v <= hi ? v : or;
export const arr = v => Array.isArray(v) ? v : [];
const need = (ok, what) => { if (!ok) throw new BackupError(`The backup is damaged (${what}). Nothing was changed.`); };
export const oneOf = (v, list) => list.includes(v) ? v : list[0];
export const link = v => /^https?:\/\//.test(str(v, 2000)) ? str(v, 2000) : "";

const extra = (k, v) => v ? { [k]: v } : {};
export const cleanExercise = e => ({ id: str(e.id), name: str(e.name), type: oneOf(e.type, ["w", "b", "a", "t"]), target: str(e.target, 20) || "10", count: whole(e.count, 1, 2, 1), side: !!e.side, ...(e.load === true && e.type === "t" ? { load: true } : {}), ...extra("how", str(e.how, 1000)), ...extra("tip", str(e.tip, 300)), ...extra("from", str(e.from)) });
const ids = v => arr(v).map(x => str(x)).filter(Boolean);
const target = v => /^\d{1,3}(–\d{1,3})?$/.test(v) ? v : "";
const cleanEquipment = q => ({ on: q?.on !== false, have: Object.fromEntries(Object.entries(q?.have ?? {}).map(([k, v]) => [str(k), str(v)])), custom: arr(q?.custom).map(x => ({ id: str(x?.id), name: str(x?.name, 40) })).filter(x => x.id && x.name) });
function cleanWorkout(w) {
  need(str(w?.id) && isDate(w.date) && Array.isArray(w.ex), "a workout");
  return {
    id: str(w.id), sessionId: str(w.sessionId), name: str(w.name) || "Workout", mode: oneOf(w.mode, ["standard", "circuit"]), rounds: whole(w.rounds, 1, 99, 1),
    startedAt: num(w.startedAt) ?? 0, date: w.date, mins: num(w.mins) ?? 0, savedAt: num(w.savedAt) ?? 0,
    ex: w.ex.slice(0, 100).map(e => ({ ...cleanExercise(e), assist: !!e.assist, sets: arr(e.sets).slice(0, 200).map(s => ({ no: whole(s.no, 1, 99, 1), side: ["L", "R"].includes(s.side) ? s.side : "", kg: num(s.kg), r: num(s.r), sec: num(s.sec), d: !!s.d })) })),
  };
}
/** Version 1.0 kept only ids; later versions keep a target for each exercise. */
export const cleanList = v => arr(v).map(x => typeof x === "string" ? { id: str(x), target: "" } : { id: str(x?.id), target: target(x?.target) }).filter(x => x.id);

const cleanProgramme = p => ({
  id: str(p?.id), name: str(p?.name, 60) || "Programme", items: ids(p?.items), perWeek: whole(p?.perWeek, 0, 7, 0), weeks: whole(p?.weeks, 0, 104, 0),
  days: [...new Set(arr(p?.days).filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort(), startedAt: num(p?.startedAt) ?? 0, from: num(p?.from) ?? 0, before: whole(p?.before, 0, 1e5, 0),
  skips: arr(p?.skips).map(s => ({ at: num(s?.at) ?? 0, sessionId: str(s?.sessionId) })), created: num(p?.created) ?? 0, ...extra("origin", str(p?.origin)), ...extra("made", str(p?.made)), ...extra("pausedAt", num(p?.pausedAt)),
  ...(arr(p?.gaps).length ? { gaps: arr(p.gaps).slice(0, 1000).map(g => ({ from: num(g?.from) ?? 0, to: num(g?.to) ?? 0 })) } : {}),
});

export const cleanImages = v => arr(v).map(i => ({ id: str(i?.id), imgs: arr(i?.imgs).filter(x => typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)) })).filter(i => i.id);

export function check(f) {
  const d = f.data;
  need(d && Array.isArray(d.workouts), "no records found");
  return {
    created: str(f.created), pictures: !!f.pictures,
    workouts: d.workouts.map(cleanWorkout),
    templates: arr(d.templates).map(t => {
      need(str(t?.id), "a saved workout");
      return { id: str(t.id), name: str(t.name) || "Workout", mode: oneOf(t.mode, ["standard", "circuit"]), count: whole(t.count, 1, 20, 3), rest: whole(t.rest, 0, 3600, 60), roundRest: whole(t.roundRest, 0, 3600, 90), created: num(t.created) ?? 0, ...(t.builtIn ? { builtIn: true } : {}), ...extra("from", str(t.from)), ex: cleanList(t.ex) };
    }),
    exercises: arr(d.exercises).map(e => {
      need(str(e?.id), "an exercise");
      const cats = arr(e.cats).map(c => str(c, 30)).filter(Boolean);
      const more = { cats, url: link(e.url), ...(Array.isArray(e.needs) ? { needs: ids(e.needs) } : {}) };
      return e.custom ? { ...cleanExercise(e), custom: true, ...more } : { id: str(e.id), count: whole(e.count, 1, 2, 1), ...(target(e.target) ? { target: e.target } : {}), ...more };
    }),
    images: cleanImages(d.images),
    cats: arr(d.cats).map(c => str(c, 30)).filter(Boolean),
    fav: Object.fromEntries(Object.entries(d.fav ?? {}).filter(([, v]) => v === true)),
    hidden: ids(d.hidden),
    weights: arr(d.weights).filter(w => isDate(w?.date) && w.kg >= 20 && w.kg <= 400).map(w => ({ date: w.date, kg: w.kg })).sort((x, y) => x.date.localeCompare(y.date)),
    programmes: { list: arr(d.programmes?.list).map(cleanProgramme).filter(p => p.id), active: str(d.programmes?.active) || null },
    equipment: d.equipment ? cleanEquipment(d.equipment) : null, // older backups have none
  };
}

/** Put a checked backup on the device in one all-or-nothing step. Returns a sentence, or null if it failed. */
export async function restore(b, replace) {
  const have = { workouts: new Set(S.log.map(w => w.id)), templates: new Set(S.templates.map(t => t.id)), exercises: new Set(Object.keys(S.exercises)), images: new Set((await readAll(["images"])).images.filter(i => i.imgs.length).map(i => i.id)) };
  const ops = [], added = {};
  for (const store of ["workouts", "templates", "exercises", "images"]) {
    // A backup made without pictures leaves the pictures on this device alone.
    if (replace && (store !== "images" || b.pictures)) ops.push({ store, clear: true });
    const items = replace ? b[store] : b[store].filter(x => !have[store].has(x.id));
    items.forEach(put => ops.push({ store, put }));
    added[store] = items.length;
  }
  ops.push(meta("cats", replace ? b.cats : [...new Set([...S.cats, ...b.cats])]), meta("fav", replace ? b.fav : { ...b.fav, ...S.fav }));
  ops.push(meta("hidden", replace ? b.hidden : [...new Set([...S.hidden, ...b.hidden])]));
  const days = new Set(S.weights.map(w => w.date));
  ops.push(meta("weights", replace ? b.weights : [...S.weights, ...b.weights.filter(w => !days.has(w.date))].sort((x, y) => x.date.localeCompare(y.date))));
  const mineP = S.programmes, theirs = b.programmes;
  const active = replace ? theirs.active : mineP.active ?? theirs.active;
  ops.push(meta("programmes", { list: settle(replace ? theirs.list : [...mineP.list, ...theirs.list.filter(x => !mineP.list.some(y => y.id === x.id))], active), active }));
  const q = b.equipment, mine = S.equipment;
  if (q) ops.push(meta("equipment", replace ? q : { on: mine.on, have: { ...q.have, ...mine.have }, custom: [...mine.custom, ...q.custom.filter(x => !mine.custom.some(y => y.id === x.id))] }));
  if (!await commit(ops)) return null;
  UI.images = {};
  await load();
  return replace
    ? `Restored. This device now has ${added.workouts} recorded workouts.`
    : `Added ${added.workouts} recorded workouts. ${b.workouts.length - added.workouts} were already here.`;
}
