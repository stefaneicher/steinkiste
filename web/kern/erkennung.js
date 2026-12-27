/**
 * Erkennung: Finder (wo liegen Teile?) und Namensgeber (was ist es?).
 * Die ONNX-Laufzeit wird hineingereicht, damit derselbe Kern im Browser, in der App und in Tests läuft.
 */
import { abb, umkehr, entzerre, bereich, dichte, blick } from './bild.js';
export const FP = 1.6, FEIN = 2.4, AUS = 144, GRUPPE = 1000, LEER = 1001; const NEBEN = 0.4, RAHMEN = 0.1; // so viel klarer muss ein anderer Rahmen sein
/** Probe-Rahmen: Abstand und Grössen in mm, ab welcher Güte ein Fund seine Fläche erklärt, und wie gut ein neuer Rahmen sitzen muss. */
const PROBE = { schritt: 5, mm: [9, 16, 26], gut: 0.7, min: 0.7 };

const sig = (x) => 1 / (1 + Math.exp(-x));
/** Weiche Karte: Gauss-Filter in x und y */
function weich(V, w, h, s) {
  const R = Math.ceil(2.5 * s), kn = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / (2 * s * s))), T = new Float32Array(w * h), G = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = V[y * w + x]; if (v) for (let j = Math.max(-R, -x); j <= R && x + j < w; j++) T[y * w + x + j] += kn[j + R] * v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = T[y * w + x]; if (v) for (let j = Math.max(-R, -y); j <= R && y + j < h; j++) G[(y + j) * w + x] += kn[j + R] * v; }
  return G;
}
const deckung = (a, b) => { const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return x > 0 && y > 0 ? (x * y) / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - x * y) : 0; };
const kante = (r) => [r.x - r.w / 2, r.y - r.h / 2, r.x + r.w / 2, r.y + r.h / 2], GLEICH = 0.85; // so ähnliche Rahmen schaut kein Netz zweimal an
/** Rahmen je Stück, wie ihn das Netz schätzt: Mittel der mittleren Hälfte aller Punkte. */
function schaetzung(N, px, L, M, S, w, h) {
  const wh = w * h, je = new Map(N.map((s) => [s.i, []])), o = new Map(); for (const i of px) if (L[i] >= 0) je.get(L[i])?.push(i);
  for (const [i, p] of je) {
    if (p.length < 4) continue; const mitte = (f) => { const l = Float64Array.from(p, f).sort(), a = l.length >> 2, b = l.length - a; let q = 0; for (let k = a; k < b; k++) q += l[k]; return q / (b - a); };
    o.set(i, [mitte((k) => M[k] - S[k] / 2 + 0.5), mitte((k) => M[wh + k] - S[wh + k] / 2 + 0.5), mitte((k) => M[k] + S[k] / 2 - 0.5), mitte((k) => M[wh + k] + S[wh + k] / 2 - 0.5)]);
  }
  return o;
}
/**
 * Karte → einzelne Teile. F: Teil oder Boden, K: Teil ohne Naht, M: geschätzte Mitte des Teils (x, dann y, in Kartenpunkten).
 * Jeder Punkt stimmt für die Mitte seines Teils; wo viele Stimmen liegen, ist ein Teil. Das trennt gleichfarbige Nachbarn und hält Teile
 * zusammen, über denen ein anderes liegt. Die Werte sind an künstlichen Szenen abgestimmt (training/finder.py).
 */
export function stuecke(F, K, w, h, mmProPixel, M, S = null, { min = 1.5, r0 = 1.5, rf = 0.17, t0 = 3, tf = 0.4, schwelle = 0.3, rest = 0.25, rk = 0.03, e0 = 1, ef = 0.08, ff = 0.35, kern = 0.55, kmin = 5, halb = 0.7, mix = 0.5, klein = -1, gross = 0, gleich = 0.5 } = {}) {
  const wh = w * h, V = new Float32Array(wh), px = [];
  for (let i = 0; i < wh; i++) if (F[i] > schwelle) {
    px.push(i); const x = M[i], y = M[wh + i], a = Math.floor(x), b = Math.floor(y); if (!(a >= 0 && b >= 0 && a < w - 1 && b < h - 1)) continue;
    const u = x - a, v = y - b, g = 0.3 + 0.7 * K[i], k = b * w + a; V[k] += g * (1 - u) * (1 - v); V[k + 1] += g * u * (1 - v); V[k + w] += g * (1 - u) * v; V[k + w + 1] += g * u * v;
  }
  const G = weich(V, w, h, 1.2); let P = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, g = G[i]; if (g >= min && g >= G[i - 1] && g > G[i + 1] && g >= G[i - w] && g > G[i + w] && g >= G[i - w - 1] && g > G[i + w + 1] && g >= G[i - w + 1] && g > G[i + w - 1]) P.push([x, y]); }
  const L = new Int32Array(wh).fill(-1), weise = () => { // jeder Punkt zum Gipfel, der seiner Schätzung am nächsten liegt; weit weg von der Mitte ist sie ungenauer
    const Z = new Map(), S = (x, y) => ((x >> 4) + 1) * 4096 + (y >> 4) + 1; P.forEach((p, i) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = S(p[0], p[1]) + a * 4096 + b, l = Z.get(k); if (l) l.push(i); else Z.set(k, [i]); } });
    for (const i of px) { const X = M[i], Y = M[wh + i]; let b = 1, bi = -1; for (const j of Z.get(S(X, Y)) || []) { const p = P[j], d = Math.hypot(X - p[0], Y - p[1]) / (t0 + tf * Math.hypot((i % w) - p[0], ((i / w) | 0) - p[1])); if (d < b) { b = d; bi = j; } } L[i] = bi; }
  };
  const kaesten = () => { const N = P.map((_, i) => ({ i, n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1, p: 0 })); for (const i of px) if (L[i] >= 0) { const q = N[L[i]], x = i % w, y = (i / w) | 0; q.n++; q.p += F[i]; if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x; if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y; } return N; };
  weise(); // Nebengipfel nahe bei der Mitte eines grösseren Teils gehören zu diesem, ausser sie liegen sauber um ihre eigene Mitte
  { const gut = [], eigen = (q) => Math.hypot((q.x0 + q.x1) / 2 - P[q.i][0], (q.y0 + q.y1) / 2 - P[q.i][1]) < e0 + ef * Math.max(q.x1 - q.x0, q.y1 - q.y0) && q.n > ff * (q.x1 - q.x0 + 1) * (q.y1 - q.y0 + 1);
    for (const q of kaesten().filter((q) => q.n > 3).sort((a, b) => b.n - a.n)) if (!gut.some((a) => Math.hypot(P[q.i][0] - P[a.i][0], P[q.i][1] - P[a.i][1]) < r0 + (eigen(q) ? rk : rf) * Math.max(a.x1 - a.x0, a.y1 - a.y0))) gut.push(q); P = gut.map((q) => P[q.i]); weise(); }
  // Stücke, die eine Naht vom Rest ihres Teils trennt und die eher auf ihre eigene Mitte zeigen, sind eigene Teile
  { const C = new Int32Array(wh).fill(-1), St = [], n4 = (i, f) => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < wh - w) f(i + w); };
    for (const s of px) { if (C[s] >= 0 || L[s] < 0 || !(K[s] > kern)) continue; const q = [s], c = { l: L[s], q, x: 0, y: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 }; C[s] = St.length;
      for (let a = 0; a < q.length; a++) { const i = q[a], x = i % w, y = (i / w) | 0; c.x += M[i]; c.y += M[wh + i]; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; n4(i, (j) => { if (C[j] < 0 && K[j] > kern && L[j] === c.l) { C[j] = St.length; q.push(j); } }); } St.push(c); }
    const je = new Map(); St.forEach((c) => { if (c.q.length < kmin) return; if (!je.has(c.l)) je.set(c.l, []); je.get(c.l).push(c); }); const saat = [];
    for (const [l, cs] of je) { if (cs.length < 2) continue; cs.sort((a, b) => b.q.length - a.q.length); let ab = false;
      for (const c of cs.slice(1)) { const n = c.q.length, mx = (c.x0 + c.x1) / 2, my = (c.y0 + c.y1) / 2, vx = P[l][0] - mx, vy = P[l][1] - my, t = ((c.x / n - mx) * vx + (c.y / n - my) * vy) / (vx * vx + vy * vy + 1e-6); if (t < halb) { const k = P.length; P.push([mx, my]); for (const i of c.q) { L[i] = k; saat.push(i); } ab = true; } }
      if (ab) for (const c of cs) if (L[c.q[0]] === l) for (const i of c.q) saat.push(i); }
    const fest = new Uint8Array(wh), alt = L.slice(), da = new Set(saat.map((i) => L[i])); for (const i of saat) fest[i] = 1; // der Saum wächst von beiden Seiten zu
    for (let a = 0; a < saat.length; a++) { const i = saat[a]; n4(i, (j) => { if (!fest[j] && alt[j] >= 0 && da.has(alt[j])) { fest[j] = 1; L[j] = L[i]; saat.push(j); } }); } }
  const B = new Int32Array(wh).fill(-1), gr = [], mx = new Map(), n4 = (i, f) => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < wh - w) f(i + w); }; // kleine abgetrennte Fetzen weg
  for (const s of px) { if (L[s] < 0 || B[s] >= 0) continue; const q = [s], c = gr.length; B[s] = c; for (let a = 0; a < q.length; a++) n4(q[a], (j) => { if (B[j] < 0 && L[j] === L[s]) { B[j] = c; q.push(j); } }); gr.push(q.length); mx.set(L[s], Math.max(mx.get(L[s]) || 0, q.length)); }
  for (const i of px) if (L[i] >= 0 && gr[B[i]] < rest * mx.get(L[i])) L[i] = -1;
  if (S && gleich < 1) { // Bruchstücke, die denselben Rahmen für ihren halten, sind ein Teil
    const N = kaesten().filter((q) => q.n > 3).sort((a, b) => b.n - a.n), R = schaetzung(N, px, L, M, S, w, h), zu = new Map(), gut = [];
    for (const q of N) { const a = R.get(q.i); if (!a) continue; let b = null, bi = gleich; for (const o of gut) { const u = deckung(a, R.get(o.i)); if (u > bi) { bi = u; b = o; } } if (b) zu.set(q.i, b.i); else gut.push(q); }
    if (zu.size) for (const i of px) if (zu.has(L[i])) L[i] = zu.get(L[i]);
  }
  const w0 = Int32Array.from(P, (_, i) => i), wurzel = (i) => { while (w0[i] !== i) i = w0[i] = w0[w0[i]]; return i; }; // welche Stücke hängen zusammen?
  for (const i of px) if (L[i] >= 0) { if (i % w && L[i - 1] >= 0 && L[i - 1] !== L[i]) w0[wurzel(L[i - 1])] = wurzel(L[i]); if (i >= w && L[i - w] >= 0 && L[i - w] !== L[i]) w0[wurzel(L[i - w])] = wurzel(L[i]); }
  const kasten = kaesten(); if (S && mix) { const R = schaetzung(kasten, px, L, M, S, w, h); for (const s of kasten) { const q = R.get(s.i); if (!q) continue; s.wahl = [[s.x0, s.y0, s.x1, s.y1], q]; const g = Math.max(q[2] - q[0], q[3] - q[1]) * mmProPixel, u = Math.min(mix, Math.max(0, (g - klein) / (gross - klein) * mix)); ['x0', 'y0', 'x1', 'y1'].forEach((k, j) => { s[k] += u * (q[j] - s[k]); }); } } // Kleine Teile sieht man ganz: gesehener Rahmen. Grosse sind oft halb verdeckt: Rahmen, den das Netz schätzt
  return kasten.filter((s) => s.n).map((s) => ({ ...s, haufen: wurzel(s.i), p: s.p / s.n, mm2: s.n * mmProPixel * mmProPixel })).filter((s) => s.mm2 > 11);
}
/** Zeigt der Ausschnitt nur eine glatte Fläche? */
/** Leere Stelle auf dem Blatt a? r: Fund in mm. */
export function einfarbig(bild, Hi, r, a, gain) {
  const m = 9, x0 = Math.max(a.x0 + m, r.x - r.w / 2), y0 = Math.max(a.y0 + m, r.y - r.h / 2), w = Math.min(a.x1 - m, r.x + r.w / 2) - x0, h = Math.min(a.y1 - m, r.y + r.h / 2) - y0; if (w < 3 || h < 3) return false; // nur was auf dem Blatt liegt, der Blattrand zählt nicht
  const l = Math.max(w, h), s = entzerre(bild, Hi, x0, y0, 24, 24, 24 / l, gain), g = []; for (let i = 0; i < 576; i++) if (i % 24 < (24 * w) / l && i / 24 < (24 * h) / l) g.push((s.d[i] + s.d[i + 576] + s.d[i + 1152]) / 3);
  g.sort((a, b) => a - b); return g[Math.floor(g.length * 0.9)] - g[Math.floor(g.length * 0.1)] < 0.05 && g[g.length >> 1] > 0.75;
}
/** Gilt ein Vorschlag ohne Nachfrage? Bei diesen Schwellen stimmen Form und Farbe zusammen in rund vier von fünf Fällen. */
export const sicher = (d) => d.vorschlaege[0].p > 0.75 && d.pFarbe > 0.7;
/** Unter 40 % stimmt der Name fast nie, oft ist es gar kein Teil (Prüffotos: 4 von 60 richtig, 36 kein Teil). Solche Funde zählen nicht mit. */
export const unklar = (d) => d.vorschlaege[0].p < (d.einzeln ? 0.6 : 0.4); // einzeln: im Haufen nur bei einem von zwei Blicken gesehen
/**
 * Das Licht ist selten überall gleich: das Blatt liegt am Fenster, die Teile unter der Lampe. Der freie Boden rund um ein Teil
 * zeigt, wie hell und wie farbig es dort ist. Gibt eine Funktion (x, y) → Faktoren für R, G, B zurück; 1 = Licht wie beim Blatt.
 * boden: Farbe des Bodens beim Blatt, wenn dieses Bild das Blatt nicht zeigt.
 */
export function lichtkarte(bild, Hi, { F, w, h, x0, y0, z }, blatt, boden = null, S = 4) {
  const P = [], eins = [1, 1, 1]; for (let y = S >> 1; y < h; y += S) for (let x = S >> 1; x < w; x += S) {
    if (F[y * w + x] > 0.1) continue; const X = x0 + x * z, Y = y0 + y * z; if (X > blatt.x0 && X < blatt.x1 && Y > blatt.y0 && Y < blatt.y1) continue;
    const u = abb(Hi, X, Y), i = Math.round(u[0]), j = Math.round(u[1]); if (i < 0 || j < 0 || i >= bild.w || j >= bild.h) continue; const k = (j * bild.w + i) * 4; P.push([X, Y, bild.d[k], bild.d[k + 1], bild.d[k + 2]]);
  }
  const mitte = (L) => [2, 3, 4].map((c) => { const l = L.map((p) => p[c]).sort((a, b) => a - b); return l[l.length >> 1] + 1; }), hell = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], R = 50;
  if (!boden) { const ring = P.filter(([x, y]) => x > blatt.x0 - R && x < blatt.x1 + R && y > blatt.y0 - R && y < blatt.y1 + R); if (ring.length < 60) return () => eins; boden = mitte(ring); }
  return (x, y, r = 45) => {
    const l = P.filter((p) => Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r); if (l.length < 25) return eins; const m = mitte(l), v = hell(boden) / hell(m), a = Math.max(0.72, Math.min(1.25, v ** 0.75));
    return m.map((c, i) => { const q = Math.log(boden[i] / c / v), f = Math.sign(q) * Math.max(0, Math.abs(q) - 0.07); return a * Math.exp(Math.max(-0.29, Math.min(0.29, f))); }); // Helligkeit und Farbstich getrennt; kleine Unterschiede sind nur Holzmaserung
  };
}
/** Wie viel häufiger kommt eine Form in echten Sets vor als in den Trainingsbildern (gen.py)? Logarithmus, Mittel 0. */
export function haeufigkeit(n) {
  const s = (e) => n.reduce((a, v) => a + v ** e, 0), a = s(0.4), b = s(0.85), l = n.map((v) => Math.log(v / (0.5 * v ** 0.4 / a + 0.5 * v ** 0.85 / b))), m = l.reduce((x, y) => x + y, 0) / l.length; return l.map((v) => v - m);
}
/** Rechnet n Pakete: los(i) startet eines, fertig(i, ergebnis) verarbeitet es, immer der Reihe nach. breite: so viele laufen nebeneinander. */
export async function pakete(n, breite, los, fertig) {
  const L = []; let a = 0; const start = () => { const p = los(a++); p.catch(() => {}); L.push(p); };
  for (let i = 0; i < n; i++) { while (a < n && L.length < (breite > 1 ? breite + 1 : 1)) start(); fertig(i, await L.shift()); }
}
export class Erkenner {
  /** ort: ONNX-Laufzeit; finder, namen, rahmen (darf fehlen): Sitzungen; kat: Katalog */
  constructor(ort, finder, namen, kat, rahmen = null) { this.rahmen = rahmen; this.ort = ort; this.finder = finder; this.namen = namen; this.kat = kat; this.lg = haeufigkeit(kat.formen.map((k) => k.n)); }
  /** Karte des Bodens mit fp Punkten je mm: F Teil, K Teil ohne Naht, M Mitte, S Grösse des Teils, zu dem ein Punkt gehört. */
  async karte(bild, H, Hi, B, fp, gain, melde = () => {}, doppelt = false, m = 24) {
    const kachel = Math.round((200 * fp) / 32) * 32, schritt = kachel - 64, k = kachel / 2, x0 = B.x0 - m, y0 = B.y0 - m, W = Math.ceil(((B.x1 - B.x0 + 2 * m) * fp) / 32) * 32, HH = Math.ceil(((B.y1 - B.y0 + 2 * m) * fp) / 32) * 32, w = W / 2, h = HH / 2, wh = w * h, kk = k * k;
    const F = new Float32Array(wh), K = new Float32Array(wh), M = new Float32Array(2 * wh), S = new Float32Array(2 * wh), T = [], R = 16, start = (n) => { const o = []; for (let i = 0; ; i += schritt) { o.push(Math.max(0, Math.min(i, n - kachel))); if (i + kachel >= n) return o; } };
    for (const ty of start(HH)) for (const tx of start(W)) T.push([tx, ty]);
    let fertig = 0;
    await pakete(T.length, this.finder.breite, async (nr) => {
      const [tx, ty] = T[nr], s = entzerre(bild, Hi, x0 + tx / fp, y0 + ty / fp, kachel, kachel, fp, gain); let gut = 0; for (const v of s.ok) gut += v;
      if (gut < kachel * kachel * 0.02) return null;
      const lauf = async (d) => (await this.finder.run({ bild: new this.ort.Tensor('float32', d, [1, 3, kachel, kachel]) })).karte.data, erst = lauf(s.d), a = Float32Array.from(await erst);
      if (doppelt) { // um 180° gedreht nochmals anschauen und mitteln: ruhigere Mitten und Rahmen
        const q = kachel * kachel, D = new Float32Array(3 * q); for (let c = 0; c < 3; c++) for (let i = 0; i < q; i++) D[c * q + i] = s.d[c * q + q - 1 - i];
        const b = await lauf(D); for (let c = 0; c < 6; c++) { const v = c === 2 || c === 3 ? -1 : 1; for (let i = 0; i < kk; i++) a[c * kk + i] = (a[c * kk + i] + v * b[c * kk + kk - 1 - i]) / 2; } // Karten 2 und 3 sind Wege: gedreht zeigen sie andersherum
      }
      return [a, s.ok];
    }, (nr, r) => {
      melde(++fertig / T.length); if (!r) return; const [tx, ty] = T[nr], [a, da] = r;
      for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
        const gx = tx / 2 + x, gy = ty / 2 + y; if (gx < 0 || gy < 0 || gx >= w || gy >= h) continue;
        if ((x < R && tx > 0) || (y < R && ty > 0) || (x >= k - R && tx + kachel < W) || (y >= k - R && ty + kachel < HH)) continue; // Ränder der Kachel gehören der Nachbarkachel
        if (!da[2 * y * kachel + 2 * x]) continue; const g = gy * w + gx, i = y * k + x, p = sig(a[i]);
        if (p > F[g]) { F[g] = p; K[g] = sig(a[kk + i]); M[g] = gx + 32 * a[2 * kk + i]; M[wh + g] = gy + 32 * a[3 * kk + i]; S[g] = 16 * Math.exp(a[4 * kk + i]); S[wh + g] = 16 * Math.exp(a[5 * kk + i]); }
      }
    });
    return { F, K, M, S, w, h, x0, y0, z: 2 / fp };
  }
  /** Sucht und benennt. Im Haufen zweimal mit verschobenen Kacheln: Was nur knapp erkannt wird, kippt sonst je nach Lage der Kacheln. */
  async erkenne(bild, H, { gain, drehungen = 4, melde = () => {}, ...o } = {}) {
    const suche = (versatz, a, b) => this.finde(bild, H, { gain, versatz, ...o, melde: (v) => melde('Teile suchen', a + (b - a) * v) });
    const nenne = async (f, a, b) => { await this.benenne(bild, H, f.stuecke, { gain, drehungen, melde: (v) => melde('Teile benennen', a + (b - a) * v) }); return f; };
    const f = await suche(0, 0, 0.3), zweimal = f.haufen && o.genau !== false; await nenne(f, 0.3, zweimal ? 0.5 : 1);
    if (zweimal) f.stuecke = verbinde(f.stuecke, (await nenne(await suche(ZWEIT, 0.5, 0.8), 0.8, 1)).stuecke);
    return f;
  }
  /** Sucht Teile auf dem Boden. H bildet Bildpixel auf mm ab. */
  async finde(bild, H, { gain = [1, 1, 1], ausser = [], melde = () => {}, feld = null, bekannt = [], boden = null, fein = !feld, genau = fein, versatz = 0 } = {}) {
    const Hi = umkehr(H), B = feld || bereich(bild, H, Hi); if (!B) return { stuecke: [], feld: null };
    let k = await this.karte(bild, H, Hi, B, FP, gain, (v) => melde(v)), S = stuecke(k.F, k.K, k.w, k.h, k.z, k.M, k.S);
    let haufen = false; if (fein) { // Haufen: Liegt viel dicht an dicht und ist das Foto scharf genug, lohnt sich ein genauerer Blick
      const je = new Map(); let alle = 0; for (const s of S) { alle += s.mm2; const q = je.get(s.haufen) || [0, 0]; q[0]++; q[1] += s.mm2; je.set(s.haufen, q); } let eng = 0; for (const [n, f] of je.values()) if (n >= 5) eng += f;
      const fp = Math.min(FEIN, dichte(Hi, (B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2) * 0.95); if (eng > 0.35 * alle && eng > 3000 && fp > 1.9) { haufen = true; k = await this.karte(bild, H, Hi, B, fp, gain, (v) => melde(v), genau, 24 + versatz); S = stuecke(k.F, k.K, k.w, k.h, k.z, k.M, k.S); }
    }
    const { F, K, w, h, x0, y0 } = k;
    const z = k.z, o = [], licht = ausser[0] ? lichtkarte(bild, Hi, { F, w, h, x0, y0, z }, ausser[0], boden) : () => [1, 1, 1];
    const leer = (r) => ausser.some((a) => r.x > a.x0 && r.x < a.x1 && r.y > a.y0 && r.y < a.y1 && (Math.max(r.w, r.h) > 150 || einfarbig(bild, Hi, r, a, gain))); // leere Stelle auf dem Blatt
    for (const s of S) {
      const r = { x: x0 + ((s.x0 + s.x1 + 1) / 2) * z, y: y0 + ((s.y0 + s.y1 + 1) / 2) * z, w: (s.x1 - s.x0 + 1) * z, h: (s.y1 - s.y0 + 1) * z, mm2: s.mm2, p: s.p, haufen: s.haufen };
      if (leer(r)) continue;
      if (s.wahl) r.wahl = s.wahl.map(([a, b, c, d]) => ({ x: x0 + ((a + c + 1) / 2) * z, y: y0 + ((b + d + 1) / 2) * z, w: Math.max(3, (c - a + 1) * z), h: Math.max(3, (d - b + 1) * z) }));
      const u = abb(Hi, r.x, r.y), rand = [[r.x - r.w / 2, r.y - r.h / 2], [r.x + r.w / 2, r.y - r.h / 2], [r.x - r.w / 2, r.y + r.h / 2], [r.x + r.w / 2, r.y + r.h / 2]].some(([X, Y]) => { const q = abb(Hi, X, Y); return q[0] < 3 || q[1] < 3 || q[0] > bild.w - 4 || q[1] > bild.h - 4; });
      r.rand = rand; r.dichte = dichte(Hi, r.x, r.y); r.bx = u; r.licht = licht(r.x, r.y); o.push(r);
    }
    // Probe-Rahmen nur im Haufen: Zwischen verstreuten Teilen finden sie eher Muster im Boden.
    if (this.rahmen && genau) { const f = await this.rahme(bild, H, o, gain, { karte: haufen ? k : null }); o.length = 0; o.push(...f.filter((r) => !leer(r))); }
    return { stuecke: this.namen ? await this.fuege(bild, H, o, gain, bekannt) : o, feld: B, haufen, karte: { F, K, w, h, x0, y0, z } };
  }
  /**
   * Der Finder zerlegt lange oder gelochte Teile manchmal in Stücke. Hängen Stücke zusammen, wird auch das Ganze angeschaut:
   * erkennt das Namensnetz darin ein einzelnes Teil und keine Gruppe, zählt es als eines. bekannt: schon benannte Teile (live).
   */
  async fuege(bild, H, liste, gain, bekannt = []) {
    const m = new Map(), aus = new Set(), dazu = [], neu = []; for (const r of liste) { if (!m.has(r.haufen)) m.set(r.haufen, []); m.get(r.haufen).push(r); }
    for (const t of m.values()) {
      if (t.length < 2) continue; if (t.length < 5 && t.some((r) => r.rand)) for (const r of t) r.rand = true; if (t.length > 16) continue; // angeschnitten gilt für alles, was zusammenhängt
      const x0 = Math.min(...t.map((r) => r.x - r.w / 2)), x1 = Math.max(...t.map((r) => r.x + r.w / 2)), y0 = Math.min(...t.map((r) => r.y - r.h / 2)), y1 = Math.max(...t.map((r) => r.y + r.h / 2)); if (Math.max(x1 - x0, y1 - y0) > 200) continue;
      const g = t.reduce((a, b) => (a.mm2 > b.mm2 ? a : b)), r = { ...g, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, mm2: t.reduce((s, q) => s + q.mm2, 0), rand: t.some((q) => q.rand), stuecke: t }; delete r.wahl;
      const b = bekannt.find((o) => o.ganz && gleicherOrt(o, r) !== null); if (b) { r.ganz = true; dazu.push(r); } else neu.push(r);
    }
    if (neu.length) await this.benenne(bild, H, neu, { gain, drehungen: 2 });
    for (const r of neu) { const d = this.deute(r); if (d.gruppe < 0.3 && d.leer < 0.3 && d.vorschlaege[0].p > 0.4) { r.ganz = true; dazu.push(r); } delete r.lk; delete r.lf; delete r.sichten; }
    for (const r of dazu) { for (const q of r.stuecke) aus.add(q); r.stuecke = r.stuecke.map(({ x, y, w, h }) => ({ x, y, w, h })); } return [...liste.filter((r) => !aus.has(r)), ...dazu];
  }
  /**
   * Zweiter Blick auf jeden Fund: Das Rahmennetz sieht den Ausschnitt mit dem groben Rahmen, rückt ihn zurecht und sagt, wie gut er sitzt (r.guete, 0..1).
   * Von Funden, die danach denselben Rahmen haben, bleibt der beste; was nirgends sitzt, fällt weg.
   */
  async rahme(bild, H, liste, gain, { doppelt = 0.55, min = 0.3, karte = null } = {}) {
    const Hi = umkehr(H), A = 96, n = A * A, schau = async (L) => {
      const o = [], je = []; await pakete(Math.ceil(L.length / 16), this.rahmen.breite, async (nr) => {
        const t = L.slice(nr * 16, nr * 16 + 16), X = new Float32Array(t.length * 4 * n), G = new Float32Array(t.length * 3), K = [];
        t.forEach((r, j) => { const k = Math.max(r.w, r.h) * 1.6 + 4, s = entzerre(bild, Hi, r.x - k / 2, r.y - k / 2, A, A, A / k, gain.map((g, c) => g * (r.licht?.[c] ?? 1))); K.push(k); X.set(s.d, j * 4 * n); G.set([r.w, r.h, k], 3 * j);
          for (let y = 0; y < A; y++) if (Math.abs(y + 0.5 - A / 2) * k < (r.h / 2) * A) for (let x = 0; x < A; x++) if (Math.abs(x + 0.5 - A / 2) * k < (r.w / 2) * A) X[(4 * j + 3) * n + y * A + x] = 1; });
        je[nr] = [t, K]; return (await this.rahmen.run({ bild: new this.ort.Tensor('float32', X, [t.length, 4, A, A]), groesse: new this.ort.Tensor('float32', G, [t.length, 3]) })).rahmen.data;
      }, (nr, a) => {
        const [t, K] = je[nr], e = (v) => Math.exp(Math.max(-1.5, Math.min(1.5, v)));
        t.forEach((r, j) => o.push({ x: r.x + a[5 * j] * K[j], y: r.y + a[5 * j + 1] * K[j], w: Math.max(3, r.w * e(a[5 * j + 2])), h: Math.max(3, r.h * e(a[5 * j + 3])), licht: r.licht, guete: sig(a[5 * j + 4]) }));
      }); return o;
    };
    const W = liste.map((r) => [{ x: r.x, y: r.y, w: r.w, h: r.h, licht: r.licht }, ...(r.wahl || []).filter((q) => deckung(kante(q), kante(r)) < GLEICH).map((q) => ({ ...q, licht: r.licht }))]); let e = await schau(W.flat()), i = 0;
    let best = W.map((w) => { let b = e[i]; for (const _ of w) { if (e[i].guete > b.guete) b = e[i]; i++; } return b; });
    const f = await schau(best); best = best.map((b, j) => (f[j].guete > b.guete - 0.05 ? f[j] : b)); // nochmals vom besseren Rahmen aus
    const aus = [];
    for (const j of best.map((_, j) => j).sort((a, b) => best[b].guete - best[a].guete)) { const b = best[j]; if (b.guete < min || aus.some((q) => deckung(kante(q), kante(b)) > doppelt)) continue; const { x, y, w, h, guete } = b; aus.push({ ...liste[j], x, y, w, h, guete }); }
    if (karte) { // Wo der Finder Teile sieht, aber kein guter Rahmen sitzt: kleine Probe-Rahmen in drei Grössen. Es bleibt nur, was sehr gut passt.
      const { F, w, h, x0, y0, z } = karte, gut = aus.filter((r) => r.guete >= PROBE.gut), P = [];
      for (let y = y0 + PROBE.schritt / 2; y < y0 + h * z; y += PROBE.schritt) for (let x = x0 + PROBE.schritt / 2; x < x0 + w * z; x += PROBE.schritt) {
        if (!(F[Math.floor((y - y0) / z) * w + Math.floor((x - x0) / z)] > 0.6) || gut.some((r) => Math.abs(r.x - x) < r.w * 0.45 && Math.abs(r.y - y) < r.h * 0.45)) continue;
        let n = null, d = 1e9; for (const r of liste) { const q = (r.x - x) ** 2 + (r.y - y) ** 2; if (q < d) { d = q; n = r; } } // Licht und Lage vom nächsten Fund
        if (n) for (const s of PROBE.mm) P.push({ ...n, x, y, w: s, h: s, mm2: s * s * 0.7 });
      }
      const p1 = await schau(P), m = P.map((_, j) => j).filter((j) => p1[j].guete > 0.35), p2 = await schau(m.map((j) => p1[j])); let nr = 1e7;
      for (const j of m.map((_, j) => j).sort((a, b) => p2[b].guete - p2[a].guete)) { const b = p2[j]; if (b.guete < PROBE.min) break; if (aus.some((q) => deckung(kante(q), kante(b)) > 0.45)) continue; const { x, y, w, h, guete } = b, q = { ...P[m[j]], x, y, w, h, guete, haufen: nr++ }; delete q.wahl; aus.push(q); }
    }
    return aus;
  }
  ausschnitt(bild, Hi, r, gain, faktor = 1.2, n = AUS) { const q = Math.max(r.w, r.h) * faktor + 1.5; return { ...entzerre(bild, Hi, r.x - q / 2, r.y - q / 2, n, n, n / q, gain), mm: q }; }
  /** Benennt gefundene Stücke; schreibt rohe Bewertungen r.lk, r.lf hinein. drehungen 1..4 mittelt mehrere Lagen. */
  async benenne(bild, H, liste, { gain = [1, 1, 1], drehungen = 2, melde = () => {} } = {}) {
    const mit = drehungen >= 4 ? liste.filter((r) => r.wahl) : []; // Welcher Rahmen passt: gemischt, gesehen oder geschätzt? Das Namensnetz entscheidet.
    if (mit.length) {
      const W = mit.map((r) => [r, ...r.wahl].filter((q, i) => !i || deckung(kante(q), kante(r)) < GLEICH).map(({ x, y, w, h }) => ({ x, y, w, h, licht: r.licht }))), m = melde; await this.benenne(bild, H, W.flat(), { gain, drehungen: 1, melde: (v) => m(v / 2) }); melde = (v) => m(0.5 + v / 2);
      mit.forEach((r, i) => {
        const e = W[i].map((q) => this.klar(q)); let b = 0; e.forEach((v, j) => { if (v > e[b] + RAHMEN) b = j; }); const q = W[i][b], { x, y, w, h, bildchen } = q; Object.assign(r, { x, y, w, h, bildchen }); delete r.wahl;
        const g = W[i].filter((o) => deckung(kante(q), kante(o)) > 0.6), mittel = (k) => q[k].map((_, i) => g.reduce((s, o) => s + o[k][i], 0) / g.length); r.neben = [mittel('lk'), mittel('lf')]; r.erst = [q.lk, q.lf];
      });
    }
    const Hi = umkehr(H), n = 3 * AUS * AUS, auftr = [], winkel = blick(bild, H), art = H[1] || H[3] || H[6] || H[7] ? 1 : 0.5; // nur ein Massstab: ohne Blatt geschätzt
    for (const r of liste) for (let d = r.erst ? 1 : 0; d < drehungen; d++) auftr.push([r, d]);
    for (const r of liste) { r.lk = new Float32Array(1002); r.lf = new Float32Array(this.kat.farben.length); r.sichten = 1; if (r.erst) { [r.lk, r.lf].forEach((v, k) => r.erst[k].forEach((q, i) => { v[i] = q / drehungen; })); delete r.erst; } }
    await pakete(Math.ceil(auftr.length / 8), this.namen.breite, async (nr) => {
      const t = auftr.slice(nr * 8, nr * 8 + 8), X = new Float32Array(t.length * n), G = new Float32Array(t.length), S = new Float32Array(t.length * 3);
      t.forEach(([r, d], j) => { if (!r.bildchen) r.bildchen = this.ausschnitt(bild, Hi, r, gain.map((g, c) => g * (r.licht?.[c] ?? 1))); G[j] = r.bildchen.mm; const [bx, by] = winkel(r.x, r.y); S.set(d === 0 ? [bx, by, art] : d === 1 ? [-by, bx, art] : d === 2 ? [-bx, -by, art] : [by, -bx, art], j * 3); const s = r.bildchen.d, a = AUS - 1; for (let c = 0; c < 3; c++) for (let y = 0; y < AUS; y++) for (let x = 0; x < AUS; x++) { const [u, v] = d === 0 ? [x, y] : d === 1 ? [y, a - x] : d === 2 ? [a - x, a - y] : [a - y, x]; X[j * n + c * AUS * AUS + y * AUS + x] = s[c * AUS * AUS + v * AUS + u]; } });
      return this.namen.run({ bild: new this.ort.Tensor('float32', X, [t.length, 3, AUS, AUS]), groesse: new this.ort.Tensor('float32', G, [t.length]), blick: new this.ort.Tensor('float32', S, [t.length, 3]) });
    }, (nr, e) => {
      const t = auftr.slice(nr * 8, nr * 8 + 8), k = e.form.data, f = e.farbe.data, nk = e.form.dims[1], nf = e.farbe.dims[1];
      t.forEach(([r], j) => { for (let q = 0; q < nk; q++) r.lk[q] += k[j * nk + q] / drehungen; for (let q = 0; q < nf; q++) r.lf[q] += f[j * nf + q] / drehungen; }); melde(Math.min(1, (nr * 8 + 8) / auftr.length));
    });
    for (const r of liste) if (r.neben) { [r.lk, r.lf].forEach((v, k) => { for (let i = 0; i < v.length; i++) v[i] += NEBEN * (r.neben[k][i] - v[i]); }); delete r.neben; } // ähnliche Rahmen reden mit
    return liste;
  }
  /** Wie eindeutig ist ein benanntes Stück ein bestimmtes Teil? 0..1 */
  klar(r) { let m = -1e9, s = 0, b = 0; const z = (i) => r.lk[i] + (i < GRUPPE ? 0.7 * this.lg[i] : 0); for (let i = 0; i < 1002; i++) m = Math.max(m, z(i)); for (let i = 0; i < 1002; i++) { const v = Math.exp(z(i) - m); s += v; if (i < GRUPPE && v > b) b = v; } return b / s; }
  /**
   * Bewertungen → Vorschläge. setTeile: optional Map «form|farbe» → Anzahl eines liegenden Sets.
   * Häufige Teile und wirklich existierende Farbkombinationen werden bevorzugt.
   */
  deute(r, { setTeile = null, haeufig = 0.7 } = {}) {
    const nk = GRUPPE, z = new Float64Array(1002); let m = -1e9; const setF = setTeile && new Set([...setTeile.keys()].map((k) => +k.split('|')[0]));
    for (let i = 0; i < 1002; i++) { z[i] = r.lk[i] + (i < nk ? haeufig * this.lg[i] + (setF && setF.has(i) ? 3 : 0) : 0); if (z[i] > m) m = z[i]; }
    let s = 0; for (let i = 0; i < 1002; i++) { z[i] = Math.exp(z[i] - m); s += z[i]; } for (let i = 0; i < 1002; i++) z[i] /= s;
    let fm = Math.max(...r.lf), fs = 0; const pf = Array.from(r.lf, (v) => { const e = Math.exp(v - fm); fs += e; return e; }).map((v) => v / fs), fo = pf.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, 8);
    const top = []; for (let i = 0; i < nk; i++) top.push(i); top.sort((a, b) => z[b] - z[a]); const kom = []; let su = 0;
    for (const i of top.slice(0, 12)) { const da = new Set(this.kat.form(i).farben); for (const [p, c] of fo) { let v = z[i] * p * (da.has(this.kat.farbe(c).id) ? 1 : 0.12); if (setTeile && setTeile.has(i + '|' + c)) v *= 6; kom.push([v, i, c]); su += v; } }
    kom.sort((a, b) => b[0] - a[0]); const formen = new Map(), farben = new Map(); for (const [v, i, c] of kom) { formen.set(i, (formen.get(i) || 0) + v / su); farben.set(c, (farben.get(c) || 0) + v / su); }
    const vor = [...formen].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([form, p]) => ({ form, p: p * (1 - z[GRUPPE] - z[LEER]), farbe: kom.find((k) => k[1] === form)[2] }));
    return { vorschlaege: vor, farbe: vor[0].farbe, pFarbe: farben.get(vor[0].farbe), gruppe: z[GRUPPE], leer: z[LEER] };
  }
}
/** Abstand zweier Funde, wenn sie dasselbe Teil sein können, sonst null. */
export function gleicherOrt(o, r) { const d = Math.hypot(o.x - r.x, o.y - r.y), g = Math.max(o.w, o.h), h = Math.max(r.w, r.h); return d < Math.max(5, 0.42 * Math.min(g, h)) && Math.max(g, h) / Math.min(g, h) < 1.9 ? d : null; }
/** Entfernt Bruchstücke eines Teils, das in einem anderen Bild als Ganzes erkannt ist. */
export function ohneBruch(alle, ganze = alle) {
  const S = ganze.filter((r) => r.ganz && r.stuecke).flatMap((r) => r.stuecke); if (!S.length) return alle;
  for (let i = alle.length - 1; i >= 0; i--) if (!alle[i].ganz && S.some((s) => gleicherOrt(alle[i], s) !== null)) alle.splice(i, 1); return alle;
}
/**
 * Was mehrere Bilder zeigen, muss auch in mehreren gefunden worden sein. sichten: {bild, H} aller Bilder.
 * Entfernt einmalige Funde an Stellen, die oft zu sehen waren, und Kästchen, die grösstenteils in einem besser belegten liegen.
 */
export function bestaetigt(alle, sichten, anteil = 0.34) {
  const V = sichten.map((s) => [umkehr(s.H), s.bild]); for (const r of alle) { let n = 0; for (const [Hi, b] of V) { const m = Math.max(r.w, r.h) / 2 + 4; if ([[-m, -m], [m, -m], [m, m], [-m, m]].every(([x, y]) => { const [u, v] = abb(Hi, r.x + x, r.y + y); return u > 2 && v > 2 && u < b.w - 3 && v < b.h - 3; })) n++; } r.moeglich = Math.max(n, 1); r.beleg = (r.sichten || 1) / r.moeglich; }
  const L = alle.filter((r) => r.moeglich < 3 || r.beleg >= anteil).sort((a, b) => (b.sichten || 1) * (b.ganz ? 1.5 : 1) - (a.sichten || 1) * (a.ganz ? 1.5 : 1)), o = [];
  for (const r of L) { const A = r.w * r.h; if (!o.some((q) => { const x = Math.min(r.x + r.w / 2, q.x + q.w / 2) - Math.max(r.x - r.w / 2, q.x - q.w / 2), y = Math.min(r.y + r.h / 2, q.y + q.h / 2) - Math.max(r.y - r.h / 2, q.y - q.h / 2); return x > 0 && y > 0 && x * y > 0.6 * Math.min(A, q.w * q.h) && Math.max(A, q.w * q.h) < 6 * Math.min(A, q.w * q.h) && (r.sichten || 1) < (q.sichten || 1); })) o.push(r); }
  return o;
}
const ZWEIT = 11; // so viele mm sind die Kacheln beim zweiten Blick verschoben
/** Zwei Blicke auf dasselbe Bild: Gleiche Rahmen werden ein Fund mit gemittelten Bewertungen, der besser sitzende Rahmen bleibt. Einzelne Funde bleiben, wenn sie keinem anderen in die Quere kommen. */
export function verbinde(A, B) {
  const frei = new Set(B), o = [], m = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  for (const a of A) { let q = null, v = 0.65; for (const b of frei) { const i = deckung(kante(a), kante(b)); if (i > v) { v = i; q = b; } } if (!q) { o.push({ ...a, einzeln: true }); continue; } frei.delete(q); o.push({ ...((q.guete || 0) > (a.guete || 0) ? q : a), lk: m(a.lk, q.lk), lf: m(a.lf, q.lf) }); }
  for (const b of frei) if (!o.some((a) => deckung(kante(a), kante(b)) > 0.45)) o.push({ ...b, einzeln: true });
  return o;
}
/** Dasselbe Teil aus mehreren Bildern: nach Ort zusammenführen, Bewertungen mitteln. */
export function verschmelze(alle, listen) {
  for (const L of listen) {
    const frei = new Set(alle);
    for (const r of L) {
      let best = null, bd = 1e9;
      for (const o of frei) { const d = gleicherOrt(o, r); if (d !== null && d < bd) { bd = d; best = o; } }
      if (!best) { alle.push(r); continue; }
      frei.delete(best); delete best.einzeln; const a = best.sichten || 1, b = r.sichten || 1, wa = a * (best.rand ? 0.2 : 1), wb = b * (r.rand ? 0.2 : 1), t = wb / (wa + wb);
      if (best.lk && r.lk) { for (let i = 0; i < best.lk.length; i++) best.lk[i] += (r.lk[i] - best.lk[i]) * t; for (let i = 0; i < best.lf.length; i++) best.lf[i] += (r.lf[i] - best.lf[i]) * t; }
      for (const k of ['x', 'y', 'w', 'h']) best[k] += (r[k] - best[k]) * t; if (r.bildchen && (r.dichte || 0) > (best.dichte || 0) * 1.1 && !r.rand) { best.bildchen = r.bildchen; best.dichte = r.dichte; } if (r.ganz) { best.ganz = true; best.stuecke = [...(best.stuecke || []), ...r.stuecke]; } best.rand = best.rand && r.rand; best.sichten = a + b;
    }
    ohneBruch(alle);
  }
  return alle;
}
