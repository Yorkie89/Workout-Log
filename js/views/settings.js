// Settings, My equipment and Backup.
import { S, UI, activeProgramme, allEquipment } from "../state.js";
import { EQUIPMENT } from "../data.js";
import { APP_NAME, VERSION } from "../config.js";
import { available } from "../cloud.js";
import { esc, isoDate, plural, size, ukDate } from "../util.js";
import { RANGES } from "../trends.js";
import { icon, pick, options, segments, toggle, twice } from "./parts.js";
import { weightChart } from "./dashboard.js";
import { shareBody } from "./share.js";
import { readyMadeList } from "./programme.js";

const day = ms => ukDate(isoDate(new Date(ms)));
const when = ms => `${day(ms)} at ${new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
const head = (title, back = "settings") => `<header class="sub"><button class="round-button" data-a="page" data-k="${back}" aria-label="Back">${icon("back")}</button><h1>${title}</h1></header>`;
const go = (key, title, note) => `<button class="link" data-a="page" data-k="${key}"><span><b>${title}</b><small>${note}</small></span>${icon("down")}</button>`;

function settings(storage) {
  const n = Object.keys(S.equipment.have).length, p = S.prefs, on = activeProgramme();
  return `${head("Settings", "")}${go("equipment", "My equipment", n ? plural(n, "item") : "Not set up")}
    ${go("weight", "Body weight", S.weights.length ? `${S.weights.at(-1).kg} kg on ${ukDate(S.weights.at(-1).date)}` : "Optional")}
    ${go("share", "Share and import", "Send or add exercises, workouts and programmes")}
    ${go("backup", "Backup", S.cloud ? S.cloud.state === "ok" ? "Automatic, to your Dropbox" : "Automatic backup has stopped" : `Last backup: ${S.lastBackup ? day(S.lastBackup) : "never"}`)}
    <section><h2>During a workout</h2>${toggle("pref", "sound", "Rest timer sound", p.sound, "Your iPhone must not be on silent.")}${toggle("pref", "awake", "Keep the screen on", p.awake, "The timer can’t sound while the phone is locked.")}</section>
    <section><h2>Weekly goal (optional)</h2><select data-goal aria-label="Weekly goal">${options([[0, "No goal, go at my own pace"], ...[1, 2, 3, 4, 5, 6, 7].map(g => [g, `${plural(g, "workout")} a week`])], p.goal || 0)}</select>
      ${on?.perWeek ? `<p>You’re following ${esc(on.name)}, so the Dashboard uses its ${on.perWeek} a week.</p>` : ""}</section>
    <section><h2>Appearance</h2>${segments("theme", [["dark", "Dark"], ["light", "Light"], ["auto", "Match phone"]], p.theme)}</section>
    <section><h2>About</h2><p>${APP_NAME} ${VERSION}. ${storage}</p><p>No account and no tracking. ${S.cloud ? "Your records are on this device and in your own Dropbox." : "Your records stay on this device."} The default sessions are not medical advice. If you have an injury or health condition, check with a professional first.</p></section>`;
}

const readymade = () => `${head("Ready-made programmes", "")}${readyMadeList()}`;
const share = () => `${head("Share and import", UI.from === "settings" ? "settings" : "")}${shareBody()}`;

function weight() {
  const f = UI.weigh, list = S.weights, range = S.prefs.range === "recent" ? "3" : S.prefs.range;
  return `${head("Body weight", UI.from === "settings" ? "settings" : "")}
    <div class="pair"><label>Weight, kg<input inputmode="decimal" autocomplete="off" data-weigh="kg" value="${esc(f.kg)}" placeholder="${esc(list.at(-1)?.kg ?? "")}"></label><label>Date<input type="date" data-weigh="date" value="${esc(f.date || isoDate())}" max="${isoDate()}"></label></div>
    <p class="error" role="alert">${esc(f.msg)}</p><button class="big go" data-a="saveWeight">Save weight</button>
    ${list.length ? `<section>${segments("range", RANGES.slice(1), range)}${weightChart(list, range)}<p>It moves from day to day, so go by the trend line.</p></section>
      <section><h2>All entries</h2>${[...list].reverse().map(w => `<div class="entry"><b>${w.kg} kg</b><span>${ukDate(w.date)}</span>${twice("deleteWeight", w.date, "Delete", "Tap again", "small plain")}</div>`).join("")}</section>`
      : "<p>Weigh in as often or as rarely as you like. With it, pull-ups can show one line however much help you use.</p>"}`;
}

function equipment() {
  const q = S.equipment, has = id => id in q.have, own = new Set(q.custom.map(x => x.id));
  return `${head("My equipment", UI.tab === 2 && UI.from !== "settings" ? "" : "settings")}<p>Tap what you have. Exercises that need something else are marked, but you can still do any of them.</p>
    ${toggle("equipmentOn", "", "Mark exercises I’m not equipped for", q.on)}
    <div class="kit">${allEquipment().map(x => `<div>${pick("own", x.id, `${has(x.id) ? icon("check") : icon("create")}<span>${esc(x.name)}</span>`, has(x.id), "big")}
      ${has(x.id) ? `<label>Weights or notes (optional)<input data-kit="${esc(x.id)}" maxlength="120" value="${esc(q.have[x.id])}" placeholder="${{ dumbbells: "Such as 2 to 30 kg each", kettlebells: "Such as 12, 16 and 24 kg" }[x.id] ?? ""}"></label>` : ""}
      ${own.has(x.id) ? twice("deleteKit", x.id, `Delete ${esc(x.name)}`, "Tap again to delete", "small") : ""}</div>`).join("")}</div>
    <section><h2>Add something else</h2><div class="inline"><label>Name<input data-new-kit maxlength="40" value="${esc(UI.newKit)}" placeholder="Such as Landmine"></label><button data-a="addKit">Add</button></div>
    <p>Then open an exercise, tap Edit exercise, and choose it under Equipment needed.</p></section>`;
}

const describe = b => `${plural(b.workouts.length, "recorded workout")}, ${plural(b.templates.length, "saved workout")}, ${plural(b.exercises.length, "changed exercise")}, ${b.weights.length ? `${plural(b.weights.length, "body weight entry").replace("entrys", "entries")}, ` : ""}${b.pictures ? `pictures for ${plural(b.images.length, "exercise")}` : "no pictures"}`;

function cloudPanel() {
  const c = S.cloud, f = UI.cloudFound, msg = UI.cloudMsg ? `<p role="status">${esc(UI.cloudMsg)}</p>` : "";
  if (f) return `<div class="note"><b>There is already a backup in Dropbox</b><p>From ${f.b.created ? day(f.b.created) : "an unknown date"}: ${describe(f.b)}.</p>
    <button class="big go" data-a="cloudUse" data-k="merge">Add it to what is here</button>${twice("cloudUse", "replace", "Use it instead of what is here", `Tap again to erase ${plural(S.log.length, "recorded workout")} from this device`, "big")}<button class="big" data-a="cloudForget">Cancel</button></div>`;
  if (!c) return `<p>Connect your own Dropbox once and every change is backed up by itself. It can only see its own folder, not the rest of your files.</p>
    ${UI.signIn ? `<ol><li><a class="button big" href="${esc(UI.signIn.link)}" target="_blank" rel="noopener noreferrer">Open Dropbox and allow access</a></li><li>Copy the code it shows you, then come back here.</li><li><label>Paste the code<input data-code autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(UI.code)}"></label></li></ol><button class="big go" data-a="cloudConnect" ${UI.cloudBusy ? "disabled" : ""}>Connect</button>` : ""}${msg}`;
  if (c.state === "clash") return `<div class="note"><b>Another device changed this backup</b><p>Nothing was overwritten. Bring its records in here and both sets are kept.</p><button class="big go" data-a="cloudResolve">Add its records and carry on</button></div>${msg}`;
  if (c.state === "signin") return `<div class="note"><b>Dropbox needs you to sign in again</b><p>Your records are safe on this device.</p><button class="big go" data-a="cloudOff" data-k="again">Sign in again</button></div>`;
  const waiting = c.todo.records || c.todo.pictures;
  return `<div class="status">${icon("cloud")}<div><b>${UI.cloudBusy ? "Backing up…" : waiting ? "Changes waiting to send" : "Backed up"}</b><small>${c.at ? `Last sent ${when(c.at)}` : "Nothing sent yet"}</small></div></div>${msg}
    ${waiting && !UI.cloudBusy ? `<button class="big" data-a="cloudNow">Send now</button>` : ""}${twice("cloudOff", "", "Turn off automatic backup", "Tap again to turn it off", "big plain")}`;
}

function restorePanel() {
  const r = UI.restore, b = r.found;
  if (r.locked) return `<label>Password for this backup<input type="password" autocomplete="off" data-restore="pass" value="${esc(r.pass)}"></label><button class="big go" data-a="unlock">Open backup</button><button class="big" data-a="cancelRestore">Cancel</button>`;
  if (!b) return `<label>Choose a backup file<input type="file" accept=".json,application/json" data-backup-file></label>`;
  return `<div class="note"><b>Backup from ${b.created ? day(b.created) : "an unknown date"}, ${size(r.size)}</b><p>${describe(b)}.</p>
    <button class="big go" data-a="merge">Add to what is here</button><p>Keeps everything on this device and adds only what is missing.</p>
    ${twice("replace", "", "Replace what is here", `Tap again to erase ${plural(S.log.length, "recorded workout")} and replace`, "big")}<button class="big" data-a="cancelRestore">Cancel</button></div>`;
}

function backup() {
  const b = UI.backup;
  return `${head("Backup")}<p>Every change is saved on this device straight away. A backup is only for if the phone is lost or the app is deleted.</p>
    ${available() ? `<section><h2>Automatic backup</h2>${cloudPanel()}</section>` : ""}
    <section><h2>${available() ? "Save a copy yourself" : "Save a backup"}</h2><p>Last backup: <b>${S.lastBackup ? day(S.lastBackup) : "never"}</b>. ${plural(S.log.length, "recorded workout")} on this device.</p>
    ${b.file ? `<div class="note"><b>Locked backup ready, ${size(b.file.size)}</b><button class="big go" data-a="saveBackup">Save the file</button><button class="big" data-a="cancelBackup">Cancel</button></div>`
      : `<button class="big go" data-a="quickBackup" ${UI.quick ? "" : "disabled"}>Save a backup${UI.quick ? ` (${size(UI.quick.file.size)})` : ""}</button><p>On iPhone, choose Save to Files. It remembers the last folder you used.</p>
      <details data-id="lock"><summary>Lock it with a password</summary><p>A forgotten password can’t be recovered.</p><label>Password<input type="password" autocomplete="new-password" data-backup="pass" value="${esc(b.pass)}"></label>
      <label>Password again<input type="password" autocomplete="new-password" data-backup="pass2" value="${esc(b.pass2)}"></label><button class="big" data-a="makeBackup">Make a locked backup</button></details>`}
    <p role="status">${esc(b.msg)}</p></section>
    <section><h2>Restore</h2>${restorePanel()}<p role="alert">${esc(UI.restore.msg)}</p></section>`;
}

export const page = storage => ({ settings, equipment, weight, share, backup, readymade })[UI.page](storage);
