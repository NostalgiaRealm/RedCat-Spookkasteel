// The menu's artwork in one download (tools/package.mjs: assets/menu/menu.<hash>.pack, its list in
// game/art.json), instead of one request per picture: some 120 pictures of buttons in their three
// states and of the pages. Each picture becomes an address of its own in this page (a blob: URL);
// the style sheets and the pictures of the page are pointed at those, and art() gives them to the
// scripts that set a picture later. Fetched through the download gate (source/web/fetch-gate.js).
// Without the list (the development server, tools/serve.mjs, answers null) every picture comes by itself, as before.
// The pictures the first screen shows are asked for by the browser before any script runs; those
// requests stay.
import { fetchOk, fetchBytes } from '../web/fetch-gate.js';

const blobs = new Map();          // file name below assets/menu/ -> blob: URL
const nameOf = (src) => (/assets\/menu\/([^/?#"')]+)$/.exec(String(src)) || [])[1];
/** The address to give an <img> or a style for a picture below assets/menu/. */
export const art = (src) => blobs.get(nameOf(src)) || src;

const URLS = /url\((["']?)([^"')]*assets\/menu\/([^"'()/]+))\1\)/g;
function rewriteRules(rules) {
  for (const rule of rules) {
    if (rule.cssRules) rewriteRules(rule.cssRules);
    const style = rule.style;
    if (!style) continue;
    for (let i = 0; i < style.length; i++) {
      const prop = style[i], value = style.getPropertyValue(prop);
      if (!value.includes('assets/menu/')) continue;
      const now = value.replace(URLS, (all, q, url, name) => (blobs.has(name) ? `url("${blobs.get(name)}")` : all));
      if (now !== value) style.setProperty(prop, now, style.getPropertyPriority(prop));
    }
  }
}

/** Fetches the pack and points the page at it. Resolves true when that was done, false when every picture comes by itself. */
export async function loadArt(listUrl) {
  let list;
  try { list = await (await fetchOk(listUrl)).json(); } catch (e) { return false; }
  if (!list) return false;          // (the development server's answer)
  let bytes;
  try { bytes = await fetchBytes(new URL(list.url, document.baseURI).href, { size: list.size }); } catch (e) { console.warn('[menu] de afbeeldingen van het menu komen los:', e.message); return false; }
  for (const [name, at, size] of list.files) blobs.set(name, URL.createObjectURL(new Blob([bytes.subarray(at, at + size)], { type: 'image/png' })));
  for (const sheet of document.styleSheets) { let rules = null; try { rules = sheet.cssRules; } catch (e) { /* not ours */ } if (rules) rewriteRules(rules); }
  for (const img of document.images) if (nameOf(img.getAttribute('src')) && blobs.has(nameOf(img.getAttribute('src')))) img.src = art(img.getAttribute('src'));
  return true;
}
