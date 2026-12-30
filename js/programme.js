/*
  Following a programme: an ordered list of sessions, repeated. No screen code.
  Where you are is worked out from the history each time, never stored. So doing sessions out of order,
  correcting a past workout or deleting one can't put it out of step.

  programme = { id, name, items: [sessionId], perWeek (0 = own pace), days: [0 = Monday … 6], weeks (0 = keeps going),
                startedAt, from, before, skips: [{ at, sessionId }], created,
                pausedAt, gaps: [{ from, to }], made }
  from and before: when the list is edited part-way, earlier full runs through it are banked in "before",
  and only workouts since "from" are matched against the new list.
  pausedAt and gaps: times it wasn't being followed. Workouts done then don't count towards it, so programmes can share workouts.
  made: which ready-made programme it came from, if any.
*/
import { fromIso, isoDate, monday } from "./util.js";
import { inWeek } from "./logic.js";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dayOf = d => (d.getDay() + 6) % 7;

/** sessions: ids that still exist. Removed ones are simply left out. */
export function progress(p, log, sessions) {
  const items = p.items.filter(id => sessions.includes(id));
  const events = [...log.map(w => ({ at: w.startedAt, sessionId: w.sessionId })), ...p.skips.map(s => ({ ...s, skipped: true }))]
    .filter(e => e.at >= p.from && !(p.pausedAt && e.at >= p.pausedAt) && !p.gaps?.some(g => e.at >= g.from && e.at < g.to)).sort((a, b) => a.at - b.at);
  const fresh = () => items.map(sessionId => ({ sessionId, state: "todo" }));
  let run = fresh(), done = 0, runFrom = p.from, runDone = 0, lastSkip = null;
  for (const e of events) {
    const step = run.find(s => s.state === "todo" && s.sessionId === e.sessionId);
    if (!step) continue; // an extra workout: counts for the week, not for the programme
    step.state = e.skipped ? "skipped" : "done"; done++; lastSkip = e.skipped ? e : null;
    if (run.every(s => s.state !== "todo")) { run = fresh(); runFrom = e.at + 1; runDone = done; }
  }
  const total = p.weeks * p.perWeek, all = p.before + done;
  return {
    steps: run, next: run.find(s => s.state === "todo")?.sessionId ?? null, done: all, total, finished: total > 0 && all >= total,
    lastSkip, runFrom, banked: p.before + runDone,
  };
}

/** Keep the place in the current run when the list changes. */
export function withNewItems(p, items, log, sessions) {
  const { runFrom, banked } = progress(p, log, sessions);
  return { ...p, items, from: runFrom, before: banked, skips: p.skips.filter(s => s.at >= runFrom) };
}
export const restarted = ({ pausedAt, gaps, ...p }) => ({ ...p, startedAt: Date.now(), from: Date.now(), before: 0, skips: [] });
/** Only the followed programme moves on. Pause the rest where they are, and let this one carry on from where it was. */
export const settle = (list, active, now = Date.now()) => list.map(p => {
  if (p.id !== active) return p.startedAt && !p.pausedAt ? { ...p, pausedAt: now } : p;
  if (!p.pausedAt) return p;
  const { pausedAt, ...rest } = p;
  return { ...rest, gaps: [...(p.gaps ?? []), { from: pausedAt, to: now }] };
});

/** Which training day comes next, and how this week is going. Empty if no days were chosen. */
export function schedule(p, log, now = new Date()) {
  if (!p.days.length) return { when: "", behind: 0 };
  const today = dayOf(now), iso = isoDate(now), trained = log.some(w => w.date === iso);
  let ahead = trained ? 1 : 0;
  while (!p.days.includes((today + ahead) % 7)) ahead++;
  const start = new Date(p.gaps?.at(-1)?.to ?? p.startedAt), week = monday(now), startIso = isoDate(start);
  const due = p.days.filter(d => { const x = new Date(week); x.setDate(x.getDate() + d); return d < today && isoDate(x) >= startIso; }).length;
  const did = inWeek(log, week).filter(w => w.date >= startIso && fromIso(w.date) <= now).length;
  return { when: ahead === 0 ? "today" : ahead === 1 ? "tomorrow" : DAYS[(today + ahead) % 7], behind: Math.max(0, due - did) };
}
