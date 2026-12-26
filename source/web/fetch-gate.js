// Downloads that survive a host with a request limit (docs/hosting.md, "A host with a request limit").
// Shared hosting often answers 429 (or 503) when one visitor asks for too much in a short time.
// Every download of the game goes through this gate: a refusal pauses all of them together, for as
// long as the server's Retry-After asks or else 1, 2, 4, 8, 16 and 30 s, and an error page is never
// taken for game data. The page and the game thread are separate scripts with a gate each; the moment
// downloads may go on again lies in memory they share (shareGate), so a refusal one of them gets
// pauses the other as well. From the first refusal on only a few downloads run at a time: a host may
// count refused requests too, and many waiting downloads would all be refused again at once.
const BUSY = (status) => status === 429 || status === 503;
/** Worth asking again: no answer at all, a timeout, a limit, a server that is busy or restarting. */
export const passing = (status) => status === 0 || status === 408 || status === 429 || status >= 500;
const ROUNDS = 7;            // refusals in a row, with no good answer in between: waits of 1, 2, 4, 8, 16 and 30 s
const TRIES = 40;            // for one file, however well the others do
const BUSY_AT_ONCE = 3;
const MAX_WAIT_MS = 30000;

// Shared with the other side (shareGate): [0] when downloads may go on, in 10 ms after `epoch`; [1] 1 once this host refused something.
let cell = null, epoch = 0;
let localResume = 0, localLimited = false;
let rounds = 0, running = 0;
const queue = [];
let busyNotice = null;

/** Memory for shareGate, made by the page: { buffer, epoch }, or null where the page has no shared memory. */
export function gateMemory() {
  if (typeof SharedArrayBuffer !== 'function' || !self.crossOriginIsolated) return null;
  return { buffer: new SharedArrayBuffer(8), epoch: Date.now() };
}
/** Takes the page's memory (gateMemory), so that both sides wait together. */
export function shareGate(memory) {
  if (!memory || !memory.buffer) return;
  cell = new Int32Array(memory.buffer); epoch = memory.epoch;
}
const resumeAt = () => (cell ? epoch + Atomics.load(cell, 0) * 10 : localResume);
const limited = () => (cell ? Atomics.load(cell, 1) === 1 : localLimited);
const setLimited = () => { if (cell) Atomics.store(cell, 1, 1); else localLimited = true; };
const pauseUntil = (t) => {
  if (!cell) { localResume = Math.max(localResume, t); return; }
  const v = Math.min(0x7fffffff, Math.ceil((t - epoch) / 10));
  for (let old = Atomics.load(cell, 0); old < v; old = Atomics.load(cell, 0)) if (Atomics.compareExchange(cell, 0, old, v) === old) break;
};

/** fn(ms, url) runs when a download has to wait for the server. */
export function onServerBusy(fn) { busyNotice = fn; }
/** Whether this host has refused a request in this visit (then pictures and sounds of the page come through the gate too). */
export const hostLimited = limited;

/** Retry-After is a number of seconds or a date. */
function waitTime(retryAfter, attempt) {
  const asked = retryAfter ? (/^\s*\d+\s*$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now()) : 0;
  return Math.min(MAX_WAIT_MS, Math.max(1000 * 2 ** attempt, asked || 0));
}

/** A refused answer (status 0: none at all) that arrived for a request sent at `at`: when it is the first of a pause, the pause is set. Returns true when the attempts are used up. */
function refused(status, retryAfter, at, url) {
  if (BUSY(status)) setLimited();
  if (at >= resumeAt()) {
    const ms = waitTime(retryAfter, rounds++);
    pauseUntil(Date.now() + ms);
    if (busyNotice && rounds < ROUNDS) busyNotice(ms, url);
  }
  if (rounds >= ROUNDS) { rounds = 0; return true; }
  return false;
}

/** The file could not be had: its address, and the last answer (0: none). */
export class DownloadFailed extends Error {
  constructor(url, status) {
    super(`${decodeURIComponent(String(url).replace(/^.*\/(data|assets|game)\//, '$1/'))}: ${status ? 'HTTP ' + status : 'geen antwoord van de server'}`);
    this.name = 'DownloadFailed'; this.url = url; this.status = status;
  }
}

const later = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** One request, when it is its turn. at: when it was sent. */
async function send(url, options) {
  while (limited() && running >= BUSY_AT_ONCE) await new Promise((resolve) => { queue.push(resolve); });
  running++;
  try {
    for (let left = resumeAt() - Date.now(); left > 0; left = resumeAt() - Date.now()) await later(left);
    const at = Date.now();
    try { return { at, r: await fetch(url, options) }; } catch (e) { return { at, r: null }; }
  } finally {
    running--;
    const next = queue.shift();
    if (next) next();
  }
}

/** fetch, but only a good answer comes back (r.ok). Throws DownloadFailed when the file is not there or the server keeps refusing. */
export async function fetchOk(url, options) {
  for (let tries = 1; ; tries++) {
    const { at, r } = await send(url, options);
    if (r && r.ok) { rounds = 0; return r; }
    const status = r ? r.status : 0;
    if (!passing(status)) throw new DownloadFailed(url, status);
    if (refused(status, r && r.headers.get('Retry-After'), at, url) || tries >= TRIES) throw new DownloadFailed(url, status);
  }
}

/** The whole body of a good answer, as bytes; `size`: the length it must have (an error page that came with 200 is not taken); `whole(bytes)`: false when part is missing, for a file of unknown length. */
export async function fetchBytes(url, { size = -1, progress = null, whole = null, ...options } = {}) {
  for (let tries = 1; ; tries++) {
    // asked again past the browser's cache, which may have kept a body that ended early
    const r = await fetchOk(url, tries > 1 ? { ...options, cache: 'reload' } : options);
    let bytes, counted = 0;
    try {
      if (progress && r.body && size > 0) {
        bytes = new Uint8Array(size);
        const reader = r.body.getReader();
        let at = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (at + value.length > size) { reader.cancel().catch(() => {}); at = -1; break; }
          bytes.set(value, at); at += value.length; counted += value.length; progress(value.length);
        }
        if (at !== size) bytes = null;
      } else bytes = new Uint8Array(await r.arrayBuffer());
    } catch (e) { bytes = null; }            // the connection broke off: asked for again
    const sent = !r.headers.get('Content-Encoding') && Number(r.headers.get('Content-Length'));
    if (bytes && (size < 0 ? !(bytes.length < sent) : bytes.length === size) && (!whole || await whole(bytes))) return bytes;
    if (counted) progress(-counted);
    // more than the file has is not a body that ended early: no use in waiting long for it
    if (tries >= (bytes && size >= 0 && bytes.length > size ? 3 : ROUNDS)) throw new DownloadFailed(url, r.status);
    const ms = waitTime(null, tries - 1);
    pauseUntil(Date.now() + ms);
    if (busyNotice) busyNotice(ms, url);
  }
}

/** A list, and its bytes. One that ends early does not parse: it is waited for and asked again. */
export async function fetchJson(url, options) {
  let value;
  const bytes = await fetchBytes(url, { ...options, whole: (b) => { try { value = JSON.parse(new TextDecoder().decode(b)); return true; } catch (e) { return false; } } });
  return { value, bytes };
}

/**
 * The address for asking again after a short answer: a synchronous request cannot pass the cache in every browser
 * (WebKit and Firefox may hand back the short body they kept), another address does. Servers ignore the addition.
 */
const askAgain = (url) => `${url}${String(url).includes('?') ? '&' : '?'}retry=${Date.now().toString(36)}`;

/**
 * A synchronous GET, for the game thread, which may wait (it is not the page). sleep(ms) waits.
 * Returns { data } with the bytes, or { status } when the file is not there or the server kept
 * refusing; the caller decides what then (the game thread asks the player, worker.js).
 */
export function fetchSyncBytes(url, { size = -1, sleep }) {
  for (let tries = 1; ; tries++) {
    for (let left = resumeAt() - Date.now(); left > 0; left = resumeAt() - Date.now()) sleep(left);
    const at = Date.now();
    const x = new XMLHttpRequest();
    x.open('GET', tries > 1 ? askAgain(url) : url, false);
    x.responseType = 'arraybuffer';
    let status = 0;
    try { x.send(); status = x.status; } catch (e) { status = 0; }
    if (status === 200) {
      const data = new Uint8Array(x.response);
      if (size < 0 || data.length === size) { rounds = 0; return { data }; }
      status = 0;                            // cut short, or an error page that came with 200
    }
    if (!passing(status)) return { status };
    if (refused(status, status ? x.getResponseHeader('Retry-After') : null, at, url) || tries >= TRIES) return { status };
  }
}

/**
 * Sets img.src. If that fails, or the host is known to refuse requests, the picture comes through
 * the gate. failed runs when that fails too.
 */
export function loadImage(img, src, failed = () => {}) {
  const viaGate = async () => {
    img.onerror = failed;
    try { img.src = URL.createObjectURL(new Blob([await fetchBytes(src)])); } catch (e) { failed(); }
  };
  if (limited()) { viaGate(); return; }
  img.onerror = viaGate;
  img.src = src;
}

/** Waits until downloads may go on (for a picture, sound or movie element that failed and is set again). */
export const gateOpen = async () => { for (let left = resumeAt() - Date.now(); left > 0; left = resumeAt() - Date.now()) await later(left); };
