// Ready-made programmes. Nothing here is on someone's list until they tap "Use this programme".
// Then the workouts become their own: free to edit, and never changed by an update.
import { SESSIONS } from "./data.js";
import { S, commit, everySession, library, meta } from "./state.js";
import { restarted, settle } from "./programme.js";
import { freeName, newId } from "./util.js";

const UP = "When every set reaches the top of its range with good form, use the next weight up and start again at the bottom. Finish each set feeling you could do two or three more.";
const NO_KIT = "When every set reaches the top of its range, make it harder: lower yourself more slowly, use a lower surface for push-ups, or add a set. A resistance band is worth having, as there is no pulling exercise here for your back.";
/** "goblet-squat 8–12, plank 20–40" */
const w = (key, name, count, rest, list) => ({ key, name, count, rest, ex: list.split(",").map(x => { const [id, target] = x.trim().split(" "); return { id, target }; }) });

export const READY_MADE = [
  { id: "two-day", name: "Two-day full body", days: "2 days a week", mins: 30, best: "Beginners and busy weeks", tips: ["Do A, then B, with at least a day between them. When two sets feel comfortable, edit the workouts and go up to three.", UP], workouts: [
    w("two-day-a", "Two-day A", 2, 90, "goblet-squat 8–12, db-floor-press 8–12, one-arm-db-row 8–12, db-rdl 8–12, plank 20–40"),
    w("two-day-b", "Two-day B", 2, 90, "reverse-lunges 8–10, db-standing-press 8–12, db-bent-over-row 8–12, db-glute-bridge 12–15, dead-bug 8–10")] },
  { id: "three-day", name: "Three-day full body", days: "3 days a week", mins: 50, best: "Steady progress", tips: ["Leave a day between workouts. The last two exercises are small ones, so you can cut their rest to a minute.", UP], workouts: [
    w("three-day-a", "Three-day A", 3, 90, "db-squat 8–12, flat-db-bench 8–12, one-arm-db-row 8–12, db-rdl 8–12, lateral-raises 12–15, hammer-curls 10–12"),
    w("three-day-b", "Three-day B", 3, 90, "db-bulgarian-split-squat 8–10, db-standing-press 8–12, db-bent-over-row 8–12, db-glute-bridge 12–15, triceps-extensions 10–12, calf-raises 15–20"),
    w("three-day-c", "Three-day C", 3, 90, "db-lunge 8–10, incline-db-press 8–12, chest-supported-row 10–12, db-deadlift 8–12, rear-delt-fly 10–15, biceps-curls 10–12")] },
  { id: "kb-basics", name: "Kettlebell basics", days: "2 or 3 days a week", mins: 25, best: "New to kettlebells", tips: ["Do A, then B, with at least a day between them. After about two weeks, edit the workouts and go up to three sets. There are no swings yet.", UP], workouts: [
    w("kb-basics-a", "Kettlebell basics A", 2, 90, "kb-goblet-squat 8–12, kb-chest-press 8–12, kb-single-arm-row 8–12, plank 20–40"),
    w("kb-basics-b", "Kettlebell basics B", 2, 90, "kb-deadlift 10–15, kb-shoulder-press 6–10, kb-lunge 6–10, dead-bug 8–10")] },
  { id: "kb-next", name: "Kettlebell next step", days: "3 days a week", mins: 40, best: "After Kettlebell basics", tips: ["Do A, then B, with at least a day between them. Keep swings and cleans light until the movement feels natural. If you can, have someone experienced watch your first few.", UP], workouts: [
    w("kb-next-a", "Kettlebell next step A", 3, 90, "kb-swings 8–15, kb-goblet-squat 10–15, kb-shoulder-press 6–10, kb-single-arm-row 10–15, side-plank 20–40"),
    w("kb-next-b", "Kettlebell next step B", 3, 90, "kb-clean 5–8, kb-lunge 8–12, kb-chest-press 8–12, kb-single-leg-deadlift 8–10, kb-russian-twist 10–12")] },
  { id: "no-kit", name: "No equipment", days: "2 or 3 days a week", mins: 20, best: "Starting out or travelling", tips: ["Do A, then B, with at least a day between them.", NO_KIT], workouts: [
    w("no-kit-a", "No equipment A", 2, 60, "bw-squat 10–15, incline-push-up 6–12, glute-bridge 12–15, dead-bug 8–10, plank 20–40"),
    w("no-kit-b", "No equipment B", 2, 60, "bw-reverse-lunge 8–12, push-ups 5–12, bird-dog 8–10, bw-calf-raise 15–20, side-plank 15–30")] },
  { id: "upper-lower", name: "Upper and lower", days: "Up to 4 days a week", mins: 20, best: "People who want more", tips: ["These are the four workouts already in the app, put in order. With two a week, going round once takes two weeks.", UP], sessions: SESSIONS.map(t => t.id) },
];

/** The workouts as this person would see them, including changes they have made. */
export const madeWorkouts = m => m.sessions ? m.sessions.map(id => everySession().find(t => t.id === id)) : m.workouts;
export const madeNeeds = m => { const lib = library(); return [...new Set(madeWorkouts(m).flatMap(t => t.ex.flatMap(x => lib[x.id]?.needs ?? [])))]; };
/** This person's copy, if they have one. */
export const mineOf = id => S.programmes.list.find(p => p.made === id);

/** Add a programme with its workouts and follow it, all in one step. Nothing already here is changed. */
export async function addReadyMade(id) {
  const m = READY_MADE.find(x => x.id === id), names = new Set(everySession().map(t => t.name.toLowerCase())), now = Date.now(), fresh = [];
  const items = m.sessions ?? m.workouts.map(({ key, name, count, rest, ex }, i) => {
    const had = S.templates.find(t => t.from === key); // kept from an earlier time, with its history
    if (had) return had.id;
    const t = { id: newId(), name: freeName(name, names, 60), mode: "standard", count, rest, roundRest: 90, ex, created: now + i, from: key };
    fresh.push(t); return t.id;
  });
  const p = restarted({ id: newId(), name: freeName(m.name, new Set(S.programmes.list.map(x => x.name.toLowerCase())), 60), items, perWeek: 0, days: [], weeks: 0, created: now, made: id });
  const programmes = { list: settle([...S.programmes.list, p], p.id), active: p.id }, hidden = S.hidden.filter(x => !items.includes(x));
  if (!await commit([...fresh.map(put => ({ store: "templates", put })), ...(hidden.length < S.hidden.length ? [meta("hidden", hidden)] : []), meta("programmes", programmes)])) return null;
  S.templates.push(...fresh); S.hidden = hidden; S.programmes = programmes;
  return p;
}
