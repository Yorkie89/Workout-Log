/*
  Automatic backup to the user's own Dropbox, in a folder only this app can use.
  Two files: spotter-records.json after every change, spotter-pictures.json only when a picture changes.
  A file is only overwritten if it is still the one this device last wrote. If another device
  has changed it, nothing is overwritten and the user is asked to bring its records in first.

  S.cloud = { device, refresh, revs: { records, pictures }, todo: { records, pictures }, at, state }
  state: "ok" | "clash" (another device changed the file) | "signin" (access was withdrawn)
*/
import { DROPBOX_KEY } from "./config.js";
import { S, UI, commit, meta, saveCloud } from "./state.js";
import { readAll, readOne, memory } from "./store.js";
import { newId } from "./util.js";
import { check, readFile, recordsBody, restore } from "./backup.js";

const API = "https://api.dropboxapi.com", CONTENT = "https://content.dropboxapi.com";
const PATH = { records: "/spotter-records.json", pictures: "/spotter-pictures.json" };
export const available = () => !!DROPBOX_KEY && !memory.only && !!crypto.subtle;

class CloudError extends Error { constructor(kind, message = kind) { super(message); this.kind = kind; } }
let access = { token: "", until: 0 }, showChange = () => {}, timer = 0, running = null;
export const onStatus = fn => { showChange = fn; };

/* ---------- signing in: OAuth with PKCE, so no password or secret is ever held here ---------- */
const url64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
/** Made ahead of time, so the button can be an ordinary link that iPhone will open. */
export async function prepareSignIn() {
  const verifier = url64(crypto.getRandomValues(new Uint8Array(48)));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const q = new URLSearchParams({ client_id: DROPBOX_KEY, response_type: "code", token_access_type: "offline", code_challenge_method: "S256", code_challenge: url64(new Uint8Array(hash)) });
  // Kept on the device in case iPhone closes the app while Dropbox is open.
  await commit([meta("signIn", { verifier, link: `https://www.dropbox.com/oauth2/authorize?${q}` })]);
  return signIn();
}
export const signIn = async () => (await readAll(["meta"])).meta.find(m => m.id === "signIn")?.value ?? null;

async function send(url, options) {
  try { return await fetch(url, options); } catch { throw new CloudError("offline"); }
}
async function token(params) {
  const r = await send(`${API}/oauth2/token`, { method: "POST", body: new URLSearchParams({ client_id: DROPBOX_KEY, ...params }) });
  if (r.status === 400 || r.status === 401) throw new CloudError("signin");
  if (!r.ok) throw new CloudError("busy");
  const t = await r.json();
  access = { token: t.access_token, until: Date.now() + (t.expires_in - 120) * 1000 };
  return t;
}
async function call(path, arg, body) {
  for (let attempt = 0; ; attempt++) {
    if (Date.now() > access.until) await token({ grant_type: "refresh_token", refresh_token: S.cloud.refresh });
    const r = await send(CONTENT + path, { method: "POST", body, headers: { Authorization: `Bearer ${access.token}`, "Dropbox-API-Arg": JSON.stringify(arg), ...(body !== undefined ? { "Content-Type": "application/octet-stream" } : {}) } });
    if (r.status === 401 && !attempt) { access.until = 0; continue; }
    if (r.status === 401) throw new CloudError("signin");
    if (r.status === 409) { const e = JSON.stringify(await r.json().catch(() => "")); throw new CloudError(e.includes("not_found") ? "missing" : e.includes("insufficient_space") ? "full" : "clash"); }
    if (!r.ok) throw new CloudError("busy");
    return r;
  }
}
async function download(name) {
  try {
    const r = await call("/2/files/download", { path: PATH[name] });
    return { rev: JSON.parse(r.headers.get("Dropbox-API-Result")).rev, file: readFile(await r.text()) };
  } catch (err) { if (err.kind === "missing") return null; throw err; }
}
async function upload(name, retry = false) {
  const body = { ...recordsBody(), device: S.cloud.device };
  if (name === "pictures") { body.pictures = true; body.data = { workouts: [], images: (await readAll(["images"])).images.filter(i => i.imgs.length) }; }
  const rev = S.cloud.revs[name], mode = rev ? { ".tag": "update", update: rev } : { ".tag": "add" };
  try { return (await (await call("/2/files/upload", { path: PATH[name], mode, autorename: false, mute: true }, JSON.stringify(body))).json()).rev; }
  catch (err) {
    if (err.kind !== "clash" || retry) throw err;
    // If the file is our own, an earlier send arrived but the reply was lost. Carry on from it.
    const there = await download(name);
    if (there && there.file.device !== S.cloud.device) throw err;
    S.cloud.revs[name] = there?.rev ?? "";
    return upload(name, true);
  }
}
/** What is in Dropbox now, checked like any other backup. null if nothing. */
async function fetchBackup() {
  const records = await download("records"), pics = await download("pictures");
  if (!records && !pics) return null;
  const b = check(records?.file ?? pics.file);
  if (pics) { b.images = check(pics.file).images; b.pictures = true; }
  return { b, revs: { records: records?.rev ?? "", pictures: pics?.rev ?? "" } };
}

/* ---------- connecting ---------- */
export async function connect(code) {
  const pending = await signIn();
  if (!pending) throw new CloudError("signin");
  const t = await token({ grant_type: "authorization_code", code: code.trim(), code_verifier: pending.verifier });
  const cloud = { device: newId(), refresh: t.refresh_token, revs: { records: "", pictures: "" }, todo: { records: true, pictures: true }, at: 0, state: "ok" };
  S.cloud = cloud;
  try { UI.cloudFound = await fetchBackup(); } catch (err) { S.cloud = null; throw err; }
  if (UI.cloudFound) { UI.cloudFound.cloud = cloud; S.cloud = null; return; } // ask before touching either side
  await commit([meta("cloud", cloud), { store: "meta", del: "signIn" }]);
  sync();
}
/** how: "merge" adds Dropbox's records to this device, "replace" swaps this device's for them. */
export async function useFound(how) {
  const { b, revs, cloud } = UI.cloudFound;
  S.cloud = { ...cloud, revs };
  if (!await commit([meta("cloud", S.cloud), { store: "meta", del: "signIn" }])) { S.cloud = null; return null; }
  const done = await restore(b, how === "replace");
  if (done) { UI.cloudFound = null; sync(); }
  return done;
}
/** After a clash: bring in the other device's records, then carry on. */
export async function resolveClash() {
  const found = await fetchBackup();
  S.cloud.revs = found?.revs ?? { records: "", pictures: "" };
  if (found && !await restore(found.b, false)) return null;
  S.cloud.state = "ok"; S.cloud.todo = { records: true, pictures: true };
  await saveCloud(); sync();
  return "Records from your other device were added. Automatic backup is on again.";
}
export async function disconnect() { S.cloud = null; access = { token: "", until: 0 }; UI.cloudMsg = ""; await commit([{ store: "meta", del: "cloud" }]); }

/* ---------- backing up ---------- */
/** Wait for a pause in changes, then send. */
export function schedule(ms = 2000) { clearTimeout(timer); timer = setTimeout(sync, ms); }

export function sync() {
  if (!available() || !S.cloud || S.cloud.state !== "ok" || !(S.cloud.todo.records || S.cloud.todo.pictures)) return Promise.resolve();
  if (running) { schedule(); return running; }
  // Only one tab sends at a time.
  const alone = fn => navigator.locks ? navigator.locks.request("spotter-backup", fn) : fn();
  UI.cloudBusy = true; showChange();
  running = alone(sendAll).catch(err => {
    if (!S.cloud) return;
    if (err.kind === "clash" || err.kind === "signin") { S.cloud.state = err.kind; saveCloud(); }
    UI.cloudMsg = { offline: "Waiting for internet. It will send by itself.", busy: "Dropbox is busy. It will try again.", full: "Your Dropbox is full. Free some space, then try again." }[err.kind] ?? "";
    if (!err.kind) { console.error(err); UI.cloudMsg = "The backup didn’t go through. It will try again."; }
    if (err.kind === "busy" || !err.kind) schedule(60000);
  }).finally(() => { running = null; UI.cloudBusy = false; showChange(); });
  return running;
}
async function sendAll() {
  S.cloud = (await readOne("meta", "cloud"))?.value ?? null; // another tab may have just sent
  for (const name of ["records", "pictures"]) {
    if (!S.cloud?.todo[name] || S.cloud.state !== "ok") continue;
    S.cloud.todo[name] = false; // a change made while sending sets it again
    try { S.cloud.revs[name] = await upload(name); }
    catch (err) { if (S.cloud) S.cloud.todo[name] = true; throw err; }
    if (!S.cloud) return;
    S.cloud.at = S.lastBackup = Date.now();
    await commit([meta("cloud", S.cloud), meta("lastBackup", S.lastBackup)]);
  }
  UI.cloudMsg = "";
}
