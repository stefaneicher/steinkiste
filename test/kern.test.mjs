import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Katalog } from '../web/kern/katalog.js';
import { Bestand, alsCSV, ausCSV } from '../web/kern/bestand.js';
import { verstehe } from '../web/kern/wunsch.js';
import { ARTEN } from '../web/kern/modelle.js';
import { plane } from '../web/kern/bau.js';
import { formAusEntwurf } from '../web/kern/entwurf.js';
import { einfarbig, stuecke, verschmelze, Erkenner, lichtkarte, bestaetigt } from '../web/kern/erkennung.js';
import { findeA4, massstab, umkehr, mal, abb, homographie, grau, unruhe, blick } from '../web/kern/bild.js';
import { merkmale, abgleich, wiedererkennen, schluesselbilder } from '../web/kern/video.js';
import { Verfolger, Schau } from '../web/kern/live.js';
const kat = new Katalog(JSON.parse(readFileSync(new URL('../web/daten/katalog.json', import.meta.url))));
const farbe = (n) => kat.farben.find((f) => f.name === n).i;
const zufall = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const nah = (a, b, e, was) => assert.ok(Math.abs(a - b) <= e, `${was}: ${a} statt ${b}`);

test('Wünsche verstehen', () => {
  const w = (t) => { const v = verstehe(t, ARTEN, kat); return [v.art, v.cm, v.farbregel, v.ohne.length]; };
  assert.deepEqual(w('Bau mir ein Flugzeug, etwa 20 cm lang, Farbe egal'), ['flugzeug', 20, 'egal', 0]);
  assert.deepEqual(w('ein rotes Schiff ohne Schwarz'), ['boot', null, farbe('Rot'), 1]);
  assert.equal(w('einen halben Meter langen Drachen')[0], 'dino');
  assert.equal(w('Mach einen blauen Lastwagen')[2], farbe('Blau'));
  assert.equal(w('eine Waschmaschine')[0], null);
});
test('Bestand: buchen, reservieren, rückgängig, CSV hin und zurück', () => {
  const b = new Bestand(), k = kat.suche('3001', 5)[0].i, r = farbe('Rot'); b.buche([{ form: k, farbe: r, n: 5 }], 'Test'); assert.equal(b.anzahl(k, r), 5);
  const m = b.baue('Turm', [[k, r, 3]], null); assert.equal(b.frei()[k + '|' + r], 2); b.zerlege(m.id); assert.equal(b.frei()[k + '|' + r], 5);
  b.buche([{ form: k, farbe: r, n: -5 }], 'Weg'); assert.equal(b.summe(), 0); b.zurueck(); assert.equal(b.anzahl(k, r), 5);
  const z = ausCSV(alsCSV(b, kat), kat); assert.equal(z.unbekannt.length, 0); assert.deepEqual(z.liste.map((t) => [t.form, t.farbe, t.n]), [[k, r, 5]]);
  assert.equal(new Bestand(JSON.parse(JSON.stringify(b.daten()))).summe(), 5); assert.ok(ausCSV('Hallo', kat).fehler);
});
test('Freier Entwurf: lose Stücke fallen weg, Unsinn wird abgelehnt', () => {
  const k = (x0, x1, y0, y1, z0, h, zone = 'haupt') => ({ x0, x1, y0, y1, z0, h, zone }), f = formAusEntwurf({ kaesten: [k(0, 7, 0, 3, 0, 6), k(20, 21, 0, 1, 0, 3), k(2, 3, 1, 2, 3, 3, 'leer')] });
  assert.equal(f.m.size, 8 * 4 * 6 - 12); const frei = {}; for (const b of kat.bau) frei[b.i + '|' + farbe('Rot')] = 40; const p = plane(f, kat, frei); assert.equal(p.nFehlt, 0); assert.equal(p.gruppen, 1);
  assert.throws(() => formAusEntwurf({ kaesten: [] })); assert.throws(() => formAusEntwurf({ kaesten: [{ x0: 'a', zone: 'haupt' }] }));
});
test('Finder-Karte: der Weg zur Mitte trennt gleichfarbige Nachbarn und verbindet verdeckte Teile', () => {
  const w = 60, h = 40, neu = () => ({ F: new Float32Array(w * h), K: new Float32Array(w * h), M: new Float32Array(2 * w * h) }), male = (k, x0, x1, y0, y1, mx, my) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x; k.F[i] = k.K[i] = 0.9; k.M[i] = mx; k.M[w * h + i] = my; } };
  const a = neu(); male(a, 5, 25, 10, 20, 15, 15); male(a, 25, 45, 10, 20, 35, 15); assert.equal(stuecke(a.F, a.K, w, h, 1.25, a.M).length, 2); // liegen Kante an Kante
  const b = neu(); male(b, 5, 45, 15, 23, 25, 19); male(b, 22, 28, 4, 34, 25.5, 19); assert.equal(stuecke(b.F, b.K, w, h, 1.25, b.M).length, 1); // fast gleiche Mitte: ein Teil
  const c = neu(); male(c, 2, 18, 15, 23, 25, 19); male(c, 32, 48, 15, 23, 25, 19); male(c, 21, 29, 4, 34, 25, 30); const s = stuecke(c.F, c.K, w, h, 1.25, c.M); assert.equal(s.length, 2); assert.ok(s.some((r) => r.x0 === 2 && r.x1 === 47)); // langes Teil unter einem anderen
});
test('Blickwinkel aus der Lage des Bildes', () => {
  const bild = { w: 1500, h: 2000 }, f = 0.78 * 2000, von = (cam, neig) => { // Kamera über dem Punkt cam in mm, um neig nach oben (−y) geschwenkt
    const c = Math.cos(neig), s = Math.sin(neig), ab = (x, y) => { const X = x - cam[0], Y = y - cam[1], Z = cam[2], v = Y * c + Z * s, t = Z * c - Y * s; return [750 + (f * X) / t, 1000 + (f * v) / t]; };
    const mm = [[0, 0], [210, 0], [210, 297], [0, 297]]; return homographie(mm.map(([x, y]) => ab(x, y)), mm); };
  for (const [cam, n] of [[[100, 150, 500], 0], [[60, 420, 600], 0.4], [[-80, 300, 450], -0.2]]) { const b = blick(bild, von(cam, n)); for (const [x, y] of [[0, 0], [150, 40], [100, 300]]) { const [sx, sy] = b(x, y); nah(sx, (x - cam[0]) / cam[2], 0.02, 'Blick x'); nah(sy, (y - cam[1]) / cam[2], 0.02, 'Blick y'); } }
  const o = blick(bild, [0.25, 0, 0, 0, 0.25, 0, 0, 0, 1]); nah(o(187.5, 250)[0], 0, 1e-6, 'Mitte'); nah(o(187.5 + 390, 250)[0], 0.95, 0.06, 'Rand');
});
test('Gleiches Teil aus zwei Bildern zählt einmal', () => {
  const r = (x, y, v) => ({ x, y, w: 16, h: 16, lk: new Float32Array([v]), lf: new Float32Array([v]), sichten: 1 }), a = verschmelze([], [[r(0, 0, 1), r(30, 0, 1)], [r(1, 1, 3), r(31, 1, 3), r(60, 0, 1)]]);
  assert.equal(a.length, 3); assert.equal(a[0].sichten, 2); assert.equal(a[0].lk[0], 2);
});
/** Holzartiger Boden mit bunten Flecken und A4-Blatt, in mm; dann aus einer Kameralage gesehen. */
function boden() { const z = zufall(5), fl = Array.from({ length: 260 }, () => [z() * 1100 - 250, z() * 700 - 200, 4 + z() * 14, 4 + z() * 8, z() * 6.3, z() * 200, z() * 200, z() * 200]).filter(([x, y]) => x < -25 || x > 235 || y < -25 || y > 322).map(([a, b, u, v, t, r, g, q]) => [a, b, u, v, Math.cos(t), Math.sin(t), [r, g, q]]), netz = new Map(); // Teile nach 40-mm-Feldern
  for (const f of fl) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = (Math.floor(f[0] / 40) + i) * 1000 + Math.floor(f[1] / 40) + j; if (!netz.has(k)) netz.set(k, []); netz.get(k).push(f); }
  return (x, y) => { if (x >= 0 && x <= 210 && y >= 0 && y <= 297) return [240, 240, 236]; for (const [a, b, u, v, c, s, f] of netz.get(Math.floor(x / 40) * 1000 + Math.floor(y / 40)) || []) { const p = c * (x - a) + s * (y - b), o = c * (y - b) - s * (x - a); if (Math.abs(p) < u && Math.abs(o) < v) return f; } const k = 12 * Math.sin(y / 9 + 2 * Math.sin(x / 60)); return [150 + k, 112 + k, 74 + k]; }; }
function kamera(szene, H, w, h) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = abb(H, x + 0.5, y + 0.5), c = szene(u, v), k = (y * w + x) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255; } return { w, h, d }; }
const lage = (cx, cy, b, t, neig) => { const c = Math.cos(t), s = Math.sin(t), p = [[-1, -0.75, 1 + neig], [1, -0.75, 1 + neig], [1, 0.75, 1 - neig], [-1, 0.75, 1 - neig]].map(([x, y, f]) => [cx + b * f * (c * x - s * y), cy + b * f * (s * x + c * y)]); return homographie([[0, 0], [640, 0], [640, 480], [0, 480]], p); };
test('A4-Blatt gibt den richtigen Massstab, auch schräg', () => {
  const s = boden(); for (const [t, n] of [[0, 0], [0.3, 0.12], [-0.5, 0.08]]) { const H = lage(130, 150, 280, t, n), e = findeA4(kamera(s, H, 640, 480)); assert.ok(e, 'Blatt gefunden'); const A = massstab(e);
    const p = [[100, 100], [500, 380], [320, 60]].map(([x, y]) => [abb(H, x, y), abb(A, x, y)]); for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) { const a = Math.hypot(p[i][0][0] - p[j][0][0], p[i][0][1] - p[j][0][1]), b = Math.hypot(p[i][1][0] - p[j][1][0], p[i][1][1] - p[j][1][1]); nah(b / a, 1, 0.025, 'Länge'); } }
});
test('Video: Lage bleibt über einen Schwenk vom Blatt weg erhalten', () => {
  const s = boden(), z = zufall(3); let vor = null, H = null, e = null, L = null;
  for (let i = 0; i < 12; i++) { const W = lage(130 + i * 32, 150 + 12 * Math.sin(i), 240, 0.05 * Math.sin(i / 2), 0.05), M = merkmale(grau(kamera(s, W, 640, 480))); if (!vor) H = W; else { const a = abgleich(M, vor, 170, null, z); assert.ok(a, 'Bild ' + i + ' verfolgt'); H = mal(H, a.H).map((v, _, q) => v / q[8]); } vor = M; L = W; }
  e = [[40, 40], [600, 40], [320, 240], [600, 440]].map(([x, y]) => { const a = abb(L, x, y), b = abb(H, x, y); return Math.hypot(a[0] - b[0], a[1] - b[1]); }); assert.ok(Math.max(...e) < 6, 'Abweichung nach 35 cm: ' + e.map((v) => v.toFixed(1)));
});
test('Live: Lage erst nach zwei Bildern mit Blatt, danach auch ohne Blatt, und Wiederfinden nach Verlust', () => {
  const s = boden(), V = new Verfolger(zufall(4)), W = (i) => lage(130 + i * 30, 150, 240, 0.03 * i, 0.05), bild = (i) => kamera(s, W(i), 640, 480); assert.equal(V.schritt(bild(0)).H, null, 'ein Bild genügt nicht');
  const dist = (H, i) => { const [a, b] = [[60, 60], [560, 400]].map(([x, y]) => abb(H, x, y)), [c, d] = [[60, 60], [560, 400]].map(([x, y]) => abb(W(i), x, y)); return Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.hypot(c[0] - d[0], c[1] - d[1]); };
  let r; for (let i = 0; i < 9; i++) { r = V.schritt(bild(i)); assert.ok(r.H, 'Bild ' + i); assert.ok(Math.abs(dist(r.H, i) - 1) < 0.02, 'Massstab ' + dist(r.H, i)); } assert.ok(!r.blatt);
  const leer = { w: 640, h: 480, d: new Uint8ClampedArray(640 * 480 * 4).fill(90) }; for (let i = 0; i < 6; i++) r = V.schritt(leer); assert.equal(r.H, null); assert.ok(r.verloren);
  for (let i = 0; i < 8 && !r.H; i++) r = V.schritt(bild(7)); assert.ok(r.H, 'Stelle wiedererkannt'); assert.ok(Math.abs(dist(r.H, 7) - 1) < 0.03);
});
test('Video: gedrehte Stelle wird wiedererkannt, fremde nicht', () => {
  const s = boden(), z = zufall(9), M = (x, y, t) => merkmale(grau(kamera(s, lage(x, y, 200, t, 0.03), 640, 480))), a = M(420, 150, 0), r = wiedererkennen(M(440, 170, 2.4), a, z); assert.ok(r && r.drin >= 14, 'wiedererkannt');
  const p = abb(mal(lage(420, 150, 200, 0, 0.03), r.H), 320, 240), q = abb(lage(440, 170, 200, 2.4, 0.03), 320, 240); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 4, 'Lage'); const f = wiedererkennen(M(420, -900, 0.4), a, z); assert.ok(!f || f.drin < 14, 'fremde Stelle');
});
test('Video: Stück vor dem Blatt wird nachträglich vermessen', () => {
  const s = boden(), V = new Verfolger(zufall(6), { flaechen: true }), W = (i) => lage(570 - i * 40, 150, 270, 0.02 * i, 0.04); let T = null, erste = null;
  for (let i = 0; i < 12; i++) { const r = V.schritt(kamera(s, W(i), 640, 480)); erste ||= r.roh; for (const e of r.ereignisse) T = e.T; } assert.ok(T, 'Blatt gefunden');
  const H = mal(T, erste), l = (H) => { const a = abb(H, 60, 60), b = abb(H, 560, 400); return Math.hypot(a[0] - b[0], a[1] - b[1]); }; nah(l(H) / l(W(0)), 1, 0.04, 'Massstab im ersten Bild');
});
test('Blatt mit Blaustich zählt, eine Platte mit Noppen nicht', () => {
  const s = boden(), H = lage(130, 150, 280, 0.2, 0.05), blau = kamera((x, y) => (x >= 0 && x <= 210 && y >= 0 && y <= 297 ? [159, 190, 228] : s(x, y)), H, 640, 480), e = findeA4(blau); assert.ok(e, 'gefunden'); assert.ok(unruhe(blau, e) < 0.02);
  const platte = kamera((x, y) => (x >= 0 && x <= 210 && y >= 0 && y <= 297 ? (Math.hypot((x % 8) - 4, (y % 8) - 4) < 2.5 ? [190, 190, 195] : [150, 150, 155]) : s(x, y)), H, 640, 480); assert.ok(unruhe(platte, e) > 0.05);
});
test('Leere Stelle am Blattrand ist kein Teil, ein Stein auf dem Blatt schon', () => {
  const s = boden(), H = lage(130, 150, 280, 0.2, 0.05), blatt = { x0: -6, y0: -6, x1: 216, y1: 303 }, bild = kamera((x, y) => (Math.hypot(x - 105, y - 150) < 8 ? [200, 30, 30] : x >= 0 && x <= 210 && y >= 0 && y <= 297 ? [235, 235, 235] : s(x, y)), H, 640, 480), Hi = umkehr(massstab(findeA4(bild)));
  const leer = (x, y, w, h) => einfarbig(bild, Hi, { x, y, w, h }, blatt, [1, 1, 1]);
  assert.ok(leer(5, 100, 35, 72), 'ragt über den Rand'); assert.ok(leer(60, 60, 30, 30)); assert.ok(!leer(105, 150, 18, 18), 'Stein');
});
test('Video: einmaliger Fund an oft gesehener Stelle fällt weg', () => {
  const S = Array.from({ length: 6 }, () => ({ bild: { w: 640, h: 480 }, H: [0.5, 0, 0, 0, 0.5, 0, 0, 0, 1] })), r = (x, sichten, w = 16) => ({ x, y: 100, w, h: w, sichten });
  assert.deepEqual(bestaetigt([r(60, 5), r(120, 1), r(200, 4, 24), r(204, 2, 12)], S).map((q) => q.x), [60, 200]);
});
test('Live: gesuchtes Teil wird markiert, weggenommenes verschwindet', async () => {
  const lk = (i) => { const l = new Float32Array(1002); l[i] = 12; return l; }, lf = (i) => { const l = new Float32Array(kat.farben.length); l[i] = 12; return l; }; let da = [{ x: 300, y: 100, f: 3 }, { x: 360, y: 150, f: 7 }];
  const erk = new Erkenner(null, null, null, kat); erk.finde = async () => ({ stuecke: da.map((t) => ({ x: t.x, y: t.y, w: 16, h: 16, f: t.f, rand: false })) }); erk.benenne = async (b, H, l) => { for (const q of l) { q.lk = lk(q.f); q.lf = lf(1); q.sichten = 1; } };
  const S = new Schau(erk), bild = { w: 640, h: 480 }, H = [0.5, 0, 180, 0, 0.5, 10, 0, 0, 1], g = [1, 1, 1]; S.suche([{ form: 7, farbe: 1, n: 1 }]);
  let t = await S.schau(bild, H, g); assert.equal(t.length, 2); assert.deepEqual(t.filter((x) => x.treffer?.sicher).map((x) => x.form), [7]);
  da = [da[0]]; await S.schau(bild, H, g); t = await S.schau(bild, H, g); assert.equal(t.length, 1); assert.equal(t[0].form, 3);
});

test('Licht: Schatten auf dem Boden wird örtlich ausgeglichen', () => {
  const w = 400, h = 400, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = x < 200 ? 120 : 150, k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const karte = { F: new Float32Array(w * h), w, h, x0: 0, y0: 0, z: 1 }, l = lichtkarte({ w, h, d }, [1, 0, 0, 0, 1, 0, 0, 0, 1], karte, { x0: 40, y0: 100, x1: 120, y1: 220 });
  assert.ok(l(60, 300).every((v) => Math.abs(v - 1) < 0.02)); assert.ok(l(330, 200).every((v) => v < 0.88 && v > 0.8));
});

test('Zerlegtes Teil: als Ganzes erkannt zählt es einmal, eine Gruppe bleibt getrennt', async () => {
  const e = new Erkenner(null, null, null, kat), t = () => [10, 22, 34].map((x) => ({ x, y: 10, w: 10, h: 8, mm2: 70, p: 1, rand: false, haufen: 0 }));
  e.benenne = async (b, H, l) => { for (const r of l) { r.lk = new Float32Array(1002); r.lf = new Float32Array(48); r.lk[e.gruppe ? 1000 : 5] = 20; r.lf[0] = 9; } return l; };
  const eins = await e.fuege(null, null, t(), [1, 1, 1]); assert.equal(eins.length, 1); assert.equal(eins[0].w, 34);
  e.gruppe = true; assert.equal((await e.fuege(null, null, t(), [1, 1, 1])).length, 3);
  assert.equal(verschmelze([], [t(), eins]).length, 1);
});

test('Video: ausgewählte Bilder zeigen zusammen den ganzen Boden, unscharfe fallen weg', () => {
  const L = Array.from({ length: 41 }, (_, i) => ({ i, H: [1, 0, i * 20, 0, 1, 0, 0, 0, 1], bild: { w: 400, h: 225 }, weite: 400, schaerfe: i % 2 ? 10 : 100 })), s = schluesselbilder(L, 12);
  assert.ok(s.length <= 12 && s.length >= 3); assert.equal(s[0].i, 0); assert.equal(s[s.length - 1].i, 40); assert.ok(s.every((l) => l.schaerfe === 100));
  for (let k = 1; k < s.length; k++) assert.ok(s[k].i - s[k - 1].i < 20, 'keine Lücke');
});
test('Massstab ohne Blatt: einige Teile überstimmen die Ausreisser', async () => {
  const { stimmen, UNTEN, STUFE, STUFEN, MINDEST } = await import('../web/kern/massnetz.js');
  const teil = (mm, px, g = 1) => ({ px, g, p: Array.from({ length: STUFEN }, (_, i) => Math.exp(-0.5 * ((i - (Math.log(mm) - UNTEN) / STUFE) / 1.2) ** 2) / 3) });
  const gut = [12, 18, 25, 33, 40, 65].map((mm) => teil(mm, mm * 4.2)), s = stimmen([...gut, teil(20, 38, 0.6), teil(60, 90, 0.6), teil(15, 150, 0.6)]); assert.ok(Math.abs(s.massstab / 4.2 - 1) < 0.03, 'Massstab ' + s.massstab); assert.ok(s.guete > MINDEST);
  const streu = stimmen([1.4, 2, 2.9, 4.1, 5.8, 8.3].map((m) => teil(25, 25 * m))); assert.ok(streu.guete < s.guete / 2, 'widersprüchliche Stimmen sind unsicher');
});

test('Einstufung: sicher, bitte prüfen, unklar', async () => {
  const { sicher, unklar } = await import('../web/kern/erkennung.js'), d = (p, pFarbe = 0.9) => ({ vorschlaege: [{ form: 1, p }], pFarbe });
  assert.ok(sicher(d(0.8)) && !unklar(d(0.8))); assert.ok(!sicher(d(0.8, 0.5)) && !unklar(d(0.8, 0.5))); assert.ok(!sicher(d(0.5)) && !unklar(d(0.5))); assert.ok(!sicher(d(0.39)) && unklar(d(0.39)));
  assert.equal(unklar(d(0.5)), false); assert.equal(unklar({ ...d(0.5), einzeln: true }), true); assert.equal(unklar({ ...d(0.65), einzeln: true }), false);
});

test('Pakete rechnen nebeneinander, werden aber der Reihe nach verarbeitet', async () => {
  const { pakete } = await import(new URL('../web/kern/erkennung.js', import.meta.url));
  for (const breite of [undefined, 1, 3]) {
    const aus = []; let offen = 0, hoechst = 0;
    await pakete(9, breite, async (i) => { hoechst = Math.max(hoechst, ++offen); await new Promise((g) => setTimeout(g, (9 - i) * 2)); offen--; return i * i; }, (i, r) => aus.push([i, r]));
    assert.deepEqual(aus, Array.from({ length: 9 }, (_, i) => [i, i * i])); assert.equal(hoechst > 1, breite === 3);
  }
  await assert.rejects(pakete(5, 3, async (i) => { if (i === 2) throw new Error('kaputt'); }, () => {}), /kaputt/);
});

test('Zwei Blicke: gleiche Rahmen werden ein Fund, einzelne bleiben, störende fallen weg', async () => {
  const { verbinde } = await import('../web/kern/erkennung.js'), r = (x, guete, l, w = 20) => ({ x, y: 0, w, h: 20, guete, lk: [l, 0], lf: [l] });
  const o = verbinde([r(0, 0.8, 1), r(100, 0.7, 5)], [r(1, 0.9, 3), r(106, 0.9, 9), r(200, 0.6, 7)]);
  assert.deepEqual(o.map((q) => [q.x, !!q.einzeln]), [[1, false], [100, true], [200, true]]); assert.deepEqual(o[0].lk, [2, 0]); assert.deepEqual(o[0].lf, [2]); // 106 deckt 100 zur Hälfte: weder dasselbe Teil noch ein neues
});
