// Things only a phone does: the timer sound and keeping the screen on.
import { S } from "./state.js";

/* ---------- sound. Made in the app, so there is no file to load ---------- */
let audio = null;
/** iPhone only allows sound after a tap, so this runs on every tap. */
export function unlockSound() {
  if (!S.prefs.sound || !S.active) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = "ambient"; // play alongside music, don't stop it
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch { audio = null; }
}
export function beep(final) {
  if (!S.prefs.sound || audio?.state !== "running") return;
  for (const [at, hz, len] of final ? [[0, 880, .14], [.18, 1175, .34]] : [[0, 660, .09]]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.frequency.value = hz; o.type = "triangle";
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len + .02);
  }
}

/* ---------- keep the screen on during a workout ---------- */
let lock = null, asking = false;
export async function keepAwake() {
  const want = !!S.active && !S.active.pausedAt && S.prefs.awake && !document.hidden;
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); }
  catch { /* low battery mode or an older iPhone: the screen just dims as usual */ }
  finally { asking = false; }
}
