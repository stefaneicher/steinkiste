/** Bauen: Wunsch verstehen, Plan rechnen, Schritt für Schritt zeigen. */
import { $, el, Z, rechne, melde, dialog, zu, teilbild, flaeche, sichere, sichereEinst } from './hilf.js';
import { live } from './live.js';
import { ARTEN, art } from '../kern/modelle.js';
import { verstehe } from '../kern/wunsch.js';
import { ohneStein } from '../kern/bau.js';
import { zeichnePlan } from '../kern/zeichnen.js';
import { entwirf } from './ki.js';
import { beispielkiste } from './kiste.js';
const W = { id: 'flugzeug', cm: 18, farbregel: 'egal', ohne: [], seed: 7, entwurf: null, sperren: [] }; let P = null, dreh = 2, treffer = null, marke = null, lauf = 0, probe = false;
const frei = () => { let f = Z.bestand.frei(); probe = !Z.kat.bau.some((b) => Z.kat.farben.some((c) => f[b.i + '|' + c.i])); if (probe) { f = {}; for (const t of beispielkiste()) f[t.form + '|' + t.farbe] = t.n; } for (const b of W.sperren) f = ohneStein(f, b); return f; };
const opt = () => ({ farbregel: W.farbregel, ohne: W.ohne, seed: W.seed });
function regler() {
  const a = art(W.id); $('b-cm').min = a.min; $('b-cm').max = a.max; W.cm = Math.max(a.min, Math.min(a.max, Math.round(W.cm))); $('b-cm').value = W.cm; $('b-cmtext').textContent = `etwa ${W.cm} cm ${a.mass === 2 ? 'hoch' : 'lang'}`;
  for (const b of $('b-arten').children) { const an = b.dataset.id === W.id && !W.entwurf, l = b.parentElement; if (an && b.getAttribute('aria-pressed') !== 'true' && l.scrollWidth > l.clientWidth) l.scrollTo({ left: b.offsetLeft - l.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); b.setAttribute('aria-pressed', String(an)); } $('b-farbe').value = String(W.farbregel); $('b-ki').hidden = !Z.einst.schluessel;
}
/** Text lesen und Regler danach stellen. Gibt false zurück, wenn keine Vorlage passt. */
function lies() {
  const t = $('b-wunsch').value.trim(), h = $('b-hinweis'); if (!t) { h.textContent = ''; return true; } const v = verstehe(t, ARTEN, Z.kat); if (v.cm) W.cm = v.cm; W.ohne = v.ohne; if (v.farbregel !== null) W.farbregel = v.farbregel; W.entwurf = null; W.sperren = [];
  if (v.art) { W.id = v.art; const a = art(v.art); h.textContent = v.cm && (v.cm > a.max || v.cm < a.min) ? `${a.name} geht von ${a.min} bis ${a.max} cm. Ich nehme den nächsten Wert.` : v.ohne.length ? 'Ohne ' + v.ohne.map((c) => Z.kat.farbe(c).name).join(', ') + '.' : ''; } else h.textContent = Z.einst.schluessel ? 'Dafür habe ich keine Vorlage. Claude kann es frei entwerfen.' : 'Dafür habe ich keine Vorlage. Wähle unten eine aus oder schalte freie Entwürfe in den Einstellungen ein.';
  regler(); return !!v.art;
}
async function los(auftrag) {
  const n = ++lauf; $('b-gebaut').disabled = true; $('b-plan').setAttribute('aria-busy', 'true'); $('b-urteil').textContent = 'Ich plane.'; $('b-detail').textContent = '';
  try { const p = await auftrag(); if (n !== lauf) return; P = p; P.name = W.entwurf?.name || art(W.id).name; marke = null; const s = $('b-schritt'); s.max = P.schritte; s.value = P.schritte; zeigePlan(); } catch (e) { if (n === lauf) { $('b-urteil').textContent = 'Das hat nicht geklappt.'; $('b-detail').textContent = e.message; } } finally { if (n === lauf) $('b-plan').removeAttribute('aria-busy'); }
}
export const plane = () => los(() => rechne('plane', { id: W.id, cm: W.cm, entwurf: W.entwurf, frei: frei(), opt: { ...opt(), ...(W.entwurf ? { palette: [[W.entwurf.farben?.haupt], [W.entwurf.farben?.zweit], [W.entwurf.farben?.akzent]], farbregel: W.farbregel === 'egal' ? 'auto' : W.farbregel, zeit: 6000 } : {}) } }));
const teileText = (n) => (n === 1 ? '1 Teil' : n + ' Teile');
function zeigePlan() {
  if (!P) return; const name = P.name, m = P.cm.map((v) => (Math.round(v * 10) / 10).toString()), s = +$('b-schritt').value, alle = s >= P.schritte;
  $('b-urteil').textContent = P.nFehlt ? `${name}: ${teileText(P.nFehlt)} fehl${P.nFehlt === 1 ? 't' : 'en'}` : `${name}: Deine Steine reichen`;
  $('b-detail').textContent = [`${teileText(P.n)}, ${m[0]} × ${m[1]} × ${m[2]} cm.`, P.nFehlt ? 'Fehlende sind rot umrandet. Versuch es kleiner oder mit anderer Farbwahl.' : '', P.gruppen > 1 ? 'Achtung: Der Plan hält an einer Stelle noch nicht zusammen.' : '', P.steht ? '' : 'Es braucht eine Stütze, der Schwerpunkt liegt ausserhalb.', probe ? 'Gerechnet mit der Beispielkiste, weil deine Kiste keine Grundsteine hat.' : ''].filter(Boolean).join(' ');
  bild(); $('b-schritttitel').textContent = `Schritt ${s} von ${P.schritte}`; const z = new Map(); for (const b of P.steine) if (b.s === s - 1) { const k = b.i + '|' + b.c + (b.fehlt ? '|f' : ''); z.set(k, { ...b, n: (z.get(k)?.n || 0) + 1 }); }
  $('b-teile').replaceChildren(...[...z.values()].sort((a, b) => b.a * b.b * b.h - a.a * a.b * a.h).map((b) => zeile(b, b.n))); if (P.steine.some((b) => b.s === s - 1 && b.lose)) $('b-teile').append(el('p', { class: 'leise' }, 'Einige Steine halten erst mit dem nächsten Schritt.'));
  const da = [...z.values()].filter((b) => !b.fehlt).map((b) => ({ form: b.i, farbe: b.c, n: b.n })); if (da.length && !probe) $('b-teile').append(el('button', { onclick: () => live({ gesucht: da }) }, 'Mit der Kamera suchen'));
  $('b-zur').disabled = s <= 1; $('b-vor').disabled = alle; $('b-gebaut').disabled = P.nFehlt > 0 || probe;
}
const zeile = (b, n) => el('div', { class: 'teil' }, teilbild(b.i, b.c), el('p', {}, Z.kat.form(b.i).name, el('small', {}, Z.kat.farbe(b.c).name + (b.fehlt ? ', fehlt' : ''))), el('div', { class: 'menge' }, el('b', {}, n + ' ×')));
function bild() { const c = $('b-bild'); if (!P || !c.clientWidth) return; const [g, w, h] = flaeche(c), dunkel = getComputedStyle(document.body).color.match(/\d+/g)[0] > 128, s = +$('b-schritt').value; treffer = zeichnePlan(g, w, h, P, Z.kat, { bis: s >= P.schritte ? Infinity : s, drehung: dreh, marke, grund: dunkel ? [33, 30, 21] : [246, 242, 230], rand: 26 }); }
const zuSchritt = (n) => { $('b-schritt').value = n; zeigePlan(); };
function fehltStein(b) {
  marke = b; bild(); const f = Z.kat.form(b.i).name + ' ' + Z.kat.farbe(b.c).name;
  const d = dialog(el('h2', {}, f), el('p', {}, b.fehlt ? 'Dieser Stein fehlt in deiner Kiste.' : 'Findest du ihn nicht? Dann plane ich ohne diesen Stein neu.'), el('div', { class: 'reihe' }, b.fehlt ? null : el('button', { class: 'haupt', onclick: () => { zu(); W.sperren.push(b); plane(); } }, 'Ohne ihn planen'), b.fehlt || probe ? null : el('button', { onclick: () => { zu(); Z.bestand.buche([{ form: b.i, farbe: b.c, n: -1 }], 'Stein verloren'); sichere(); window.dispatchEvent(new Event('bestand')); plane(); } }, 'Auch aus der Kiste nehmen'), el('button', { onclick: zu }, 'Schliessen'))); d.addEventListener('close', () => { marke = null; bild(); }, { once: true });
}
function modelle() {
  const m = Z.bestand.modelle; $('b-modelle').replaceChildren(...(m.length ? [el('h2', {}, 'Gebaute Modelle'), el('div', { class: 'liste gross' }, m.map((x) => el('div', { class: 'teil', stil: 'grid-template-columns:minmax(0,1fr) auto auto' }, el('p', {}, x.name, el('small', {}, `${x.teile.reduce((s, t) => s + t[2], 0)} Teile, ${new Date(x.zeit).toLocaleDateString('de-CH')}`)), el('button', { onclick: () => { lauf++; P = { ...x.plan, name: x.name }; probe = false; $('b-schritt').max = P.schritte; $('b-schritt').value = P.schritte; zeigePlan(); scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Plan'), el('button', { onclick: () => { Z.bestand.zerlege(x.id); sichere(); window.dispatchEvent(new Event('bestand')); melde('Die Teile sind wieder frei.', 'Rückgängig', () => { Z.bestand.modelle.push(x); sichere(); window.dispatchEvent(new Event('bestand')); }); } }, 'Zerlegt'))))] : []));
}
async function frei_entwurf() {
  const t = $('b-wunsch').value.trim(); if (!t) { $('b-wunsch').focus(); return melde('Schreib zuerst, was du bauen willst.'); } const cm = verstehe(t, ARTEN, Z.kat).cm || W.cm;
  await los(async () => { $('b-urteil').textContent = 'Claude entwirft.'; const e = await entwirf({ wunsch: t, cm: Math.min(48, cm), kat: Z.kat, frei: frei(), schluessel: Z.einst.schluessel, melde: (n) => { $('b-detail').textContent = `Der Entwurf entsteht, ${Math.round(n / 80)} Formen bis jetzt.`; } }); W.entwurf = e; W.sperren = []; $('b-detail').textContent = 'Ich prüfe, ob es mit deinen Steinen hält.'; return rechne('plane', { entwurf: e, frei: frei(), opt: { ...opt(), farbregel: W.farbregel === 'egal' ? 'auto' : W.farbregel, palette: [[e.farben.haupt], [e.farben.zweit], [e.farben.akzent]], zeit: 6000 } }); }); regler();
}
function einstellungen() {
  const f = el('input', { type: 'password', autocomplete: 'off', value: Z.einst.schluessel || '', id: 'ki-schluessel', placeholder: 'sk-ant-…' });
  dialog(el('h2', {}, 'Freie Entwürfe'), el('p', {}, 'Für Wünsche ohne Vorlage kann Claude die Form entwerfen. Dazu brauchst du einen eigenen API-Schlüssel von console.anthropic.com. Jede Anfrage kostet dort etwas.'), el('p', {}, 'Der Schlüssel wird nur auf diesem Gerät gespeichert. An Anthropic gehen dein Wunschtext und eine Zusammenfassung deiner Steine, keine Fotos.'), el('label', { for: 'ki-schluessel' }, 'API-Schlüssel'), f, el('div', { class: 'reihe', stil: 'margin-top:16px' }, el('button', { class: 'haupt', onclick: () => { const v = f.value.trim(); if (v) Z.einst.schluessel = v; else delete Z.einst.schluessel; sichereEinst(); zu(); regler(); } }, 'Speichern'), el('button', { onclick: () => { delete Z.einst.schluessel; sichereEinst(); zu(); regler(); } }, 'Schlüssel löschen'), el('button', { onclick: zu }, 'Abbrechen')));
}
function mikrofon() {
  const k = $('b-mikro'), an = (v) => k.setAttribute('aria-pressed', String(v)), text = (t) => { an(false); if (t) { $('b-wunsch').value = t; if (lies()) plane(); } }; const S = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (window.Geraet?.hoere) { window.gehoert = text; an(true); window.Geraet.hoere(); return; } if (!S) return melde('Spracheingabe geht in diesem Browser nicht. Benutze das Mikrofon deiner Tastatur.');
  const r = new S(); r.lang = 'de-CH'; r.interimResults = false; r.onresult = (e) => text(e.results[0][0].transcript); r.onend = () => an(false); r.onerror = (e) => { an(false); melde(e.error === 'not-allowed' ? 'Das Mikrofon ist nicht erlaubt.' : 'Ich habe nichts verstanden. Versuch es noch einmal.'); }; try { r.start(); an(true); } catch { an(false); }
}
let erst = true;
export function zeigeBauen() { regler(); modelle(); if (erst) { erst = false; plane(); } else zeigePlan(); }
export function start() {
  $('b-arten').replaceChildren(...ARTEN.map((a) => el('button', { type: 'button', 'data-id': a.id, onclick: () => { W.id = a.id; W.entwurf = null; W.sperren = []; $('b-wunsch').value = ''; $('b-hinweis').textContent = ''; W.ohne = []; regler(); plane(); } }, a.name)));
  $('b-farbe').replaceChildren(el('option', { value: 'egal' }, 'Farbe egal, bunt'), el('option', { value: 'auto' }, 'Passende Farben'), ...Z.kat.farben.filter((f) => !f.trans).slice(0, 24).map((f) => el('option', { value: f.i }, 'Vor allem ' + f.name)));
  $('b-farbe').onchange = (e) => { const v = e.target.value; W.farbregel = v === 'egal' || v === 'auto' ? v : +v; plane(); }; $('b-cm').oninput = (e) => { W.cm = +e.target.value; W.entwurf = null; regler(); }; $('b-cm').onchange = () => plane();
  $('b-form').onsubmit = (e) => { e.preventDefault(); const t = $('b-wunsch').value.trim(), kurz = t !== W.text; W.text = t; if (!kurz || lies()) { plane(); if (innerWidth <= 860) $('b-plan').scrollIntoView({ behavior: 'smooth' }); } };
  $('b-gross').onclick = () => { W.entwurf = null; los(async () => { const r = await rechne('groesstes', { id: W.id, frei: frei(), opt: opt() }, (t, w) => { $('b-detail').textContent = `${t}: ${Math.round(w * 100)} %`; }); W.cm = r.cm; regler(); return r.plan; }); };
  $('b-schritt').oninput = zeigePlan; $('b-vor').onclick = () => zuSchritt(Math.min(P.schritte, +$('b-schritt').value + 1)); $('b-zur').onclick = () => zuSchritt(Math.max(1, +$('b-schritt').value - 1)); $('b-dreh').onclick = () => { dreh = (dreh + 1) % 4; bild(); };
  $('b-bild').onclick = (e) => { const r = $('b-bild').getBoundingClientRect(), b = treffer?.(e.clientX - r.left, e.clientY - r.top); if (b) fehltStein(b); }; $('b-bild').onkeydown = (e) => { if (e.key === 'ArrowRight') $('b-vor').click(); if (e.key === 'ArrowLeft') $('b-zur').click(); };
  $('b-neu').onclick = () => { W.seed = (W.seed * 31 + 17) % 100003; plane(); }; $('b-mikro').onclick = mikrofon; $('b-einstellungen').onclick = einstellungen; $('b-ki').onclick = frei_entwurf;
  $('b-gebaut').onclick = () => { const t = Object.entries(P.teile).map(([k, n]) => [...k.split('|').map(Number), n]), name = P.name; const m = Z.bestand.baue(name, t, { steine: P.steine, schritte: P.schritte, n: P.n, nFehlt: 0, gruppen: P.gruppen, cm: P.cm, steht: P.steht }); sichere(); window.dispatchEvent(new Event('bestand')); melde('Schön! Diese Teile sind jetzt reserviert.', 'Rückgängig', () => { Z.bestand.zerlege(m.id); sichere(); window.dispatchEvent(new Event('bestand')); }); };
  $('b-stueck').onclick = () => { if (!P) return; const z = [...Object.entries(P.teile).map(([k, n]) => [k, n, false]), ...Object.entries(P.fehlt).map(([k, n]) => [k, n, true])].sort((a, b) => a[2] - b[2] || b[1] - a[1]); dialog(el('h2', {}, `Stückliste: ${teileText(P.n)}`), el('div', { class: 'liste' }, z.map(([k, n, f]) => { const [i, c] = k.split('|').map(Number); return zeile({ i, c, fehlt: f }, n); })), el('button', { onclick: zu }, 'Schliessen')); };
  window.addEventListener('bestand', modelle); addEventListener('resize', () => { if (!$('s-bauen').hidden) bild(); }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', bild);
}
