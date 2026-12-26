/**
 * Erkennung: Finder (wo liegen Teile?) und Namensgeber (was ist es?).
 * Die ONNX-Laufzeit wird hineingereicht, damit derselbe Kern im Browser, in der App und in Tests läuft.
 */
import { abb, umkehr, entzerre, bereich, dichte } from './bild.js';
export const FP = 1.6, KACHEL = 320, SCHRITT = 256, AUS = 112, GRUPPE = 1000, LEER = 1001;

const sig = (x) => 1 / (1 + Math.exp(-x));
/** Stücke aus der Teilwahrscheinlichkeit: Kerne trennen, dann in die Fläche wachsen lassen. */
export function stuecke(F, K, w, h, mmProPixel) {
  const L = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h); let n = 0, ende = 0;
  const N = (k, f) => { const x = k % w; if (x > 0) f(k - 1); if (x < w - 1) f(k + 1); if (k >= w) f(k - w); if (k < w * h - w) f(k + w); };
  const flut = (start, an) => { let a = ende; q[ende++] = start; L[start] = n; while (a < ende) N(q[a++], (j) => { if (L[j] < 0 && an(j)) { L[j] = n; q[ende++] = j; } }); n++; };
  for (let i = 0; i < w * h; i++) if (L[i] < 0 && K[i] > 0.7) flut(i, (j) => K[j] > 0.7); // streng, damit sich berührende Teile getrennt bleiben
  for (let a = 0; a < ende; a++) N(q[a], (j) => { if (L[j] < 0 && F[j] > 0.5) { L[j] = L[q[a]]; q[ende++] = j; } }); // alle Kerne wachsen gleich schnell
  for (let i = 0; i < w * h; i++) if (L[i] < 0 && F[i] > 0.6) flut(i, (j) => F[j] > 0.5);
  const w0 = Int32Array.from({ length: n }, (_, i) => i), wurzel = (i) => { while (w0[i] !== i) i = w0[i] = w0[w0[i]]; return i; }; // welche Stücke hängen zusammen?
  for (let i = 0; i < w * h; i++) if (L[i] >= 0) { if (i % w && L[i - 1] >= 0 && L[i - 1] !== L[i]) w0[wurzel(L[i - 1])] = wurzel(L[i]); if (i >= w && L[i - w] >= 0 && L[i - w] !== L[i]) w0[wurzel(L[i - w])] = wurzel(L[i]); }
  const o = Array.from({ length: n }, () => ({ n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1, p: 0, rand: false }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = L[y * w + x]; if (l < 0) continue; const s = o[l]; s.n++; s.p += F[y * w + x]; if (x < s.x0) s.x0 = x; if (x > s.x1) s.x1 = x; if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y; }
  return o.map((s, i) => ({ ...s, i, haufen: wurzel(i), p: s.p / s.n, mm2: s.n * mmProPixel * mmProPixel })).filter((s) => s.mm2 > 11);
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
export class Erkenner {
  /** ort: ONNX-Laufzeit; finder, namen: Sitzungen; kat: Katalog */
  constructor(ort, finder, namen, kat) { this.ort = ort; this.finder = finder; this.namen = namen; this.kat = kat; this.lg = kat.formen.map((k) => Math.log(k.n)); }
  /** Sucht Teile auf dem Boden. H bildet Bildpixel auf mm ab. */
  async finde(bild, H, { gain = [1, 1, 1], ausser = [], melde = () => {}, feld = null, bekannt = [], boden = null } = {}) {
    const Hi = umkehr(H), B = feld || bereich(bild, H, Hi); if (!B) return { stuecke: [], feld: null };
    const m = 24, x0 = B.x0 - m, y0 = B.y0 - m, W = Math.ceil(((B.x1 - B.x0 + 2 * m) * FP) / 32) * 32, HH = Math.ceil(((B.y1 - B.y0 + 2 * m) * FP) / 32) * 32, w = W / 2, h = HH / 2;
    const F = new Float32Array(w * h), K = new Float32Array(w * h), T = []; const start = (n) => { const o = []; for (let i = 0; ; i += SCHRITT) { o.push(Math.max(0, Math.min(i, n - KACHEL))); if (i + KACHEL >= n) return o; } };
    for (const ty of start(HH)) for (const tx of start(W)) T.push([tx, ty]);
    let fertig = 0; const R = (KACHEL - SCHRITT) / 4;
    for (const [tx, ty] of T) {
      const s = entzerre(bild, Hi, x0 + tx / FP, y0 + ty / FP, KACHEL, KACHEL, FP, gain); let gut = 0; for (const v of s.ok) gut += v; melde(++fertig / T.length);
      if (gut < KACHEL * KACHEL * 0.02) continue;
      const e = await this.finder.run({ bild: new this.ort.Tensor('float32', s.d, [1, 3, KACHEL, KACHEL]) }), a = e.karte.data, k = KACHEL / 2;
      for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
        const gx = tx / 2 + x, gy = ty / 2 + y; if (gx < 0 || gy < 0 || gx >= w || gy >= h) continue;
        if ((x < R && tx > 0) || (y < R && ty > 0) || (x >= k - R && tx + KACHEL < W) || (y >= k - R && ty + KACHEL < HH)) continue; // Ränder der Kachel gehören der Nachbarkachel
        if (!s.ok[(2 * y) * KACHEL + 2 * x]) continue; const g = gy * w + gx, p = sig(a[y * k + x]); if (p > F[g]) { F[g] = p; K[g] = sig(a[k * k + y * k + x]); }
      }
    }
    const z = 2 / FP, o = [], licht = ausser[0] ? lichtkarte(bild, Hi, { F, w, h, x0, y0, z }, ausser[0], boden) : () => [1, 1, 1];
    for (const s of stuecke(F, K, w, h, z)) {
      const r = { x: x0 + ((s.x0 + s.x1 + 1) / 2) * z, y: y0 + ((s.y0 + s.y1 + 1) / 2) * z, w: (s.x1 - s.x0 + 1) * z, h: (s.y1 - s.y0 + 1) * z, mm2: s.mm2, p: s.p, haufen: s.haufen };
      if (ausser.some((a) => r.x > a.x0 && r.x < a.x1 && r.y > a.y0 && r.y < a.y1 && (Math.max(r.w, r.h) > 150 || einfarbig(bild, Hi, r, a, gain)))) continue; // leere Stelle auf dem Blatt
      const u = abb(Hi, r.x, r.y), rand = [[r.x - r.w / 2, r.y - r.h / 2], [r.x + r.w / 2, r.y - r.h / 2], [r.x - r.w / 2, r.y + r.h / 2], [r.x + r.w / 2, r.y + r.h / 2]].some(([X, Y]) => { const q = abb(Hi, X, Y); return q[0] < 3 || q[1] < 3 || q[0] > bild.w - 4 || q[1] > bild.h - 4; });
      r.rand = rand; r.dichte = dichte(Hi, r.x, r.y); r.bx = u; r.licht = licht(r.x, r.y); o.push(r);
    }
    return { stuecke: this.namen ? await this.fuege(bild, H, o, gain, bekannt) : o, feld: B, karte: { F, K, w, h, x0, y0, z } };
  }
  /**
   * Der Finder zerlegt lange oder gelochte Teile manchmal in Stücke. Hängen Stücke zusammen, wird auch das Ganze angeschaut:
   * erkennt das Namensnetz darin ein einzelnes Teil und keine Gruppe, zählt es als eines. bekannt: schon benannte Teile (live).
   */
  async fuege(bild, H, liste, gain, bekannt = []) {
    const m = new Map(), aus = new Set(), dazu = [], neu = []; for (const r of liste) { if (!m.has(r.haufen)) m.set(r.haufen, []); m.get(r.haufen).push(r); }
    for (const t of m.values()) {
      if (t.length < 2) continue; if (t.some((r) => r.rand)) for (const r of t) r.rand = true; if (t.length > 16) continue; // angeschnitten gilt für alles, was zusammenhängt
      const x0 = Math.min(...t.map((r) => r.x - r.w / 2)), x1 = Math.max(...t.map((r) => r.x + r.w / 2)), y0 = Math.min(...t.map((r) => r.y - r.h / 2)), y1 = Math.max(...t.map((r) => r.y + r.h / 2)); if (Math.max(x1 - x0, y1 - y0) > 200) continue;
      const g = t.reduce((a, b) => (a.mm2 > b.mm2 ? a : b)), r = { ...g, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, mm2: t.reduce((s, q) => s + q.mm2, 0), rand: t.some((q) => q.rand), stuecke: t };
      const b = bekannt.find((o) => o.ganz && gleicherOrt(o, r) !== null); if (b) { r.ganz = true; dazu.push(r); } else neu.push(r);
    }
    if (neu.length) await this.benenne(bild, H, neu, { gain, drehungen: 2 });
    for (const r of neu) { const d = this.deute(r); if (d.gruppe < 0.3 && d.leer < 0.3 && d.vorschlaege[0].p > 0.4) { r.ganz = true; dazu.push(r); } delete r.lk; delete r.lf; delete r.sichten; }
    for (const r of dazu) { for (const q of r.stuecke) aus.add(q); r.stuecke = r.stuecke.map(({ x, y, w, h }) => ({ x, y, w, h })); } return [...liste.filter((r) => !aus.has(r)), ...dazu];
  }
  ausschnitt(bild, Hi, r, gain, faktor = 1.2) { const q = Math.max(r.w, r.h) * faktor + 1.5; return { ...entzerre(bild, Hi, r.x - q / 2, r.y - q / 2, AUS, AUS, AUS / q, gain), mm: q }; }
  /** Benennt gefundene Stücke; schreibt rohe Bewertungen r.lk, r.lf hinein. drehungen 1..4 mittelt mehrere Lagen. */
  async benenne(bild, H, liste, { gain = [1, 1, 1], drehungen = 2, melde = () => {} } = {}) {
    const Hi = umkehr(H), n = 3 * AUS * AUS, auftr = []; for (const r of liste) for (let d = 0; d < drehungen; d++) auftr.push([r, d]);
    for (const r of liste) { r.lk = new Float32Array(1002); r.lf = new Float32Array(this.kat.farben.length); r.sichten = 1; }
    for (let i = 0; i < auftr.length; i += 8) {
      const t = auftr.slice(i, i + 8), X = new Float32Array(t.length * n), G = new Float32Array(t.length);
      t.forEach(([r, d], j) => { if (!r.bildchen) r.bildchen = this.ausschnitt(bild, Hi, r, gain.map((g, c) => g * (r.licht?.[c] ?? 1))); G[j] = r.bildchen.mm; const s = r.bildchen.d, a = AUS - 1; for (let c = 0; c < 3; c++) for (let y = 0; y < AUS; y++) for (let x = 0; x < AUS; x++) { const [u, v] = d === 0 ? [x, y] : d === 1 ? [y, a - x] : d === 2 ? [a - x, a - y] : [a - y, x]; X[j * n + c * AUS * AUS + y * AUS + x] = s[c * AUS * AUS + v * AUS + u]; } });
      const e = await this.namen.run({ bild: new this.ort.Tensor('float32', X, [t.length, 3, AUS, AUS]), groesse: new this.ort.Tensor('float32', G, [t.length]) }), k = e.form.data, f = e.farbe.data, nk = e.form.dims[1], nf = e.farbe.dims[1];
      t.forEach(([r], j) => { for (let q = 0; q < nk; q++) r.lk[q] += k[j * nk + q] / drehungen; for (let q = 0; q < nf; q++) r.lf[q] += f[j * nf + q] / drehungen; }); melde(Math.min(1, (i + 8) / auftr.length));
    }
    return liste;
  }
  /**
   * Bewertungen → Vorschläge. setTeile: optional Map «form|farbe» → Anzahl eines liegenden Sets.
   * Häufige Teile und wirklich existierende Farbkombinationen werden bevorzugt.
   */
  deute(r, { setTeile = null, haeufig = 0.5 } = {}) {
    const nk = GRUPPE, z = new Float64Array(1002); let m = -1e9; const setF = setTeile && new Set([...setTeile.keys()].map((k) => +k.split('|')[0])), mitte = this.lg.reduce((a, b) => a + b, 0) / nk;
    for (let i = 0; i < 1002; i++) { z[i] = r.lk[i] + (i < nk ? haeufig * (this.lg[i] - mitte) + (setF && setF.has(i) ? 3 : 0) : 0); if (z[i] > m) m = z[i]; }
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
/** Dasselbe Teil aus mehreren Bildern: nach Ort zusammenführen, Bewertungen mitteln. */
export function verschmelze(alle, listen) {
  for (const L of listen) {
    const frei = new Set(alle);
    for (const r of L) {
      let best = null, bd = 1e9;
      for (const o of frei) { const d = gleicherOrt(o, r); if (d !== null && d < bd) { bd = d; best = o; } }
      if (!best) { alle.push(r); continue; }
      frei.delete(best); const a = best.sichten || 1, b = r.sichten || 1, wa = a * (best.rand ? 0.2 : 1), wb = b * (r.rand ? 0.2 : 1), t = wb / (wa + wb);
      if (best.lk && r.lk) { for (let i = 0; i < best.lk.length; i++) best.lk[i] += (r.lk[i] - best.lk[i]) * t; for (let i = 0; i < best.lf.length; i++) best.lf[i] += (r.lf[i] - best.lf[i]) * t; }
      for (const k of ['x', 'y', 'w', 'h']) best[k] += (r[k] - best[k]) * t; if (r.bildchen && (r.dichte || 0) > (best.dichte || 0) * 1.1 && !r.rand) { best.bildchen = r.bildchen; best.dichte = r.dichte; } if (r.ganz) { best.ganz = true; best.stuecke = [...(best.stuecke || []), ...r.stuecke]; } best.rand = best.rand && r.rand; best.sichten = a + b;
    }
    ohneBruch(alle);
  }
  return alle;
}
