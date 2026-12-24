import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Katalog } from '../web/kern/katalog.js';
import { Bestand, alsCSV, ausCSV } from '../web/kern/bestand.js';
import { verstehe } from '../web/kern/wunsch.js';
import { ARTEN } from '../web/kern/modelle.js';
import { plane } from '../web/kern/bau.js';
import { formAusEntwurf } from '../web/kern/entwurf.js';
import { stuecke, verschmelze } from '../web/kern/erkennung.js';
import { findeA4, massstab, umkehr, mal, abb, homographie, grau } from '../web/kern/bild.js';
import { merkmale, abgleich } from '../web/kern/video.js';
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
test('Finder-Karte: berührende Teile werden getrennt', () => {
  const w = 60, h = 30, F = new Float32Array(w * h), K = new Float32Array(w * h); for (let y = 8; y < 22; y++) for (let x = 5; x < 55; x++) { F[y * w + x] = 0.9; if (y > 10 && y < 19 && ((x > 7 && x < 27) || (x > 32 && x < 52))) K[y * w + x] = 0.9; }
  const s = stuecke(F, K, w, h, 1.25); assert.equal(s.length, 2); nah(s[0].x1, 29, 2, 'Trennlinie');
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
