import { S, UI } from "../state.js";
import { VERSION } from "../config.js";
import { esc, isoDate, plural, size, ukDate } from "../util.js";
import { twice } from "./parts.js";

const day = ms => ukDate(isoDate(new Date(ms)));

function restorePanel() {
  const r = UI.restore, b = r.found;
  if (r.locked) return `<label>Password for this backup<input type="password" autocomplete="off" data-restore="pass" value="${esc(r.pass)}"></label><button class="big go" data-a="unlock">Open backup</button><button class="big" data-a="cancelRestore">Cancel</button>`;
  if (!b) return `<label>Choose a backup file<input type="file" accept=".json,application/json" data-backup-file></label>`;
  return `<div class="card panel"><b>Backup from ${b.created ? day(b.created) : "an unknown date"}, ${size(r.size)}</b>
    <p>${plural(b.workouts.length, "recorded workout")}, ${plural(b.templates.length, "saved workout")}, ${plural(b.exercises.length, "changed exercise")}, ${b.pictures ? `pictures for ${plural(b.images.length, "exercise")}` : "no pictures"}.</p>
    <button class="big go" data-a="merge">Add to what is here</button><p>Keeps everything on this device and adds only what is missing.</p>
    ${twice("replace", "", "Replace what is here", `Tap again to erase ${plural(S.log.length, "recorded workout")} and replace`, "big")}<button class="big" data-a="cancelRestore">Cancel</button></div>`;
}

export function settingsScreen(storage) {
  const b = UI.backup;
  return `<header><h1>Backup</h1><button data-a="settings">Close</button></header>
    <p>Your records are only on this device. If it is lost, or the app is deleted, a backup is the only way to get them back.</p>
    <section><h2>Make a backup</h2><p>Last backup: <b>${S.lastBackup ? day(S.lastBackup) : "never"}</b>. ${plural(S.log.length, "recorded workout")} on this device.</p>
    ${b.file ? `<div class="card panel"><b>Backup ready, ${size(b.file.size)}</b><p>On iPhone, choose Save to Files.</p><button class="big go" data-a="saveBackup">Save the file</button><button class="big" data-a="cancelBackup">Cancel</button></div>` : `
      <button class="big pick" data-a="backupPictures" aria-pressed="${b.pictures}">Include pictures: ${b.pictures ? "yes" : "no"}</button>
      <label>Password (optional)<input type="password" autocomplete="new-password" data-backup="pass" value="${esc(b.pass)}"></label>
      <label>Password again<input type="password" autocomplete="new-password" data-backup="pass2" value="${esc(b.pass2)}"></label>
      <p>A forgotten password can’t be recovered.</p><button class="big go" data-a="makeBackup">Make backup</button>`}
    <p role="alert"><b>${esc(b.msg)}</b></p></section>
    <section><h2>Restore</h2>${restorePanel()}<p role="alert"><b>${esc(UI.restore.msg)}</b></p></section>
    <section><h2>About</h2><p>Version ${VERSION}. ${storage}</p><p>Nothing is uploaded: there is no account and no tracking. The default sessions are not medical advice. If you have an injury or health condition, check with a professional first.</p></section>`;
}
