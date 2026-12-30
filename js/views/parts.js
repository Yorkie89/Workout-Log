// Pieces shared by several screens.
import { S, UI, allCats, allEquipment, colourOf, equipmentInUse, filteredExercises, missing, usingEquipment } from "../state.js";
import { inWeek } from "../logic.js";
import { weekTarget } from "../state.js";
import { esc, plural } from "../util.js";

export const KINDS = { circuit: "Circuit", standard: "Standard sets" };

const ICONS = {
  home: "M3 21V10M9 21V4M15 21v-8M21 21V7", workouts: "M2 12h20M6 7v10M10 5v14M14 5v14M18 7v10", exercises: "M4 6h16M4 12h16M4 18h10",
  create: "M12 5v14M5 12h14", settings: "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5", back: "M15 5l-7 7 7 7", check: "M5 12.5l4.5 4.5L19 7.5",
  star: "M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z", up: "M6 14l6-6 6 6", down: "M6 10l6 6 6-6", close: "M6 6l12 12M18 6L6 18", edit: "M5 19h3.5L19 8.500 15.500 5 5 15.500z", pause: "M9 5v14M15 5v14", play: "M8 5l11 7-11 7z", cloud: "M7 18h10a4 4 0 0 0 .6-7.960A6 6 0 0 0 6.100 11.100 3.500 3.500 0 0 0 7 18z",
};
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

export const pick = (action, key, label, on, extra = "") =>
  `<button class="pick ${extra}" data-a="${action}" data-k="${esc(key)}" aria-pressed="${!!on}">${label}</button>`;
/** One choice from a few. */
export const segments = (action, list, chosen) => `<div class="segments">${list.map(([v, t]) => pick(action, v, t, v === chosen)).join("")}</div>`;
/** An on/off row. */
export const toggle = (action, key, label, on, note = "") =>
  `<button class="toggle" role="switch" data-a="${action}" data-k="${esc(key)}" aria-checked="${!!on}"><span><b>${label}</b>${note ? `<small>${note}</small>` : ""}</span><i></i></button>`;
/** A button that needs a second tap. */
export const twice = (action, key, label, again, cls = "") => {
  const asking = UI.ask === action + key;
  return `<button class="${cls} ${asking ? "warn" : ""}" data-a="${action}" data-k="${esc(key)}">${asking ? again : label}</button>`;
};
export const options = (list, chosen) => list.map(([v, t]) =>
  `<option value="${esc(v)}" ${v === chosen ? "selected" : ""}>${esc(t)}</option>`).join("");

/* ---------- the week, drawn as plates on a bar ---------- */
const HEIGHTS = [52, 70, 88, 106];
export function weekBar(log, start, { fresh = "" } = {}) {
  const done = inWeek(log, start), target = weekTarget(), slots = Math.max(target || 1, done.length), w = Math.min(40, 262 / slots - 9);
  const plates = Array.from({ length: slots }, (_, i) => {
    const h = HEIGHTS[Math.min(i, 3)], x = 42 + i * (w + 9), t = done[i];
    return `<rect class="${t ? `plate ${colourOf(t.sessionId)}` : "slot"} ${t && t.id === fresh ? "fresh" : ""}" x="${x}" y="${60 - h / 2}" width="${w}" height="${h}" rx="${Math.min(10, w / 3)}"/>`;
  });
  return `<svg class="weekbar" viewBox="0 0 320 120" role="img" aria-label="${target ? `${done.length} of ${target} workouts this week` : `Workouts this week: ${done.length}`}"><rect class="bar" x="0" y="55" width="320" height="10" rx="5"/><rect class="bar" x="24" y="40" width="10" height="40" rx="4"/>${plates.join("")}</svg>`;
}

/* ---------- exercises ---------- */
export const needs = x => { const m = missing(x); return m.length ? `<span class="need">Needs ${esc(m.join(" and ").toLowerCase())}</span>` : ""; };

const addCategory = () => `<div class="inline"><label>New category<input data-new-cat value="${esc(UI.newCat)}" maxlength="30"></label><button data-a="addCategory">Add</button></div>`;
export const categoryPicker = chosen =>
  `<div class="chips">${allCats().map(c => pick("exCategory", c, esc(c), chosen.includes(c))).join("")}</div>${addCategory()}`;

/** Search box and filters. The list itself is drawn separately so typing never loses the keyboard. */
export const finder = () => `<label class="search"><span class="hide">Search exercises</span><input type="search" data-search placeholder="Search exercises" value="${esc(UI.search)}" autocomplete="off" enterkeyhint="search"></label>
  ${usingEquipment() ? toggle("canDo", "", "Only what I have equipment for", UI.canDo) : ""}
  <details class="filters" data-id="filters"><summary>Filter by category${UI.filters.length ? `: ${esc(UI.filters.join(" and "))}` : ""}</summary>
  <div class="chips">${allCats().map(c => pick("filter", c, esc(c), UI.filters.includes(c))).join("")}</div>${addCategory()}</details>
  <details class="filters" data-id="kit"><summary>Filter by equipment${UI.kit.length ? `: ${esc(UI.kit.map(id => id === "none" ? "No equipment" : allEquipment().find(q => q.id === id)?.name).join(" and "))}` : ""}</summary>
  <div class="chips">${pick("kitFilter", "none", "No equipment", UI.kit.includes("none"))}${equipmentInUse().map(q => pick("kitFilter", q.id, esc(q.name), UI.kit.includes(q.id))).join("")}</div></details>
  ${UI.filters.length || UI.kit.length ? `<button class="small" data-a="clearFilters">Clear filters</button>` : ""}`;
export function results(drawOne) {
  const list = filteredExercises();
  return `<p class="count" role="status">${plural(list.length, "exercise")}</p>${list.map(drawOne).join("") || "<p>Nothing matches. Try fewer filters or a shorter search.</p>"}`;
}

/** The real site a link opens, so a shared one can't pretend to be somewhere else. */
const siteOf = url => { try { return new URL(url).hostname.replace(/^(www|m)\./, ""); } catch { return "another site"; } };
/** Categories, pictures and video for one exercise, shown under its name. */
export function exerciseInfo(x) {
  const imgs = UI.images[x.id] ?? [];
  return `<div class="info">${x.how ? `<p class="how">${esc(x.how)}</p>` : ""}<p>${esc(x.cats?.join(", ") || "No categories")}</p>${x.tip ? `<p>${esc(x.tip)}</p>` : ""}
    ${imgs.map((src, i) => `<img src="${esc(src)}" alt="${esc(x.name)}, picture ${i + 1}">`).join("")}
    ${x.url ? `<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Watch the video</a> on ${esc(siteOf(x.url))} (needs internet)</p>` : ""}
    ${!x.url && !imgs.length ? "<p>No pictures or video yet.</p>" : ""}
    ${S.exercises[x.id]?.from ? "<p>Added from a shared file, so check it before relying on it.</p>" : ""}<button class="small" data-a="editExercise" data-k="${esc(x.id)}">Edit exercise</button>${S.exercises[x.id] && !S.active && !UI.editing ? ` <button class="small" data-a="shareOne" data-j="exercises" data-k="${esc(x.id)}">Share</button>` : ""}</div>`;
}
