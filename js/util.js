// Small helpers with no knowledge of the app.

const ENT = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Make any text safe to place in the page. Every name, link and note goes through this. */
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ENT[c]);

export const newId = () => crypto.randomUUID?.() ??
  [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");

const two = n => String(n).padStart(2, "0");
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromIso = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
export const ukDate = iso => iso.split("-").reverse().join("/");
export const monday = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);

/** The Monday of a date's week, as text. */
export const inWeekKey = iso => isoDate(monday(fromIso(iso)));

/** Seconds as m:ss, or h:mm:ss for long workouts. */
export const clock = s => s >= 3600
  ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
  : `${Math.floor(s / 60)}:${two(s % 60)}`;

/** Tidy what is typed in a figure box: digits only, with one decimal point for kg. */
export function tidyNumber(text, decimals) {
  let v = text.replace(",", ".").replace(decimals ? /[^\d.]/g : /\D/g, "");
  if (decimals) {
    const [whole, ...rest] = v.split(".");
    v = rest.length ? `${whole.slice(0, 4)}.${rest.join("").slice(0, 2)}` : whole;
  }
  return v.slice(0, decimals ? 7 : 4);
}
/** "" or "." become null; anything else becomes a number. */
export const toNumber = v => {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
export const round2 = n => +n.toFixed(2);
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const size = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1)} MB`;

/** "Name", or "Name 1", "Name 2" and so on if it is taken. */
export function freeName(name, taken, max) {
  let out = name;
  for (let n = 1; taken.has(out.toLowerCase()); n++) out = `${name.slice(0, max - String(n).length - 1).trim()} ${n}`;
  taken.add(out.toLowerCase());
  return out;
}
