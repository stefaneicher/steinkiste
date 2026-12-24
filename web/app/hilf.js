/** Gemeinsame Helfer der Oberfläche: Zustand, Speicher, Arbeiter, Teilebilder, Dialoge. */
import { Katalog } from '../kern/katalog.js';
import { Bestand } from '../kern/bestand.js';
import { zeichneStein } from '../kern/zeichnen.js';
export const $ = (id) => document.getElementById(id);
/** Baut ein Element; Texte werden nie als HTML gelesen. */
export function el(name, att = {}, ...kinder) {
  const e = document.createElement(name);
  for (const [k, v] of Object.entries(att)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'stil') e.style.cssText = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k); return e;
}
export const Z = { kat: null, bestand: null, einst: {} };
const lies = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export function sichere() { try { localStorage.setItem('steinkiste.bestand', JSON.stringify(Z.bestand.daten())); return true; } catch { melde('Der Speicher ist voll oder gesperrt. Bitte sichere deine Kiste als Datei.'); return false; } }
export function sichereEinst() { try { localStorage.setItem('steinkiste.einst', JSON.stringify(Z.einst)); } catch { /* nur für diese Sitzung */ } }
export async function starte() { Z.kat = new Katalog(await (await fetch('daten/katalog.json')).json()); Z.bestand = new Bestand(lies('steinkiste.bestand')); Z.einst = lies('steinkiste.einst') || {}; }

const arb = []; let nr = 0; const offen = new Map();
function arbeiter(wer) {
  if (arb[wer]) return arb[wer]; const a = arb[wer] = new Worker(new URL('arbeiter.js', import.meta.url), { type: 'module' });
  a.onmessage = ({ data }) => { const o = offen.get(data.nr); if (!o) return; if (data.fertig) { offen.delete(data.nr); o.gut(data.r); } else if (data.fehler) { offen.delete(data.nr); o.schlecht(new Error(data.fehler)); } else o.lauf?.(data.text, data.wert); };
  a.onerror = (e) => { for (const [n, o] of offen) if (o.wer === wer) { offen.delete(n); o.schlecht(new Error(e.message || 'Der Rechenteil konnte nicht starten.')); } arb[wer] = null; }; return a;
}
/** Auftrag an den Rechenteil. wer: 0 = Erkennung und Pläne, 1 = Verfolgung im Live-Bild. */
export function rechne(was, daten, lauf, mit = [], wer = 0) { return new Promise((gut, schlecht) => { const n = ++nr; offen.set(n, { gut, schlecht, lauf, wer }); arbeiter(wer).postMessage({ nr: n, was, daten }, mit); }); }
export const brichAb = () => arb[0]?.postMessage({ was: 'abbruch' });

let mt = 0;
export function melde(text, knopf, tu) { const m = $('meldung'); m.replaceChildren(el('span', {}, text), knopf ? el('button', { onclick: () => { m.hidden = true; tu(); } }, knopf) : ''); m.hidden = false; clearTimeout(mt); mt = setTimeout(() => { m.hidden = true; }, knopf ? 8000 : 4500); }
export function dialog(...inhalt) { const d = $('dialog'); d.replaceChildren(...inhalt.flat()); if (!d.open) d.showModal(); return d; }
export const zu = () => $('dialog').close();

let streifen = null; const bilder = new Map();
const holeStreifen = () => (streifen ||= new Promise((g) => { const i = new Image(); i.onload = () => g(i); i.onerror = () => g(null); i.src = 'daten/teile.webp'; }));
/** Teilebild in Wunschfarbe, 72×72. */
export function teilbild(form, farbe) {
  const c = el('canvas', { width: 72, height: 72, 'aria-hidden': 'true' }), k = form + '|' + farbe, g = c.getContext('2d'), alt = bilder.get(k); if (alt) { g.drawImage(alt, 0, 0); return c; }
  holeStreifen().then((i) => {
    if (!i) return; const o = document.createElement('canvas'); o.width = o.height = 72; const q = o.getContext('2d'), x = (form % 40) * 72, y = Math.floor(form / 40) * 72, f = Z.kat.farbe(farbe ?? 0), dunkel = parseInt(f.rgb.slice(0, 2), 16) + parseInt(f.rgb.slice(2, 4), 16) + parseInt(f.rgb.slice(4), 16) < 170;
    q.drawImage(i, x, y, 72, 72, 0, 0, 72, 72); q.globalCompositeOperation = 'multiply'; q.fillStyle = farbe == null ? '#fff' : f.hex; q.fillRect(0, 0, 72, 72);
    if (dunkel) { q.globalCompositeOperation = 'screen'; q.fillStyle = '#2b2b2b'; q.fillRect(0, 0, 72, 72); } q.globalCompositeOperation = 'destination-in'; q.drawImage(i, x, y, 72, 72, 0, 0, 72, 72); if (f.trans) { q.globalCompositeOperation = 'destination-in'; q.fillStyle = 'rgba(0,0,0,.72)'; q.fillRect(0, 0, 72, 72); }
    if (bilder.size > 1500) bilder.clear(); bilder.set(k, o); g.drawImage(o, 0, 0);
  }); return c;
}
export { zeichneStein };
export function flaeche(c) { const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; }
/** Farbauswahl als Knopfreihe. */
export function farbreihe(wahl, tu, nur = null) { const l = nur || Z.kat.farben.map((f) => f.i); return el('div', { class: 'farben', role: 'group', 'aria-label': 'Farbe' }, l.map((i) => { const f = Z.kat.farbe(i); return el('button', { type: 'button', title: f.name, 'aria-label': f.name, 'aria-pressed': String(i === wahl), stil: '--f:' + f.hex, onclick: () => tu(i) }); })); }
/** Dialog: Teil und Farbe suchen. */
export function teilwahl(titel, tu, { farbe = 0, mitZahl = false } = {}) {
  let form = null, f = farbe; const liste = el('div', { class: 'liste' }), feld = el('input', { type: 'search', placeholder: 'Zum Beispiel: Platte 2x4, Rad, 3020', 'aria-label': 'Teil suchen' }), fr = el('div'), zahl = el('input', { type: 'number', min: 1, max: 9999, value: 1, 'aria-label': 'Anzahl' }), ok = el('button', { class: 'haupt', disabled: true, onclick: () => { zu(); tu(form, f, Math.max(1, parseInt(zahl.value, 10) || 1)); } }, 'Übernehmen');
  const farben = () => { const nah = form != null ? Z.kat.form(form).farben.map((c) => Z.kat.farbNachId.get(c)).filter((c) => c !== undefined) : null; fr.replaceChildren(farbreihe(f, (i) => { f = i; farben(); zeige(); }, nah && nah.length ? [...new Set([f, ...nah])] : null)); };
  const zeige = () => liste.replaceChildren(...Z.kat.suche(feld.value, 40).map((k) => el('button', { type: 'button', class: 'teil', 'aria-pressed': String(k.i === form), onclick: () => { form = k.i; ok.disabled = false; farben(); zeige(); } }, teilbild(k.i, f), el('p', {}, k.name, el('small', {}, k.id)), k.i === form ? '✓' : ''))); feld.addEventListener('input', zeige); farben(); zeige();
  dialog(el('h2', {}, titel), feld, liste, fr, mitZahl ? el('label', {}, 'Anzahl', zahl) : null, el('div', { class: 'reihe', stil: 'margin:16px 0 0' }, ok, el('button', { onclick: zu }, 'Abbrechen'))); feld.focus();
}
let setIndex = null; const setPakete = new Map();
export async function setliste() { if (!setIndex) { const r = await fetch('daten/sets/index.json').catch(() => null); if (!r || !r.ok) throw new Error('In dieser Fassung sind keine Setlisten eingebaut.'); setIndex = (await r.json()).sets; } return setIndex; }
/** Stückliste eines Sets als [{form,farbe,n}]. */
export async function setteile(nummer) {
  const n = nummer.trim(), l = await setliste(), s = l.find((x) => x[0] === n) || l.find((x) => x[0] === n + '-1'); if (!s) return null; let h = 0; for (const c of s[0]) h += c.charCodeAt(0); h = (h * 7) % 64;
  if (!setPakete.has(h)) setPakete.set(h, await (await fetch('daten/sets/' + h + '.json')).json()); const d = setPakete.get(h)[s[0]], t = []; for (let i = 0; i < d.length; i += 3) t.push({ form: d[i], farbe: d[i + 1], n: d[i + 2] }); return { nr: s[0], name: s[1], jahr: s[2], n: s[3], unbekannt: s[4], teile: t };
}
export async function speichereDatei(name, text, typ) {
  if (window.Geraet?.speichere) { window.gespeichert = (r) => melde(r === 'ja' ? 'Gespeichert.' : 'Speichern hat nicht geklappt.'); window.Geraet.speichere(name, text); return; }
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: typ })), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
