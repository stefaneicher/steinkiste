/**
 * Live-Betrieb, zwei Hälften: Der Verfolger weiss bei jedem Kamerabild, welche Stelle des Bodens es zeigt (schnell).
 * Die Schau erkennt Teile und merkt sie sich an ihrem Ort auf dem Boden (langsamer, läuft daneben).
 */
import { findeA4, massstab, weiss, unruhe, umkehr, mal, abb, grau, bereich, schaerfe } from './bild.js';
import { merkmale, abgleich, wiedererkennen } from './video.js';
import { verschmelze, gleicherOrt, ohneBruch, sicher } from './erkennung.js';

const norm = (H) => H.map((v) => v / H[8]), EINS = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const ort = (H, b) => { const m = abb(H, b.w / 2, b.h / 2), r = abb(H, b.w, b.h / 2); return { m, weite: Math.hypot(m[0] - r[0], m[1] - r[1]) }; };
/**
 * Verfolgt den Boden in Abschnitten. Reisst die Verfolgung ab, beginnt ein neuer Abschnitt mit eigener Lage in Bildpunkten.
 * Ein Abschnitt wird messbar, wenn das Blatt darin auftaucht oder wenn eine Stelle aus einem messbaren Abschnitt wiederkehrt.
 */
export class Verfolger {
  /** flaechen: Ein Blatt an unbekannter Stelle gilt als neue Fläche (Video). Sonst gilt es als dasselbe Blatt (live). */
  constructor(zufall = Math.random, { flaechen = false } = {}) { Object.assign(this, { zufall, flaechen, H: null, vor: null, anker: [], n: 0, weg: 0, gain: [1, 1, 1], scharf: 0, probe: null, teil: 0, messbar: new Map(), letzte: null }); }
  /** Rechnet einen Abschnitt in eine andere Lage um und meldet es. */
  haenge(von, nach, T, er) { for (const k of this.anker) if (k.teil === von) { k.H = norm(mal(T, k.H)); k.teil = nach; Object.assign(k, ort(k.H, k.b)); } er.push({ von, nach, T }); this.teil = nach; }
  /**
   * Kleines Kamerabild (etwa 640 breit) → { H: Bild → mm oder null, roh: Lage im Abschnitt, teil, ereignisse, blatt, ruhig, verloren, gain }.
   * ereignisse: Abschnitt «von» heisst jetzt «nach», seine Lagen sind mit T umzurechnen.
   */
  schritt(bild) {
    const g = grau(bild), M = merkmale(g), s = schaerfe(g), er = [], z = this.zufall, b = { w: bild.w, h: bild.h }, mitte = [b.w / 2, b.h / 2]; let H = null, blatt = false; this.n++; this.scharf = Math.max(this.scharf * 0.96, s); const ruhig = s > this.scharf * 0.45; // verwackelte Bilder nicht auswerten
    const wieder = (l, zahl) => { for (let i = 0; i < Math.min(zahl, l.length); i++) { const k = l[(this.n * zahl + i) % l.length], a = wiedererkennen(M, k.M, z); if (a && a.drin >= 14 && a.drin > a.paare * 0.25 && a.breit > b.w * 0.12) return { k, H: mal(k.H, a.H) }; } return null; }; // Stelle wiedererkennen
    if (this.vor) { const a = abgleich(M, this.vor.M, this.weg ? 320 : 170, this.vor.v, z) || (this.vor.v && abgleich(M, this.vor.M, 330, null, z)); if (a) { H = mal(this.H, a.H); this.vor.v2 = a.H; } }
    if (!H) { const w = wieder(this.anker, 4); if (w) { H = w.H; this.teil = w.k.teil; } }
    else if (!this.messbar.has(this.teil) && (this.n % 2 || this.vor.jung)) { const w = wieder(this.anker.filter((k) => k.teil !== this.teil && (this.messbar.has(k.teil) || !this.messbar.size)), 2); if (w) { this.haenge(this.teil, w.k.teil, mal(w.H, umkehr(H)), er); H = w.H; } }
    if (!H && (!this.vor || this.weg >= 3)) { H = EINS; if (this.vor) this.teil = this.neu = (this.neu || 0) + 1; this.vor = null; }
    const fest = this.messbar.has(this.teil) && !!H;
    if (fest ? this.n % 15 === 1 : !this.messbar.size || this.probe || this.n % 3 === 1) {
      let e = findeA4(bild, 340); if (e) { const s = e.map((p, i) => Math.hypot(p[0] - e[(i + 1) % 4][0], p[1] - e[(i + 1) % 4][1])), streng = this.messbar.size && !fest; if (Math.min(...s) < b.w * 0.13 || e.halt < (streng ? 0.8 : 0.55) || e.fehler > (streng ? 0.05 : 0.1) || unruhe(bild, e) > 0.05) e = null; }
      if (!fest) { // Blatt an unbekannter Stelle: erst glauben, wenn ein zweites Bild dieselben Ecken zeigt
        const P = this.probe; this.probe = e && { e, M }; const a = e && P && abgleich(M, P.M, 170, null, z); if (!a || !e.every((p) => { const q = abb(a.H, ...p); return P.e.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 5); })) e = null;
      }
      if (e) {
        // Dasselbe Blatt kann um 180° gedreht erkannt werden: zur bisherigen Lage passend drehen
        const A = massstab(e), D = mal([-1, 0, 210, 0, -1, 297, 0, 0, 1], A), alt = fest ? H : this.flaechen ? null : this.letzte, weit = (X) => (alt ? (fest ? Math.hypot(...[0, 1].map((j) => abb(X, ...mitte)[j] - abb(H, ...mitte)[j])) : 0) + 200 * drehung(X, alt, mitte) : 0), B = weit(D) < weit(A) ? D : A;
        if (!fest) { H ||= EINS; const nach = this.flaechen || !this.messbar.size ? this.teil : [...this.messbar.keys()][0]; this.haenge(this.teil, nach, mal(B, umkehr(H)), er); H = B; blatt = true; this.probe = null; }
        else if (weit(B) < 60) { H = B; blatt = true; } // sonst wurde das Blatt verschoben oder verwechselt
        if (blatt) { this.gain = weiss(bild, e); this.messbar.set(this.teil, this.gain); }
      }
    }
    const mm = this.messbar.has(this.teil); if (mm) this.gain = this.messbar.get(this.teil);
    if (!H) { this.weg++; return { H: mm ? this.H : null, roh: null, teil: this.teil, ereignisse: er, blatt: false, ruhig: false, verloren: this.messbar.size > 0, gain: this.gain }; }
    H = norm(H); this.weg = 0; this.H = H; if (mm) this.letzte = H; this.vor = { M, v: this.vor?.v2 || null, jung: !this.vor }; const o = ort(H, b);
    if (ruhig && this.anker.every((k) => k.teil !== this.teil || Math.hypot(k.m[0] - o.m[0], k.m[1] - o.m[1]) > o.weite * 0.55 || k.weite / o.weite > 1.6 || o.weite / k.weite > 1.6)) { this.anker.push({ M, H, b, teil: this.teil, ...o }); if (this.anker.length > 40) { const i = this.anker.findIndex((k) => !this.messbar.has(k.teil)); this.anker.splice(i >= 0 ? i : 1, 1); } }
    return { H: mm ? H : null, roh: H, teil: this.teil, ereignisse: er, blatt, ruhig, verloren: !mm && this.messbar.size > 0, gain: this.gain };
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
