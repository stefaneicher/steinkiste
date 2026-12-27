/** Erfassen: Bild oder Video wählen, auswerten, unsichere Teile bestätigen, in die Kiste buchen. */
import { sicher, unklar, AUS } from '../kern/erkennung.js';
import { $, el, Z, rechne, brichAb, melde, dialog, zu, teilbild, flaeche, farbreihe, teilwahl, sichere, setteile } from './hilf.js';
import { live } from './live.js';
const teile = ['start', 'lauf', 'ecken', 'ergebnis']; let E = null, laufnr = 0;
const zeige = (was) => { for (const t of teile) $('e-' + t).hidden = t !== was; if (was === 'start') zeichneStart(); window.scrollTo(0, 0); };
const lauf = (text, wert) => { $('e-was').textContent = text; if (wert != null) $('e-balken').value = wert; };

async function bildAusDatei(datei, max = 4096) {
  const b = await createImageBitmap(datei, { imageOrientation: 'from-image' }), f = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * f); c.height = Math.round(b.height * f); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close?.(); const d = g.getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, d: d.data };
}
export async function verarbeite(dateien) {
  dateien = [...dateien]; if (!dateien.length) return; const n = ++laufnr; zeige('lauf'); lauf('Bilder öffnen', 0); $('e-dazu').textContent = 'Beim ersten Mal lädt die Erkennung etwa 25 MB.';
  try {
    const vid = dateien.find((d) => d.type.startsWith('video/')), t = performance.now(); let r;
    if (vid) r = await verarbeiteVideo(vid, n); else { const bilder = []; for (const d of dateien.slice(0, 12)) bilder.push(await bildAusDatei(d)); r = await rechne('foto', { bilder }, lauf); while (r.ohneBlatt && n === laufnr) { const ecken = r.ecken || []; for (const i of r.ohneBlatt) { const e = await frageEcken(bilder[i]); if (!e) { zeige('start'); return; } ecken[i] = e; } zeige('lauf'); r = await rechne('foto', { bilder, ecken }, lauf); } }
    if (n !== laufnr || !r) return; if (!r.teile) { zeige('start'); melde('In diesem Video war nichts zu erkennen.'); return; }
    if (r.geschaetzt) r.warnung = 'Ohne A4-Blatt habe ich Grösse und Licht aus den Teilen geschätzt. Mit Blatt wird es genauer. Teile, die übereinander liegen, erkenne ich oft nicht.';
    E = { ...r, ms: performance.now() - t, set: null }; for (const x of E.teile) stand(x); zeigeErgebnis();
  } catch (e) { if (n !== laufnr) return; zeige('start'); if (e.message !== 'abgebrochen') melde(/decode|InvalidState|source image/i.test(e.message + e.name) ? 'Diese Datei lässt sich nicht öffnen. Versuch JPEG, PNG oder MP4.' : 'Das hat nicht geklappt: ' + e.message); }
}
function stand(x) { x.form = x.vorschlaege[0].form; x.farbeWahl = x.farbe; x.art = x.gruppe > 0.5 ? 'gruppe' : sicher(x) ? 'sicher' : unklar(x) ? 'unklar' : 'offen'; }

async function verarbeiteVideo(datei, n) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(datei);
  try {
    await new Promise((g, s) => { v.onloadeddata = g; v.onerror = () => s(new Error('Dieses Video lässt sich hier nicht abspielen.')); });
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await new Promise((g) => { v.onseeked = g; setTimeout(g, 3000); }); }
    const D = Math.min(v.duration, 180), dt = Math.max(0.2, D / 260), f = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * f); c.height = Math.round(v.videoHeight * f); const g = c.getContext('2d', { willReadFrequently: true });
    await rechne('videostart');
    const bild = async (t) => {
      await new Promise((ok) => { let e = false; const f = () => { if (!e) { e = true; ok(); } }; v.onseeked = f; setTimeout(f, 2500); v.currentTime = t; });
      g.drawImage(v, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height); return rechne('videobild', { bild: { w: c.width, h: c.height, d: d.data }, t }, null, [d.data.buffer]);
    };
    for (let t = 0.05, gut = false; t < D; t += dt) {
      if (n !== laufnr) return null; let r = await bild(t); lauf('Video ansehen', t / D);
      if (r.riss && gut) for (let i = 1; i <= 3; i++) { if (n !== laufnr) return null; r = await bild(t - dt + (dt * i) / 3); } // schnelle Bewegung: ein Stück zurück und dichter hinsehen
      gut = !r.riss;
    }
    let r = await rechne('videoende', {}, lauf); if (r.ohneBlatt) { const e = await frageEcken(r.bild); if (!e) return null; zeige('lauf'); r = await rechne('videoende', { ecken: e }, lauf); }
    if (r.luecken?.length) { const z = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; r.warnung = `Nicht ausgewertet: ${r.luecken.slice(0, 3).map(([a, b]) => z(a) + '–' + z(b)).join(', ')}${r.luecken.length > 3 ? ' und weitere' : ''}. Dort fehlt der Massstab, weil die Kamera zu schnell war oder kein Blatt in der Nähe lag. Leg das Blatt dazu und film diese Stellen einzeln.`; } return r;
  } finally { URL.revokeObjectURL(v.src); }
}

/** Vier Ecken von Hand setzen. */
function frageEcken(bild) {
  zeige('ecken'); const c = $('e-eckbild'), q = document.createElement('canvas'), k = Math.min(1, 1400 / Math.max(bild.w, bild.h)); q.width = bild.w; q.height = bild.h; q.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bild.d), bild.w, bild.h), 0, 0); c.width = bild.w * k; c.height = bild.h * k; const g = c.getContext('2d'), P = [[0.35, 0.35], [0.65, 0.35], [0.65, 0.68], [0.35, 0.68]].map(([x, y]) => [x * bild.w, y * bild.h]); let zieh = -1;
  const mal = () => { g.drawImage(q, 0, 0, c.width, c.height); g.lineWidth = 3; g.strokeStyle = '#ffcf1a'; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * k, p[1] * k)); g.closePath(); g.stroke(); const R = (c.width / c.clientWidth) * 15; for (const p of P) { g.beginPath(); g.arc(p[0] * k, p[1] * k, R, 0, 7); g.fillStyle = '#ffcf1acc'; g.fill(); g.strokeStyle = '#17150f'; g.stroke(); g.beginPath(); g.arc(p[0] * k, p[1] * k, 3, 0, 7); g.fillStyle = '#17150f'; g.fill(); } }; mal();
  const ort = (e) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * bild.w, ((e.clientY - r.top) / r.height) * bild.h]; };
  c.onpointerdown = (e) => { const o = ort(e); let b = 1e18; P.forEach((p, i) => { const d = (p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2; if (d < b) { b = d; zieh = i; } }); c.setPointerCapture(e.pointerId); }; c.onpointermove = (e) => { if (zieh >= 0) { P[zieh] = ort(e); mal(); } }; c.onpointerup = c.onpointercancel = () => { zieh = -1; };
  return new Promise((gut) => { $('e-eckok').onclick = () => gut(P.map((p) => [...p])); $('e-ecknein').onclick = () => gut(null); });
}

const F = { sicher: '#1fae5a', offen: '#ffb300', gruppe: '#e0007a', unklar: '#8f8a7c' };
function zeichneKarte(aktiv) {
  const c = $('e-karte'), k = E.karte; if (!E.flaeche) { E.flaeche = document.createElement('canvas'); E.flaeche.width = k.w; E.flaeche.height = k.h; E.flaeche.getContext('2d').putImageData(new ImageData(k.d, k.w, k.h), 0, 0); }
  c.width = k.w; c.height = k.h; const g = c.getContext('2d'); g.drawImage(E.flaeche, 0, 0); const lw = Math.max(2, k.w / 420);
  for (const t of E.teile) { if (t.art === 'weg') continue; const an = t === aktiv || (Array.isArray(aktiv) && aktiv.includes(t)); g.lineWidth = an ? lw * 2.4 : lw; g.strokeStyle = F[t.art]; const x = (t.x - k.x0 - t.w / 2 - 2) * k.p, y = (t.y - k.y0 - t.h / 2 - 2) * k.p; g.strokeRect(x, y, (t.w + 4) * k.p, (t.h + 4) * k.p); if (an) { g.fillStyle = '#ffcf1a44'; g.fillRect(x, y, (t.w + 4) * k.p, (t.h + 4) * k.p); } }
}
const fotobild = (t) => { const c = el('canvas', { width: AUS, height: AUS, role: 'img', 'aria-label': 'Ausschnitt aus deinem Bild' }); c.getContext('2d').putImageData(new ImageData(t.bild, AUS, AUS), 0, 0); return c; };
function frage(t) {
  const f = $('e-frage'); f.replaceChildren(); if (!t) return; let wahl = t.form, farbe = t.farbeWahl; const offen = E.teile.filter((x) => x.art === 'offen').length;
  const neu = () => {
    const top = t.vorschlaege.slice(0, 4), l = top.some((v) => v.form === wahl) ? top : [{ form: wahl }, ...top.slice(0, 3)];
    f.replaceChildren(el('div', { class: 'frage' }, fotobild(t), el('div', {}, el('h2', {}, t.art === 'gruppe' ? 'Mehrere Teile zusammen' : 'Was ist das?'), el('p', {}, t.art === 'gruppe' ? 'Das sieht zusammengesteckt aus. Trenn es und mach noch ein Foto, oder wähle das Teil selbst.' : t.art === 'offen' ? (offen === 1 ? 'Noch 1 Teil zu prüfen.' : `Noch ${offen} Teile zu prüfen.`) : t.art === 'unklar' ? 'Das erkenne ich nicht. Es zählt erst mit, wenn du es bestimmst.' : 'Stimmt etwas nicht? Wähle es hier richtig.'))),
      el('div', { class: 'wahl' }, l.map((v) => el('button', { 'aria-pressed': String(v.form === wahl), onclick: () => { wahl = v.form; neu(); } }, teilbild(v.form, farbe), Z.kat.form(v.form).name))),
      farbreihe(farbe, (i) => { farbe = i; neu(); }, farbwahl(t, wahl, farbe)),
      el('div', { class: 'reihe', stil: 'margin:16px 0 0' }, el('button', { class: 'haupt', onclick: () => { t.form = wahl; t.farbeWahl = farbe; t.art = 'sicher'; t.vonHand = true; weiter(); } }, 'Stimmt'), el('button', { onclick: () => teilwahl('Welches Teil ist es?', (a, b) => { wahl = a; farbe = b; neu(); }, { farbe }) }, 'Anderes Teil'), el('button', { onclick: () => { t.art = 'weg'; weiter(); } }, 'Kein Teil'), t.art !== 'gruppe' ? el('button', { onclick: () => { t.art = 'gruppe'; weiter(); } }, 'Sind mehrere') : null));
  }; neu(); zeichneKarte(t);
}
const farbwahl = (t, form, farbe) => { const l = Z.kat.form(form).farben.map((c) => Z.kat.farbNachId.get(c)).filter((c) => c !== undefined), rgb = (i) => [0, 2, 4].map((k) => parseInt(Z.kat.farbe(i).rgb.slice(k, k + 2), 16)), a = rgb(t.farbe), d = (i) => Math.hypot(...rgb(i).map((v, j) => v - a[j])); return [...new Set([farbe, t.farbe, ...l.sort((x, y) => d(x) - d(y))])].slice(0, 12); };
/** Klare Fälle zuerst: so ist mit wenig Antippen am meisten geprüft. */
const naechste = () => E.teile.filter((t) => t.art === 'offen').sort((a, b) => b.vorschlaege[0].p * b.pFarbe - a.vorschlaege[0].p * a.pFarbe)[0];
/** Unsichere Teile mit derselben Vermutung kommen zusammen in eine Frage, die grösste Gruppe zuerst. */
function gleiche() {
  const m = new Map(); for (const t of E.teile) if (t.art === 'offen' && !t.einzeln) { const k = t.form + '|' + t.farbeWahl; if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
  const g = [...m.values()].sort((a, b) => b.length - a.length)[0]; return g?.length > 1 ? g.sort((a, b) => b.vorschlaege[0].p - a.vorschlaege[0].p).slice(0, 12) : null;
}
function frageGleiche(l) {
  const { form, farbeWahl } = l[0], an = new Set(l), offen = E.teile.filter((x) => x.art === 'offen').length, ja = el('button', { class: 'haupt' });
  const neu = () => { ja.textContent = an.size === l.length ? `Alle ${l.length} stimmen` : an.size ? `${an.size} von ${l.length} stimmen` : 'Keines stimmt'; zeichneKarte([...an]); };
  ja.onclick = () => { for (const t of l) if (an.has(t)) { t.art = 'sicher'; t.vonHand = true; } else t.einzeln = true; weiter(); if (an.size) melde(an.size === 1 ? '1 Teil bestätigt.' : `${an.size} Teile bestätigt.`, 'Rückgängig', () => { for (const t of l) { if (an.has(t)) { t.art = 'offen'; t.vonHand = false; } t.einzeln = false; } if (E) weiter(); }); };
  $('e-frage').replaceChildren(el('div', { class: 'frage' }, teilbild(form, farbeWahl), el('div', {}, el('h2', {}, 'Sind das alles gleiche Teile?'), el('p', {}, `${Z.kat.form(form).name}, ${Z.kat.farbe(farbeWahl).name}. Tippe weg, was nicht passt.`), el('p', {}, `Noch ${offen} Teile zu prüfen.`))),
    el('div', { class: 'gleiche' }, l.map((t, i) => { const b = el('button', { 'aria-pressed': 'true', 'aria-label': `Teil ${i + 1} passt`, onclick: () => { if (!an.delete(t)) an.add(t); b.setAttribute('aria-pressed', String(an.has(t))); neu(); } }, fotobild(t)); return b; })),
    el('div', { class: 'reihe', stil: 'margin:16px 0 0' }, ja, el('button', { onclick: () => { for (const t of l) t.einzeln = true; weiter(); } }, 'Einzeln prüfen'))); neu();
}
function fragen() { const g = gleiche(); if (g) return frageGleiche(g); const n = naechste(); if (n) return frage(n); const u = E.teile.filter((t) => t.art === 'unklar').sort((a, b) => b.vorschlaege[0].p - a.vorschlaege[0].p);
  if (u.length && E.unklare) return frage(u[0]); frage(null); zeichneKarte();
  if (u.length) $('e-frage').replaceChildren(el('h2', {}, u.length === 1 ? '1 Stück ist unklar' : `${u.length} Stücke sind unklar`), el('p', {}, 'Sie sind verdeckt, unscharf oder gar kein Teil und zählen nicht mit. Leg die gezählten Teile weg, verteil den Rest und mach noch ein Foto.'), el('div', { class: 'reihe' }, el('button', { onclick: () => { E.unklare = true; fragen(); } }, 'Trotzdem einzeln prüfen')));
}
function weiter() { liste(); fragen(); }
function zaehlung() { const m = new Map(); for (const t of E.teile) if (t.art === 'sicher' || t.art === 'offen') { const k = t.form + '|' + t.farbeWahl; if (!m.has(k)) m.set(k, { form: t.form, farbe: t.farbeWahl, n: 0, t: [] }); const e = m.get(k); e.n++; e.t.push(t); } return [...m.values()].sort((a, b) => b.n - a.n || a.form - b.form); }
function liste() {
  const z = zaehlung(), n = z.reduce((s, t) => s + t.n, 0), g = E.teile.filter((t) => t.art === 'gruppe').length, u = E.teile.filter((t) => t.art === 'unklar').length, o = E.teile.filter((t) => t.art === 'offen').length;
  $('e-titel').textContent = n === 1 ? '1 Teil gefunden' : `${n} Teile gefunden`; $('e-info').textContent = [o ? `${o} davon bitte prüfen.` : 'Alles geprüft.', g ? (g === 1 ? '1 Stück ist zusammengesteckt und zählt nicht mit.' : `${g} Stücke sind zusammengesteckt und zählen nicht mit.`) : '', u ? (u === 1 ? '1 Stück ist unklar und zählt nicht mit.' : `${u} Stücke sind unklar und zählen nicht mit.`) : '', E.warnung || '', 'Tippe im Bild auf ein Teil, um es zu ändern.'].filter(Boolean).join(' ');
  $('e-listentitel').textContent = n ? 'Stückliste' : ''; $('e-liste').replaceChildren(...z.map((t) => el('button', { class: 'teil', onclick: () => { frage(t.t[0]); $('e-frage').scrollIntoView({ block: 'nearest' }); } }, teilbild(t.form, t.farbe), el('p', {}, Z.kat.form(t.form).name, el('small', {}, Z.kat.farbe(t.farbe).name + (t.t.some((x) => x.art === 'offen') ? ', unsicher' : ''))), el('div', { class: 'menge' }, el('b', {}, t.n + ' ×')))));
  $('e-buchen').textContent = n === 1 ? '1 Teil in die Kiste legen' : `${n} Teile in die Kiste legen`; $('e-buchen').disabled = $('e-ersetzen').disabled = !n;
}
function zeigeErgebnis() { zeige('ergebnis'); $('e-setinfo').textContent = ''; liste(); fragen(); if (!E.teile.length) { $('e-info').textContent = 'Ich habe keine Teile gefunden. Geh näher heran und sorge für gutes Licht.'; } }
function buche(ersetzen) {
  const l = zaehlung().map(({ form, farbe, n }) => ({ form, farbe, n })); if (ersetzen) { const alt = Z.bestand.liste().map((t) => ({ ...t, n: -t.n })), m = new Map(); for (const t of [...alt, ...l]) { const k = t.form + '|' + t.farbe; m.set(k, { ...t, n: (m.get(k)?.n || 0) + t.n }); } Z.bestand.buche([...m.values()].filter((t) => t.n), 'Neu gezählt'); } else Z.bestand.buche(l, 'Erfasst');
  sichere(); E = null; zeige('start'); window.dispatchEvent(new Event('bestand')); location.hash = 'kiste'; melde('In der Kiste.', 'Rückgängig', () => { Z.bestand.zurueck(); sichere(); window.dispatchEvent(new Event('bestand')); });
}

/** Startbild: Boden, Blatt und gezeichnete Teile. */
export function zeichneStart() {
  const c = $('e-bild'); if (!c.clientWidth || !Z.kat) return; const [g, W, H] = flaeche(c); let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = '#d9b98c'; g.fillRect(0, 0, W, H); for (let y = 0, i = 0; y < H; y += H / 6, i++) { g.fillStyle = ['#d3b081', '#ddbf94', '#cfa977'][i % 3]; g.fillRect(0, y, W, H / 6 - 1); g.strokeStyle = '#b08a5a55'; g.lineWidth = 1; for (let k = 0; k < 5; k++) { const v = y + r() * H / 6; g.beginPath(); g.moveTo(0, v); g.bezierCurveTo(W * 0.3, v + r() * 8 - 4, W * 0.7, v + r() * 8 - 4, W, v); g.stroke(); } g.fillStyle = '#a07c4e'; g.fillRect(r() * W, y, 1.5, H / 6); }
  const bw = Math.min(W * 0.24, H * 0.48), bh = bw * 1.414; g.save(); g.translate(W * 0.76, H * 0.55); g.rotate(0.09); g.fillStyle = '#0003'; g.fillRect(-bw / 2 + 4, -bh / 2 + 5, bw, bh); g.fillStyle = '#fbfbf8'; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.fillStyle = '#8a867a'; g.font = '500 15px Rubik,sans-serif'; g.textAlign = 'center'; g.fillText('A4', 0, 5); g.restore();
  const farben = ['Rot', 'Blau', 'Gelb', 'Weiss', 'Grün', 'Schwarz', 'Orange', 'Hellgrau', 'Azurblau'].map((n) => Z.kat.farben.find((f) => f.name === n).i), P = []; for (let v = 0; v < 700 && P.length < 34; v++) { const q = 30 + r() * 28, x = q * 0.6 + r() * (W - q * 1.2), y = q * 0.6 + r() * (H - q * 1.2); if (Math.abs(x - W * 0.76) < bw / 2 + q * 0.7 && Math.abs(y - H * 0.55) < bh / 2 + q * 0.7) continue; if (P.some((p) => Math.hypot(p.x - x, p.y - y) < (p.q + q) * 0.55)) continue; P.push({ x, y, q, form: Math.floor(r() * r() * 190), f: farben[Math.floor(r() * farben.length)], d: r() * 6.28 }); }
  const mal = () => { for (const p of P) { g.save(); g.translate(p.x, p.y); g.fillStyle = '#0000002e'; g.beginPath(); g.ellipse(p.q * 0.08, p.q * 0.2, p.q * 0.5, p.q * 0.26, 0, 0, 7); g.fill(); g.rotate(Math.sin(p.d) * 0.35); g.drawImage(p.c, -p.q / 2, -p.q / 2, p.q, p.q); g.restore(); } }; for (const p of P) p.c = teilbild(p.form, p.f); setTimeout(mal, 60); if (!zeichneStart.da) { zeichneStart.da = true; setTimeout(zeichneStart, 700); }
}
export function start() {
  for (const id of ['e-kamera', 'e-video', 'e-datei']) $(id).addEventListener('change', (e) => { const f = [...e.target.files]; e.target.value = ''; verarbeite(f); });
  $('e-live').onclick = () => live({ fertig: (r) => { E = { ...r, ms: 0, set: null }; for (const x of E.teile) stand(x); zeigeErgebnis(); } });
  $('e-beispiel').onclick = async () => { try { const r = await fetch('daten/beispiel.jpg'); if (!r.ok) throw 0; verarbeite([new File([await r.blob()], 'beispiel.jpg', { type: 'image/jpeg' })]); } catch { melde('Das Beispielbild fehlt in dieser Fassung.'); } };
  $('e-abbruch').onclick = () => { laufnr++; brichAb(); zeige('start'); };
  const karte = $('e-karte'), knopf = $('e-bereich'), ort = (e) => { const r = karte.getBoundingClientRect(), k = E.karte; return [((e.clientX - r.left) / r.width) * k.w / k.p + k.x0, ((e.clientY - r.top) / r.height) * k.h / k.p + k.y0]; }; let von = null, gezogen = false;
  const bereich = (an) => { knopf.setAttribute('aria-pressed', String(an)); knopf.textContent = an ? 'Zieh im Bild einen Rahmen' : 'Bereich weglassen'; karte.style.touchAction = an ? 'none' : ''; von = null; };
  knopf.onclick = () => bereich(knopf.getAttribute('aria-pressed') !== 'true');
  karte.onpointerdown = (e) => { gezogen = false; if (knopf.getAttribute('aria-pressed') === 'true') { von = ort(e); karte.setPointerCapture(e.pointerId); } };
  karte.onpointermove = (e) => { if (!von) return; const b = ort(e), k = E.karte, g = karte.getContext('2d'); zeichneKarte(); g.fillStyle = '#c81d1355'; g.strokeStyle = '#c81d13'; g.lineWidth = Math.max(2, k.w / 300); const q = [(von[0] - k.x0) * k.p, (von[1] - k.y0) * k.p, (b[0] - von[0]) * k.p, (b[1] - von[1]) * k.p]; g.fillRect(...q); g.strokeRect(...q); };
  karte.onpointercancel = () => { von = null; zeichneKarte(); };
  karte.onpointerup = (e) => {
    if (!von) return; const a = von, b = ort(e); von = null; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 8) return; gezogen = true; const drin = E.teile.filter((t) => t.art !== 'weg' && t.x > Math.min(a[0], b[0]) && t.x < Math.max(a[0], b[0]) && t.y > Math.min(a[1], b[1]) && t.y < Math.max(a[1], b[1])), alt = drin.map((t) => [t, t.art]); bereich(false);
    for (const t of drin) t.art = 'weg'; weiter(); if (drin.length) melde(drin.length === 1 ? '1 Stück weggelassen.' : `${drin.length} Stücke weggelassen.`, 'Rückgängig', () => { for (const [t, art] of alt) t.art = art; if (E) weiter(); });
  };
  karte.onclick = (e) => { if (gezogen || knopf.getAttribute('aria-pressed') === 'true') { gezogen = false; return; } const [x, y] = ort(e), t = E.teile.filter((q) => q.art !== 'weg' && Math.abs(q.x - x) < q.w / 2 + 5 && Math.abs(q.y - y) < q.h / 2 + 5).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (t) { frage(t); $('e-frage').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
  $('e-setok').onclick = async () => { const i = $('e-setinfo'); try { const s = await setteile($('e-set').value); if (!s) { i.textContent = 'Dieses Set kenne ich nicht.'; return; } i.textContent = `${s.name} (${s.jahr})`; const r = await rechne('neudeuten', { setTeile: s.teile.map((t) => [t.form + '|' + t.farbe, t.n]) }); const alt = new Map(E.teile.filter((t) => t.vonHand || t.art === 'weg').map((t) => [t.i, t])); E.teile = r.teile.map((t) => { if (alt.has(t.i)) return alt.get(t.i); stand(t); return t; }); weiter(); } catch (e) { i.textContent = e.message; } };
  $('e-buchen').onclick = () => { const o = E.teile.filter((t) => t.art === 'offen').length; if (!o) return buche(false); dialog(el('h2', {}, `${o} Teile sind noch unsicher`), el('p', {}, 'Du kannst sie jetzt prüfen oder mit dem besten Vorschlag übernehmen.'), el('div', { class: 'reihe' }, el('button', { class: 'haupt', onclick: () => { zu(); weiter(); } }, 'Prüfen'), el('button', { onclick: () => { zu(); buche(false); } }, 'Trotzdem übernehmen'))); };
  $('e-ersetzen').onclick = () => { if (!Z.bestand.summe()) return buche(true); dialog(el('h2', {}, 'Kiste ersetzen?'), el('p', {}, `Bisher sind ${Z.bestand.summe()} Teile drin. Danach gilt nur noch diese Zählung. Du kannst es rückgängig machen.`), el('div', { class: 'reihe' }, el('button', { class: 'haupt', onclick: () => { zu(); buche(true); } }, 'Ersetzen'), el('button', { onclick: zu }, 'Abbrechen'))); };
  $('e-verwerfen').onclick = () => { E = null; zeige('start'); };
  addEventListener('resize', () => { if (!$('e-start').hidden && !$('s-erfassen').hidden) zeichneStart(); });
}
