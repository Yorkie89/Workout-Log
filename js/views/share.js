// Share and import: choose what to send, or what to take from someone else's file.
import { S, UI, library } from "../state.js";
import { KINDS_SHARED, already, needed, plan, shareable } from "../share.js";
import { esc, plural, size, ukDate } from "../util.js";
import { icon, segments, toggle } from "./parts.js";

const ONE = { exercises: "exercise", templates: "workout", programmes: "programme" };
const tickRow = (action, kind, id, on, name, note = "") => `<button class="tickrow" role="checkbox" aria-checked="${on}" data-a="${action}" data-j="${kind}" data-k="${esc(id)}"><i>${on ? icon("check") : ""}</i><span><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span></button>`;
const list = a => a.length > 3 ? `${a.slice(0, 3).join(", ")} and ${a.length - 3} more` : a.join(", ").replace(/, ([^,]*)$/, " and $1");

function send() {
  const h = UI.share, all = shareable(), n = KINDS_SHARED.reduce((t, [k]) => t + h.pick[k].size, 0), lib = library(), deps = needed(h.pick);
  const extraW = [...deps.templates].filter(id => !h.pick.templates.has(id) && all.templates.some(t => t.id === id)).map(id => all.templates.find(t => t.id === id).name);
  const extraE = [...deps.exercises].filter(id => !h.pick.exercises.has(id) && lib[id].custom).map(id => lib[id].name);
  if (!KINDS_SHARED.some(([k]) => all[k].length)) return "<p>Nothing to share yet. Make or change an exercise, workout or programme and it will appear here. Everyone already has the built-in ones.</p>";
  return `<p>Choose what to send. Your recorded workouts, progress and body weight are never included.</p>
    ${KINDS_SHARED.map(([k, title]) => `<section><div class="title"><h2>${title}</h2>${all[k].length ? `<button class="small" data-a="shareAll" data-k="${k}">${h.pick[k].size === all[k].length ? "None" : "All"}</button>` : ""}</div>
      ${all[k].map(x => tickRow("sharePick", k, x.id, h.pick[k].has(x.id), x.name, k === "programmes" ? plural(x.items.length, "workout") : k === "templates" ? `${plural(x.ex.length, "exercise")}${x.builtIn ? ". Built in, changed by you" : ""}` : x.custom ? "" : "Built in, changed by you")).join("") || `<p>${{ exercises: "None made or changed yet.", templates: "None made or changed yet.", programmes: "None yet." }[k]}</p>`}</section>`).join("")}
    ${toggle("sharePictures", "", "Include pictures", h.pictures, "Only send pictures that are yours to share.")}
    ${extraW.length ? `<p>Also sends ${esc(list(extraW))}, because a programme uses ${extraW.length === 1 ? "it" : "them"}.</p>` : ""}${extraE.length ? `<p>Also sends ${esc(list(extraE))}, because a workout uses ${extraE.length === 1 ? "it" : "them"}.</p>` : ""}
    <p class="error" role="alert">${esc(h.msg)}</p><button class="big go" data-a="shareSend" ${n && h.file ? "" : "disabled"}>${n ? `Share ${plural(n, "item")}${h.file ? ` (${size(h.file.size)})` : ""}` : "Choose something to share"}</button>
    <p>On iPhone you can send it by Messages, WhatsApp, email or AirDrop. They add it from this same page in their own copy of the app.</p>`;
}

function take() {
  const h = UI.share, f = h.inFile;
  if (!f) return `<p>Add exercises, workouts or programmes that someone has sent you. Save their file to your phone first, then choose it here.</p>
    <label>Choose a shared file<input type="file" accept=".json,application/json" data-share-file></label><p class="error" role="alert">${esc(h.msg)}</p>
    <p>It only adds. Nothing you already have is changed or removed, including your progress.</p>`;
  const p = plan(f, h.take), added = k => p.added[k].filter(x => !x.chosen).map(x => x.item.name), n = KINDS_SHARED.reduce((t, [k]) => t + p.added[k].filter(x => x.chosen).length, 0);
  return `<p>${f.created ? `Made on ${ukDate(f.created.slice(0, 10))}. ` : ""}Choose what to add.</p>
    ${KINDS_SHARED.map(([k, title]) => { const items = f[k].filter(x => x.picked), on = items.filter(x => h.take[k].has(x.id)).length; if (!items.length) return "";
      return `<section>${toggle("takeKind", k, title, on > 0, on === items.length ? `All ${items.length}` : `${on} of ${items.length}`)}
        ${items.map(x => { const as = p.added[k].find(a => a.chosen && a.was === x.id)?.item.name, notes = [already(k, x.id) && "You already have this one", as && as !== x.name && `Will be added as “${as}”`].filter(Boolean).join(". "); return tickRow("takePick", k, x.id, h.take[k].has(x.id), x.name, notes); }).join("")}</section>`; }).join("")}
    ${added("templates").length ? `<p>Also adds the ${added("templates").length === 1 ? "workout" : "workouts"} ${esc(list(added("templates")))}, because a programme uses ${added("templates").length === 1 ? "it" : "them"}.</p>` : ""}
    ${added("exercises").length ? `<p>Also adds the ${added("exercises").length === 1 ? "exercise" : "exercises"} ${esc(list(added("exercises")))}, because a workout uses ${added("exercises").length === 1 ? "it" : "them"}.</p>` : ""}
    ${f.images.length ? "<p>This file includes pictures.</p>" : ""}
    <p>Nothing you already have is changed or removed, including your progress.</p>
    <p class="error" role="alert">${esc(h.msg)}</p><button class="big go" data-a="takeAdd" ${n ? "" : "disabled"}>${n ? `Add ${plural(n, "item")}` : "Choose something to add"}</button><button class="big" data-a="takeCancel">Cancel</button>`;
}
export const summary = added => {
  const parts = KINDS_SHARED.map(([k]) => added[k].length && plural(added[k].length, ONE[k])).filter(Boolean);
  return `Added ${list(parts)}. ${added.programmes.length ? `To start ${added.programmes.length === 1 ? "the programme" : "one"}, tap Follow beside it.` : ""}`.trim();
};
export const shareBody = () => `${segments("shareSide", [["send", "Send"], ["take", "Add from a file"]], UI.share.side)}${UI.share.side === "send" ? send() : take()}`;
