/**
 * Live-Betrieb, zwei Hälften: Der Verfolger weiss bei jedem Kamerabild, welche Stelle des Bodens es zeigt (schnell).
 * Die Schau erkennt Teile und merkt sie sich an ihrem Ort auf dem Boden (langsamer, läuft daneben).
 */
import { findeA4, massstab, weiss, umkehr, mal, abb, grau, bereich, schaerfe } from './bild.js';
import { merkmale, abgleich } from './video.js';
import { verschmelze, gleicherOrt, ohneBruch, sicher } from './erkennung.js';

const norm = (H) => H.map((v) => v / H[8]);
export class Verfolger {
  constructor(zufall = Math.random) { this.H = null; this.vor = null; this.anker = []; this.n = 0; this.weg = 0; this.zufall = zufall; this.gain = [1, 1, 1]; this.scharf = 0; this.probe = null; }
  /** Kleines Kamerabild (etwa 640 breit) → { H: Bild → mm oder null, blatt, ruhig, gain } */
  schritt(bild) {
    const g = grau(bild), M = merkmale(g), s = schaerfe(g); let H = null, blatt = false; this.n++; this.scharf = Math.max(this.scharf * 0.96, s); const ruhig = s > this.scharf * 0.45; // verwackelte Bilder nicht auswerten
    const mitte = [bild.w / 2, bild.h / 2];
    if (this.vor && this.H) { const a = abgleich(M, this.vor.M, this.weg ? 320 : 170, this.vor.v, this.zufall); if (a) { H = mal(this.H, a.H); this.vor.v2 = a.H; } }
    if (!H && this.anker.length) for (let i = 0; i < Math.min(3, this.anker.length) && !H; i++) { const k = this.anker[(this.n * 3 + i) % this.anker.length], a = abgleich(M, k.M, 1e9, null, this.zufall); if (a && a.drin > 22) H = mal(k.H, a.H); } // Stelle wiedererkennen
    if (!H || this.n % 15 === 1) {
      let e = findeA4(bild); if (e) { const s = e.map((p, i) => Math.hypot(p[0] - e[(i + 1) % 4][0], p[1] - e[(i + 1) % 4][1])); if (Math.min(...s) < bild.w * 0.13 || e.halt < 0.55 || e.fehler > 0.1) e = null; }
      if (e && !this.H) { // erstes Blatt: erst glauben, wenn ein zweites Bild dieselben Ecken zeigt
        const P = this.probe; this.probe = { e, M }; const a = P && abgleich(M, P.M, 170, null, this.zufall); if (!a || !e.every((p) => { const q = abb(a.H, ...p); return P.e.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 5); })) e = null;
      }
      if (e) {
        const A = massstab(e); this.gain = weiss(bild, e); blatt = true;
        // Dasselbe Blatt kann um 180° gedreht erkannt werden: zur bisherigen Lage passend drehen
        const D = mal([-1, 0, 210, 0, -1, 297, 0, 0, 1], A), weit = (X) => (H ? Math.hypot(...[0, 1].map((j) => abb(X, ...mitte)[j] - abb(H, ...mitte)[j])) + 200 * drehung(X, H, mitte) : this.H ? drehung(X, this.H, mitte) : 0), B = weit(D) < weit(A) ? D : A;
        if (!H) H = B; else if (weit(B) < 60) H = B; // sonst wurde das Blatt verschoben oder verwechselt
      }
    }
    if (!H) { this.weg++; return { H: this.weg > 3 ? null : this.H, blatt: false, ruhig: false, verloren: !!this.H, gain: this.gain }; }
    H = norm(H); this.weg = 0; this.H = H; this.vor = { M, v: this.vor?.v2 || null }; const m = abb(H, ...mitte), r = abb(H, bild.w, bild.h / 2), weite = Math.hypot(m[0] - r[0], m[1] - r[1]);
    if (this.anker.every((k) => Math.hypot(k.m[0] - m[0], k.m[1] - m[1]) > weite * 0.55 || k.weite / weite > 1.6 || weite / k.weite > 1.6)) { this.anker.push({ M, H, m, weite }); if (this.anker.length > 24) this.anker.splice(1, 1); }
    return { H, blatt, ruhig, verloren: false, gain: this.gain };
  }
}
const drehung = (A, B, [x, y]) => { const r = (H) => { const a = abb(H, x - 20, y), b = abb(H, x + 20, y); return Math.atan2(b[1] - a[1], b[0] - a[0]); }, d = Math.abs(r(A) - r(B)) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); };

const anteil = (l, i) => { let m = -1e9, s = 0; for (const v of l) if (v > m) m = v; for (const v of l) s += Math.exp(v - m); return Math.exp(l[i] - m) / s; };
export class Schau {
  constructor(erk) { this.erk = erk; this.alle = []; this.nr = 0; this.gesucht = []; }
  suche(liste) { this.gesucht = liste || []; for (const o of this.alle) this.bewerte(o); }
  /** Wie gut passt ein Stück zu den gesuchten Teilen? Vergleicht direkt mit den Bewertungen, nicht nur mit dem besten Namen. */
  bewerte(o) {
    o.d = this.erk.deute(o); o.treffer = null; if (o.d.leer > 0.5) return; let best = 0;
    this.gesucht.forEach((g, i) => { const f = anteil(o.lk, g.form), c = g.farbe == null ? 1 : anteil(o.lf, g.farbe), erster = o.d.vorschlaege[0].form === g.form && (g.farbe == null || o.d.farbe === g.farbe), s = Math.max(f * c, erster ? 0.4 : 0); if (s > best && s > 0.05) { best = s; o.treffer = { i, s, sicher: s >= 0.35 }; } });
  }
  /** Wertet ein Kamerabild aus. H: Bild → mm. Gibt alle bekannten Teile zurück. */
  async schau(bild, H, gain) {
    const Hi = umkehr(H), feld = bereich(bild, H, Hi, { min: 0.9, max: 6000 }); if (!feld) return this.liste();
    const { stuecke } = await this.erk.finde(bild, H, { gain, ausser: [{ x0: -6, y0: -6, x1: 216, y1: 303 }], feld, bekannt: this.alle }), neu = [], gesehen = new Set(), frei = new Set(this.alle);
    ohneBruch(this.alle, stuecke); for (const o of [...frei]) if (!this.alle.includes(o)) frei.delete(o);
    for (const r of stuecke) {
      let o = null, bd = 1e9; for (const k of frei) { const d = gleicherOrt(k, r); if (d !== null && d < bd) { bd = d; o = k; } }
      if (o) { frei.delete(o); gesehen.add(o); o.fehl = 0; if (o.fertig || r.rand) { if (!r.rand) for (const k of ['x', 'y']) o[k] += (r[k] - o[k]) * 0.3; continue; } } if (r.rand) continue; neu.push(r);
    }
    if (neu.length) { await this.erk.benenne(bild, H, neu, { gain, drehungen: 1 }); for (const r of neu) r.neu = true; verschmelze(this.alle, [neu]); }
    for (const o of this.alle) { if (o.neu || (!o.fertig && gesehen.has(o))) { o.neu = false; o.nr ??= ++this.nr; o.fehl = 0; gesehen.add(o); this.bewerte(o); o.fertig = o.sichten >= 5 || (o.sichten >= 2 && Math.max(o.d.leer, o.d.gruppe, o.d.vorschlaege[0].p * o.d.pFarbe) > 0.8); } }
    // Was mitten im Bild liegen müsste und zweimal nicht mehr zu sehen ist, wurde weggenommen
    this.alle = this.alle.filter((o) => { if (gesehen.has(o)) return true; const [u, v] = abb(Hi, o.x, o.y); if (u > bild.w * 0.1 && v > bild.h * 0.1 && u < bild.w * 0.9 && v < bild.h * 0.9) o.fehl = (o.fehl || 0) + 1; return o.fehl !== 2; });
    return this.liste();
  }
  liste() { return this.alle.filter((o) => o.d && o.d.leer <= 0.5).map((o) => ({ nr: o.nr, x: o.x, y: o.y, w: o.w, h: o.h, form: o.d.vorschlaege[0].form, farbe: o.d.farbe, sicher: sicher(o.d), gruppe: o.d.gruppe > 0.5, treffer: o.treffer })); }
}
