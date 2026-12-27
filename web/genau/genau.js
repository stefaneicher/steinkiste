import { Katalog } from '../kern/katalog.js';
import { Dreher } from './dreh.js';
const $ = (i) => document.getElementById(i), el = (n, a = {}, ...k) => { const e = document.createElement(n); for (const [x, v] of Object.entries(a)) if (x.startsWith('on')) e.addEventListener(x.slice(2), v); else if (x === 'stil') e.style.cssText = v; else if (v != null && v !== false) e.setAttribute(x, v === true ? '' : v); for (const q of k.flat()) if (q != null) e.append(q); return e; };
const hole = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); }), [D, roh] = await Promise.all([hole('daten.json'), hole('../daten/katalog.json')]), kat = new Katalog(roh);
const pz = (v, n = 0) => (100 * v).toFixed(n).replace('.', ',') + ' %', name = (i) => kat.form(i).name, farbe = (i) => kat.farbe(i).name;
const bildchen = (i, g = 72) => el('div', { class: 'b', 'aria-hidden': 'true', stil: `background-position:${-(i % 40) * g}px ${-Math.floor(i / 40) * g}px` }), fleck = (i) => el('span', { class: 'fl', 'aria-hidden': 'true', stil: 'background:' + kat.farbe(i).hex });
const waehle = (box, b) => { for (const x of box.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); };

// ---------- Kopf ----------
for (const [t, v, u] of [['Form stimmt auf Anhieb', D.gesamt.form, 'häufige Teile zählen mehr'], ['Farbe stimmt', D.gesamt.farbe, 'aus 48 Farben'], ['Beides stimmt', D.gesamt.beide, 'die rote Marke zeigt das Ziel, 99 %']]) $('messer').append(el('div', {}, el('span', {}, t), el('b', {}, pz(v)), el('i', { 'aria-hidden': 'true' }, el('u', { stil: `width:${100 * v}%` })), el('p', {}, u)));
$('stand').textContent = `Gemessen am ${D.stand} an ${D.gesamt.n.toLocaleString('de-CH')} künstlichen Prüfbildern. Auf einem echten Handyfoto war es ähnlich: Die Form stimmte bei 15 von 20 Teilen, die Farbe bei 21 von 30.`;

// ---------- Kurve ----------
{
  const W = innerWidth < 640 ? 390 : 820, H = W < 500 ? 320 : 380, l = 58, r = 20, o = 18, u = 52, x = (v) => l + v * (W - l - r), y0 = 0.5, y = (v) => o + (1 - v) / (1 - y0) * (H - o - u), ns = 'http://www.w3.org/2000/svg', s = (n, a, t) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; }, g = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Linie: Anteil richtiger Antworten je nach Anteil der Teile ohne Nachfrage' });
  for (const v of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) g.append(s('line', { x1: l, x2: W - r, y1: y(v), y2: y(v), stroke: 'var(--line)' }), s('text', { x: l - 10, y: y(v) + 5, 'text-anchor': 'end', fill: 'var(--soft)' }, Math.round(v * 100) + ' %'));
  for (const v of [0, 0.25, 0.5, 0.75, 1]) g.append(s('text', { x: x(v), y: H - u + 24, 'text-anchor': v === 1 ? 'end' : 'middle', fill: 'var(--soft)' }, Math.round(v * 100) + ' %'));
  g.append(s('text', { x: (l + W - r) / 2, y: H - 6, 'text-anchor': 'middle', fill: 'var(--soft)' }, 'So viele Teile übernimmt sie, ohne zu fragen'), s('line', { x1: l, x2: W - r, y1: y(0.99), y2: y(0.99), stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), s('text', { x: W - r, y: y(0.99) + 20, 'text-anchor': 'end' }, 'Ziel 99 %'));
  const K = D.kurven, stil = [['var(--k1)', 2.5], ['var(--k2)', 2.5]]; K.forEach((k, i) => { g.append(s('path', { d: k.p.map((q, j) => (j ? 'L' : 'M') + x(q[0]).toFixed(1) + ' ' + y(Math.max(y0, q[1])).toFixed(1)).join(''), fill: 'none', stroke: stil[i][0], 'stroke-width': stil[i][1], 'stroke-linejoin': 'round' })); });
  const lot = s('line', { y1: o, y2: H - u, stroke: 'var(--ink)', 'stroke-width': 1, visibility: 'hidden' }), pt = K.map((_, i) => s('circle', { r: 5, fill: stil[i][0], stroke: 'var(--bg)', 'stroke-width': 2, visibility: 'hidden' })); g.append(lot, ...pt);
  const leg = el('p', { class: 'legende' }, K.map((k, i) => el('span', {}, el('i', { stil: `border:0;height:4px;width:22px;border-radius:2px;box-shadow:none;vertical-align:4px;background:${stil[i][0]}` }), k.name))), text = $('kurve-text');
  const bei = (v) => { v = Math.max(0.02, Math.min(1, v)); lot.setAttribute('visibility', 'visible'); lot.setAttribute('x1', x(v)); lot.setAttribute('x2', x(v)); const w = K.map((k, i) => { const q = k.p.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a)); pt[i].setAttribute('visibility', 'visible'); pt[i].setAttribute('cx', x(q[0])); pt[i].setAttribute('cy', y(Math.max(y0, q[1]))); return `${k.name}: ${pz(q[1])} richtig`; }); text.textContent = `Übernimmt sie ${pz(v)} der Teile ohne Frage, sind davon Form und Farbe richtig: ${w.join(', ')}.`; };
  const folge = (e) => { const b = g.getBoundingClientRect(); bei(((e.clientX - b.left) / b.width * W - l) / (W - l - r)); }; g.addEventListener('pointermove', folge); g.addEventListener('pointerdown', folge); $('kurve').append(leg, g); bei(0.5);
}
const balken = (l) => el('div', { class: 'balken' }, l.map(([t, v]) => el('div', {}, el('span', {}, t), el('i', { 'aria-hidden': 'true' }, el('b', { stil: `width:${100 * v}%` })), el('strong', {}, pz(v)))));
for (const [t, l] of D.umstand) $('umstand').append(el('div', {}, el('h4', {}, t), balken(l)));
for (const t of D.text.weg) $('weg-text').append(el('p', {}, t)); for (const [b, t] of D.text.schritte) $('schritte').append(el('li', {}, el('b', {}, b + ' '), t)); for (const t of D.text.messung) $('messung-text').append(el('p', {}, t)); $('film-text').textContent = D.text.film;

// ---------- Teile ----------
const T = D.teile.map((t, i) => ({ i, id: kat.form(i).id, n: t[0], form: t[1], fuenf: t[2], farbe: t[3], beide: t[4], sicher: t[5], sok: t[6], falsch: t[7], bsp: t[8] })), quote = (t) => (t.n ? t.form / t.n : -1);
const ART = [['Bricks Sloped', 'Schrägsteine'], ['Bricks Curved', 'Rundungen'], ['Bricks Special', 'Sondersteine'], ['Bricks Wedged', 'Keilsteine'], ['Bricks', 'Steine'], ['Plates', 'Platten'], ['Tiles', 'Fliesen'], ['Technic', 'Technic'], ['Wheels', 'Räder'], ['Minifig', 'Minifigur-Zubehör'], ['Bars', 'Stäbe und Zäune'], ['Hinges', 'Scharniere'], ['Windows', 'Fenster und Türen'], ['Plants', 'Pflanzen und Tiere']], art = (i) => (ART.find(([a]) => kat.form(i).kat.startsWith(a)) || [0, 'Übrige'])[1];
const arten = new Map(); for (const t of T) { t.art = art(t.i); arten.set(t.art, (arten.get(t.art) || 0) + 1); } for (const [a, n] of [...arten].sort((a, b) => b[1] - a[1])) $('f-art').append(el('option', { value: a }, `${a} (${n})`));
let liste = [], gezeigt = 0;
const zeigMehr = () => { const f = document.createDocumentFragment(); for (const t of liste.slice(gezeigt, gezeigt + 60)) f.append(el('li', {}, el('button', { type: 'button', onclick: () => oeffne(t.i) }, bildchen(t.i), el('span', {}, name(t.i)), t.n ? el('em', {}, pz(quote(t)), el('i', { 'aria-hidden': 'true' }, el('u', { stil: `width:${100 * quote(t)}%` }))) : el('span', { class: 'leise' }, 'nicht gelernt')))); $('gitter').append(f); gezeigt = Math.min(liste.length, gezeigt + 60); $('mehr').hidden = gezeigt >= liste.length; };
let sicht = 'bild';
/** Index: alle Teile nach Art, jede Zeile ein Teil */
function zeigIndex() {
  const g = new Map(); for (const t of liste) { if (!g.has(t.art)) g.set(t.art, []); g.get(t.art).push(t); } const G = [...g].sort((a, b) => b[1].length - a[1].length), folge = $('f-folge').value, nam = new Intl.Collator('de', { numeric: true });
  $('i-sprung').replaceChildren(...G.map(([a, l], j) => el('a', { href: '#i-' + j, onclick: (e) => { e.preventDefault(); $('i-' + j).scrollIntoView(); } }, `${a} (${l.length})`)));
  $('i-listen').replaceChildren(...G.map(([a, l], j) => el('section', { class: 'gruppe', id: 'i-' + j }, el('h3', {}, a), el('ul', { class: 'index' }, (folge === 'n' ? [...l].sort((x, y) => nam.compare(name(x.i), name(y.i))) : l).map((t) => el('li', {}, el('button', { type: 'button', onclick: () => oeffne(t.i) }, bildchen(t.i, 36), el('span', {}, name(t.i), el('small', {}, `Nr. ${t.id}, ${kat.form(t.i).masse.slice(0, 2).map((v) => Math.round(v)).join(' × ')} mm`)), el('em', {}, t.n ? pz(quote(t)) : 'nicht gelernt'))))))));
}
for (const b of $('f-sicht').children) b.addEventListener('click', () => { waehle($('f-sicht'), b); sicht = b.dataset.s; filtern(); });
const filtern = () => {
  const q = $('f-text').value.trim(), treffer = q ? new Set(kat.suche(q, 1000).map((k) => k.i)) : null, a = $('f-art').value, f = $('f-folge').value; liste = T.filter((t) => (!treffer || treffer.has(t.i)) && (!a || t.art === a)); if (f !== 'n') { liste = liste.filter((t) => t.n).sort((x, y) => (f === 'gut' ? quote(y) - quote(x) : quote(x) - quote(y)) || x.i - y.i); }
  const g = liste.filter((t) => t.n), s = g.reduce((v, t) => v + quote(t), 0) / (g.length || 1); $('f-zahl').textContent = liste.length ? `${liste.length} Teile. Im Schnitt stimmt die Form bei ${pz(s)}. ${g.filter((t) => quote(t) >= 0.95).length} Teile erreichen 95 % oder mehr.` : 'Nichts gefunden. Versuch es mit einer Grösse wie 2x4 oder einer Teilenummer.'; $('gitter').replaceChildren(); gezeigt = 0; const ix = sicht === 'index'; $('index').hidden = !ix; $('gitter').hidden = ix; if (ix) { $('mehr').hidden = true; zeigIndex(); } else zeigMehr();
};
for (const i of ['f-text', 'f-art', 'f-folge']) $(i).addEventListener('input', filtern); $('mehr').addEventListener('click', zeigMehr); filtern();

$('farben').append(...D.farben.map(([n, r], i) => ({ i, n, r })).sort((a, b) => b.r / b.n - a.r / a.n).map(({ i, n, r }) => el('li', {}, el('i', { 'aria-hidden': 'true', stil: 'background:' + kat.farbe(i).hex }), el('span', {}, farbe(i)), el('em', {}, pz(r / n)))));
$('fremd').append(...D.text.fremd.map((t) => el('li', {}, t)));

// ---------- Einzelnes Teil ----------
const dlg = $('dlg'); let dreher = null, offen = -1;
async function oeffne(i) {
  offen = i; const t = T[i], k = kat.form(i), F = t.bsp?.[0]?.[0] ?? kat.farbNachId.get(k.farben[0]) ?? 0; $('d-name').textContent = k.name; const w = $('d-werte'); w.replaceChildren(); const z = (a, b) => w.append(el('dt', {}, a), el('dd', {}, b));
  if (t.n) { z('Form auf Anhieb richtig', `${t.form} von ${t.n}`); z('Form unter den ersten fünf', `${t.fuenf} von ${t.n}`); z('Farbe richtig', `${t.farbe} von ${t.n}`); z('Form und Farbe richtig', `${t.beide} von ${t.n}`); z('War sicher, ohne Frage', `${t.sicher}, davon ${t.sok} richtig`); } else z('Prüfbilder', 'keine, zu gross');
  z('Teilenummer', k.id); z('Grösse', k.masse.map((v) => v.toLocaleString('de-CH')).join(' × ') + ' mm'); z('Häufigkeit', `Platz ${i + 1} von 1000`);
  $('d-falsch').replaceChildren(...(t.falsch?.length ? [el('h3', { class: 'abstand' }, 'Wird verwechselt mit'), ...t.falsch.map(([f, n]) => el('div', { class: 'paar' }, bildchen(f, 54), el('div', {}, name(f), el('small', {}, n === 1 ? 'einmal' : `${n}-mal`))))] : []));
  $('d-bsp').replaceChildren(...(t.bsp?.length ? [el('h3', { class: 'abstand' }, 'Prüfbilder und Antworten'), el('ul', { class: 'bsp' }, t.bsp.map(([fa, fo, p, fg], j) => el('li', {}, el('div', { role: 'img', 'aria-label': `Prüfbild ${j + 1}, ${farbe(fa)}`, stil: `background-image:url(b/${k.id}.webp);background-position:${j * 20}% 0` }), el('b', {}, fo === i ? (fg === fa ? '✓ richtig' : '✓ Form, ✗ Farbe') : '✗ Form' + (fg === fa ? ', ✓ Farbe' : ' und Farbe')), fo === i ? `${p} % sicher` : `sagt: ${fo >= 1000 ? 'mehrere Teile' : name(fo)}, ${p} %`, fg === fa ? null : el('span', {}, el('br'), fleck(fg), farbe(fg), ' statt ', farbe(fa)))))] : []));
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; history.replaceState(null, '', '#teil=' + k.id);
  const h = $('d-hinweis'), L = $('d-lage'); L.replaceChildren(); h.textContent = '3D-Form lädt …';
  try {
    dreher ||= new Dreher($('d-c')); dreher.setzeFarbe(kat.farbe(F).hex, kat.farbe(F).trans); const lagen = await dreher.form(`3d/${k.id}.bin`); if (!lagen) return; h.textContent = 'Ziehen dreht, zwei Finger vergrössern.';
    const kn = (text, f) => el('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => { waehle(L, e.currentTarget); f(); } }, text); L.append(kn('Aufrecht', () => { dreher.az = 0.6; dreher.ho = -0.95; dreher.setzeLage(-1); }), ...lagen.slice(0, 4).map((l, j) => kn(`Lage ${j + 1}, ${pz(l.w)}`, () => { dreher.setzeLage(j); dreher.vonOben(); }))); waehle(L, L.firstChild); if (lagen.length) h.textContent += ' «Lage» zeigt von oben, wie das Teil auf dem Boden liegen kann, mit geschätzter Häufigkeit.';
  } catch { if (offen === i) h.textContent = 'Die 3D-Ansicht läuft in diesem Browser nicht.'; }
}
$('d-zu').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); dlg.addEventListener('close', () => { offen = -1; history.replaceState(null, '', location.pathname + '#teile'); });
const ausAdresse = () => { const m = location.hash.match(/^#teil=(.+)$/), i = m && kat.nachId.get(decodeURIComponent(m[1])); if (i != null) oeffne(i); }; addEventListener('hashchange', ausAdresse); ausAdresse();

// ---------- Testfotos ----------
const KL = { r: 'Richtig', c: 'Farbe falsch', f: 'Form falsch', m: 'Übersehen', x: 'Kein Stein' }, an = new Set(Object.keys(KL)); let foto = 0;
const klasse = (f) => (f.fehlt ? 'm' : !f.w ? 'x' : f.v[0][0] !== f.w[0] ? 'f' : f.f !== f.w[1] ? 'c' : 'r'), zeile = (i, fa, klein) => el('div', { class: 'paar' }, bildchen(i, 54), el('div', {}, name(i), el('small', {}, fleck(fa), farbe(fa), klein || '')));
function erklaere(f) {
  const k = klasse(f), t = { r: 'Richtig erkannt', c: 'Form richtig, Farbe falsch', f: 'Form falsch', m: 'Übersehen', x: 'Kein Stein' }[k], o = [el('h3', {}, t)];
  if (!f.fehlt) o.push(el('p', { class: 'leise' }, 'Die App sagt'), f.g ? el('p', {}, 'Mehrere Teile zusammen') : zeile(f.v[0][0], f.f, `, Form ${f.v[0][1]} %, Farbe ${f.pf} %`), el('p', {}, f.s ? 'Sie war sicher und hätte nicht gefragt.' : 'Sie war unsicher und hätte nachgefragt.')); if (f.w && k !== 'r') o.push(el('p', { class: 'leise' }, 'Richtig ist'), zeile(f.w[0], f.w[1])); if (k === 'x') o.push(el('p', {}, 'Hier liegt etwas anderes, ein Schatten oder ein Stück eines Teils, das schon gezählt ist.')); $('foto-info').replaceChildren(...o);
}
const FO = await Promise.all(D.fotos.map((n) => hole(`foto/${n}.json`)));
function zeigFoto(j) {
  foto = j; const L = FO[j], z = {}; for (const f of L) z[klasse(f)] = (z[klasse(f)] || 0) + 1; waehle($('foto-wahl'), $('foto-wahl').children[j]);
  $('foto-art').replaceChildren(...Object.entries(KL).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': an.has(k), onclick: (e) => { an.has(k) ? an.delete(k) : an.add(k); e.currentTarget.setAttribute('aria-pressed', an.has(k)); for (const b of $('foto').querySelectorAll('button')) b.hidden = !an.has(b.dataset.k); } }, el('i', { class: k }), `${t}: ${z[k] || 0}`)));
  $('foto').replaceChildren(el('img', { src: `foto/${D.fotos[j]}.webp`, width: 1400, height: 1330, alt: `Künstliches Testfoto ${j + 1} mit Steinen und A4-Blatt` }), ...L.map((f) => { const k = klasse(f); return el('button', { type: 'button', class: k, 'data-k': k, hidden: !an.has(k), 'aria-pressed': 'false', 'aria-label': KL[k] + (f.w ? ': ' + name(f.w[0]) : ''), stil: `left:${100 * f.b[0]}%;top:${100 * f.b[1]}%;width:${100 * f.b[2]}%;height:${100 * f.b[3]}%`, onclick: (e) => { waehle($('foto'), e.currentTarget); erklaere(f); } }); }));
  const m = L.length - (z.x || 0); $('foto-info').replaceChildren(el('h3', {}, `Testfoto ${j + 1}`), el('p', {}, `${m} Teile liegen ganz im Bild. ${m - (z.m || 0)} hat die App gefunden, bei ${z.r || 0} stimmen Form und Farbe.`), el('p', { class: 'leise' }, 'Tipp auf einen Rahmen.'));
}
D.fotos.forEach((_, j) => $('foto-wahl').append(el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => zeigFoto(j) }, 'Foto ' + (j + 1)))); zeigFoto(0);

// ---------- Trainingsbilder des Finders ----------
const LT = { bild: 'Das sieht der Finder: ein Stück Boden von 20 auf 20 Zentimetern.', wahr: 'Jede Farbe ist ein Teil, Schwarz ist Boden. So lautet die Lösung, an der er übt.', sagt: 'Hell heisst: Hier liegt ein Teil. Weiss ist der Kern, der Teile voneinander trennt.' };
const zeigLern = (a) => { [...$('lern').children].forEach((i, j) => { i.src = `lern/${j}-${a}.webp`; }); $('lern-text').textContent = LT[a]; }; for (let j = 0; j < 6; j++) $('lern').append(el('img', { width: 480, height: 480, alt: `Trainingsbild ${j + 1}` })); zeigLern('bild');
for (const b of $('lern-wahl').children) b.addEventListener('click', () => { waehle($('lern-wahl'), b); zeigLern(b.dataset.a); });

// ---------- Video ----------
hole('film.json').then((V) => {
  const v = $('v'), c = $('v-c'), g = c.getContext('2d'), W = 1280, H = 720, FA = ['#3ddc84', '#ffcf1a', '#ff6a5c']; let alt = -1;
  const male = (t) => {
    const i = Math.min(V.bilder.length - 1, Math.max(0, Math.floor(t * V.fps + 0.01))); if (i === alt) return; alt = i; const [M, li] = V.bilder[i], L = V.listen[li], r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r); if (c.width !== w) { c.width = w; c.height = Math.round(w * H / W); } g.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); g.clearRect(0, 0, W, H);
    if (M) { const p = (x, y) => { const z = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / z, (M[3] * x + M[4] * y + M[5]) / z]; }; g.font = '500 17px Rubik,Arial,sans-serif'; g.lineJoin = 'round';
      for (const [x, y, w, h, f, , k] of L) { const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p(x + a * (w / 2 + 1.5), y + b * (h / 2 + 1.5))); if (E.every(([a, b]) => a < 0 || b < 0 || a > W || b > H)) continue; g.beginPath(); E.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.strokeStyle = '#17150f'; g.lineWidth = 6; g.stroke(); g.strokeStyle = FA[k]; g.lineWidth = 3; g.stroke();
        if (c.clientWidth > 600) { const X = Math.min(...E.map((q) => q[0])), Y = Math.min(...E.map((q) => q[1])) - 6, s = name(f), n = s.length > 22 ? s.slice(0, 21) + '…' : s; g.strokeStyle = '#17150fd0'; g.lineWidth = 5; g.strokeText(n, X, Y); g.fillStyle = '#fff'; g.fillText(n, X, Y); } } }
    const n = [0, 1, 2].map((k) => L.filter((q) => q[6] === k).length); $('v-z').textContent = `Nach ${t.toFixed(0)} Sekunden: ${L.length} erkannt, bei ${n[0]} stimmen Form und Farbe, bei ${n[1]} eines davon.`;
  };
  let zuletzt = null; const zeit = () => zuletzt ?? v.currentTime, neu = () => { alt = -1; male(zeit()); };
  // Rahmen gehören zum wirklich gezeigten Bild. Auf langsamen Geräten hinkt es hinter currentTime her.
  if (v.requestVideoFrameCallback) { const bild = (_, m) => { zuletzt = m.mediaTime; male(zuletzt); v.requestVideoFrameCallback(bild); }; v.requestVideoFrameCallback(bild); }
  else { const lauf = () => { male(v.currentTime); if (!v.paused) requestAnimationFrame(lauf); }; v.addEventListener('play', lauf); v.addEventListener('seeked', neu); }
  v.addEventListener('loadeddata', neu); new ResizeObserver(neu).observe(c);
});
