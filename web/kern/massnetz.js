/**
 * Massstab ohne A4-Blatt: Das Massnetz schätzt für jeden Fund allein nach dem Aussehen, wie gross er in Millimetern ist.
 * Viele Schätzungen zusammen ergeben, wie viele Bildpunkte ein Millimeter hat. Gilt für Bilder etwa senkrecht von oben.
 */
import { umkehr } from './bild.js';
const AUS = 112;
export const STUFEN = 48, UNTEN = Math.log(5), STUFE = (Math.log(180) - UNTEN) / (STUFEN - 1), GROB = [2.4, 3.8, 6, 9];
/** Darunter sind sich die Teile nicht einig, meist weil sie übereinander liegen. */
export const MINDEST = 0.55;
const N = 91, S0 = Math.log(1.1), DS = Math.log(12 / 1.1) / (N - 1); // gesuchte Punkte je mm: 1,1 bis 12

/**
 * Stimmen aller Funde. px: Kantenlänge des Ausschnitts in Bildpunkten, p: Wahrscheinlichkeit je Grössenstufe, g: Gewicht.
 * Ganze Teile sind sich einig, Bruchstücke und Störendes streuen. guete: wie deutlich der Gipfel herausragt.
 */
export function stimmen(L) {
  const v = new Float64Array(N); let g = 0, b = 0; for (const r of L) g += r.g;
  for (const { px, p, g: w } of L) for (let i = 0; i < N; i++) { const k = (Math.log(px) - S0 - i * DS - UNTEN) / STUFE, a = Math.floor(k), f = k - a; v[i] += (w / g) * Math.log((p[a] || 0) * (1 - f) + (p[a + 1] || 0) * f + 0.03); } // 0.03: ein Ausreisser darf nicht alles umwerfen
  for (let i = 0; i < N; i++) if (v[i] > v[b]) b = i; const u = b > 0 && b < N - 1 ? (v[b + 1] - v[b - 1]) / (2 * (2 * v[b] - v[b - 1] - v[b + 1]) || 1) : 0;
  return { massstab: Math.exp(S0 + (b + u) * DS), guete: v[b] - [...v].sort((x, y) => x - y)[N >> 1] };
}
/** Wie viel zählt ein Fund für die Grösse? Sichere und nicht zu kleine Stücke zählen mehr. */
const wert = (r) => r.p ** 6 * Math.min(1, r.mm2 / 80);
export class Massschaetzer {
  /** erk: Erkenner, netz: Sitzung des Massnetzes */
  constructor(erk, netz) { this.erk = erk; this.netz = netz; }
  /** Funde bei einem angenommenen Massstab m (Punkte je mm), mit Grössenschätzung. */
  async funde(bild, m, max = 40) {
    const H = [1 / m, 0, 0, 0, 1 / m, 0, 0, 0, 1], Hi = umkehr(H), e = Object.assign(Object.create(Object.getPrototypeOf(this.erk)), this.erk, { namen: null }), { stuecke } = await e.finde(bild, H, { fein: false });
    const L = stuecke.filter((r) => !r.rand && Math.max(r.w, r.h) < 160).sort((a, b) => wert(b) - wert(a)).slice(0, max), n = 3 * AUS * AUS;
    for (let i = 0; i < L.length; i += 8) {
      const t = L.slice(i, i + 8), X = new Float32Array(t.length * n); t.forEach((r, j) => { const a = e.ausschnitt(bild, Hi, r, [1, 1, 1], 1.2, AUS); X.set(a.d, j * n); r.px = a.mm * m; });
      const o = (await this.netz.run({ bild: new e.ort.Tensor('float32', X, [t.length, 3, AUS, AUS]) })).groesse.data;
      t.forEach((r, j) => { const z = o.subarray(j * STUFEN, (j + 1) * STUFEN), g = Math.max(...z); let s = 0; r.gp = Array.from(z, (v) => { const q = Math.exp(v - g); s += q; return q; }).map((v) => v / s); });
    }
    return L.map((r) => ({ px: r.px, p: r.gp, g: wert(r) }));
  }
  /**
   * Farbstich ohne weisses Blatt: Unter welchem Licht passen die Farben der Teile am besten zu Farben, die es wirklich gibt?
   * Gibt Faktoren für R, G, B zurück.
   */
  async licht(bild, H, melde = () => {}) {
    const k = this.erk.kat, fn = new Float64Array(k.farben.length); for (const f of k.formen) for (const id of f.farben) { const c = k.farbNachId.get(id); if (c != null) fn[c] += f.n / f.farben.length; } const su = fn.reduce((a, b) => a + b, 0);
    const e = Object.assign(Object.create(Object.getPrototypeOf(this.erk)), this.erk, { namen: null }), L = (await e.finde(bild, H, { fein: false })).stuecke.filter((r) => !r.rand).sort((a, b) => b.p - a.p).slice(0, 24); let best = null;
    if (L.length < 6) return [1, 1, 1];
    for (const t of [0, -0.24, -0.12, 0.12, 0.24, 0.36]) { // von kühl nach warm; ohne deutlichen Gewinn bleibt das Bild, wie es ist
      const gain = [Math.exp(t / 2), 1, Math.exp(-t / 2)]; let v = 0, g = 0; for (const r of L) delete r.bildchen; await this.erk.benenne(bild, H, L, { gain, drehungen: 1 }); melde(0.5);
      for (const r of L) { const m = Math.max(...r.lf); let s = 0, b = 0; for (let i = 0; i < r.lf.length; i++) { const q = Math.exp(r.lf[i] - m); s += q; b += q * Math.sqrt(fn[i] / su); } const w = r.p ** 4; v += w * Math.log(b / s); g += w; }
      const w = v / g - 0.6 * t * t; if (!best || w > best.w) best = { w, gain, t };
    }
    this.stich = best.t; return best.gain;
  }
  /** Schätzt Punkte je mm. Gibt null zurück, wenn zu wenig Teile zu sehen sind oder sich die Stimmen widersprechen. */
  async schaetze(bild, melde = () => {}) {
    const f = Math.min(1, 1450 / Math.min(bild.w, bild.h)); let best = null;
    for (let i = 0; i < GROB.length; i++) {
      const m = GROB[i] / f; melde(i / (GROB.length + 1)); const L = await this.funde(bild, m); if (L.length < 5) continue;
      const s = stimmen(L), w = s.guete - Math.max(0, Math.abs(Math.log(s.massstab / m)) - 0.5); // stimmt die Annahme ungefähr, passt auch die Schätzung dazu
      if (!best || w > best.w) best = { ...s, w };
    }
    if (!best) return null; melde(GROB.length / (GROB.length + 1));
    const L = await this.funde(bild, best.massstab, 80); if (L.length < 5) return null; const s = stimmen(L); return s.guete < MINDEST ? null : { massstab: s.massstab, guete: s.guete, n: L.length };
  }
}
