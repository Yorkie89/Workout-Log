// Pieces shared by several screens.
import { UI, allCats, filteredExercises } from "../state.js";
import { esc, plural } from "../util.js";

export const KINDS = { circuit: "Circuit", standard: "Standard set" };

export const pick = (action, key, label, on, extra = "") =>
  `<button class="pick ${extra}" data-a="${action}" data-k="${esc(key)}" aria-pressed="${!!on}">${label}</button>`;

/** A button that needs a second tap. */
export const twice = (action, key, label, again, cls = "") => {
  const asking = UI.ask === action + key;
  return `<button class="${cls} ${asking ? "warn" : ""}" data-a="${action}" data-k="${esc(key)}">${asking ? again : label}</button>`;
};

export const options = (list, chosen) => list.map(([v, t]) =>
  `<option value="${esc(v)}" ${v === chosen ? "selected" : ""}>${esc(t)}</option>`).join("");

const addCategory = () => `<div class="inline"><label>New category<input data-new-cat value="${esc(UI.newCat)}" maxlength="30"></label><button data-a="addCategory">Add</button></div>`;

export const categoryPicker = chosen =>
  `<div class="chips wrap">${allCats().map(c => pick("exCategory", c, esc(c), chosen.includes(c))).join("")}</div>${addCategory()}`;

export const filters = () => `<h2>Filter by category</h2>
  <div class="chips wrap">${allCats().map(c => pick("filter", c, esc(c), UI.filters.includes(c))).join("")}</div>
  ${UI.filters.length ? `<p>${plural(filteredExercises().length, "exercise")} found. <button data-a="clearFilters">Clear filters</button></p>` : ""}${addCategory()}`;

/** Categories, pictures and video for one exercise, shown under its name. */
export function exerciseInfo(x) {
  const imgs = UI.images[x.id] ?? [];
  return `<div class="info"><p>${esc(x.cats?.join(", ") || "No categories")}</p>
    ${imgs.map((src, i) => `<img src="${esc(src)}" alt="${esc(x.name)}, picture ${i + 1}">`).join("")}
    ${x.url ? `<p><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Watch the video</a> (needs internet)</p>` : ""}
    ${!x.url && !imgs.length ? "<p>No pictures or video yet.</p>" : ""}
    <button data-a="editExercise" data-k="${esc(x.id)}">Edit exercise details</button></div>`;
}
