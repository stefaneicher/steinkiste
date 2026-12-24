/**
 * Baumeister: füllt eine Rasterform nur mit vorhandenen Steinen, prüft Verbund und Stand.
 * Höhe wird in Platten gezählt (Stein = 3 Platten), x und y in Noppen.
 */
const O = 64;
export const K = (x, y, z) => ((z + 2) * 256 + (x + O)) * 256 + (y + O);
export const U = (k) => [((k >> 8) & 255) - O, (k & 255) - O, (k >> 16) - 2];
export const zufall = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Rasterform: Zelle → Zone. Spätere Kästen überschreiben frühere. */
export class Form {
  constructor() { this.m = new Map(); }
  kasten(x0, x1, y0, y1, z0, h, zone = 'haupt') {
    for (let z = z0; z < z0 + h; z++) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      if (z < 0 || Math.abs(x) >= O || Math.abs(y) >= O || z > 250) continue;
      if (zone) this.m.set(K(x, y, z), zone); else this.m.delete(K(x, y, z));
    }
    return this;
  }
  masse() { let a = [99, 99, 999], b = [-99, -99, -99]; for (const k of this.m.keys()) { const p = U(k); for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i]); b[i] = Math.max(b[i], p[i]); } } return { min: a, max: b, cm: [(b[0] - a[0] + 1) * 0.8, (b[1] - a[1] + 1) * 0.8, (b[2] - a[2] + 1) * 0.32] }; }
  /** Schiebt die Form auf den Boden und um den Nullpunkt. */
  mitte() { const { min, max } = this.masse(), dx = -Math.round((min[0] + max[0]) / 2), dy = -Math.round((min[1] + max[1]) / 2), n = new Map(); for (const [k, v] of this.m) { const [x, y, z] = U(k); n.set(K(x + dx, y + dy, z - min[2]), v); } this.m = n; return this; }
}

class Leger {
  constructor(form, bau, frei, farben, seed) {
    this.m = form.m; this.r = zufall(seed); this.cov = new Map(); this.farben = farben; this.have = {}; this.wurzel = new Map(); this.punkte = 0;
    this.typen = [];
    for (const t of bau) { const o = [[t.a, t.b]]; if (t.a !== t.b) o.push([t.b, t.a]); this.typen.push({ ...t, o }); for (const c in farben.alle) { const k = t.i + '|' + c; if (frei[k]) this.have[k] = frei[k]; } }
  }
  finde(b) { const w = this.wurzel; while (w.get(b) !== b) { const p = w.get(b); w.set(b, w.get(p)); b = p; } return b; }
  nachbarn(b, f) { for (let i = 0; i < b.a; i++) for (let j = 0; j < b.b; j++) { const u = this.cov.get(K(b.x + i, b.y + j, b.z - 1)), o = this.cov.get(K(b.x + i, b.y + j, b.z + b.h)); if (u) f(u); if (o) f(o); } }
  zellen(b, f) { for (let q = 0; q < b.h; q++) for (let i = 0; i < b.a; i++) for (let j = 0; j < b.b; j++) f(K(b.x + i, b.y + j, b.z + q)); }
  verbinde() {
    this.wurzel = new Map(); for (const b of this.cov.values()) this.wurzel.set(b, b);
    for (const b of this.wurzel.keys()) this.nachbarn(b, (u) => { const p = this.finde(b), q = this.finde(u); if (p !== q) this.wurzel.set(p, q); });
    let g = 0, m = 0; for (const [b, u] of this.wurzel) { if (b === u) g++; if (b.fehlt) m += b.a * b.b * b.h > 8 ? 1.5 : 1; }
    return m * 10 + (g - 1) * 8;
  }
  fuelle(zellen, wt = 12, stein = 1.8, rausch = 6) {
    const neu = [], { m, cov, r, have } = this;
    for (const [x, y, z] of zellen) {
      if (cov.has(K(x, y, z))) continue;
      const zone = m.get(K(x, y, z)), fl = this.farben[zone] || this.farben.haupt; let best = null, sc = -1, alt = null, as = -1;
      for (const t of this.typen) for (const [a, b] of t.o) {
        let ok = true; const un = new Set();
        for (let i = 0; i < a && ok; i++) for (let j = 0; j < b && ok; j++) {
          for (let q = 0; q < t.h; q++) { const k = K(x + i, y + j, z + q); if (m.get(k) !== zone || cov.has(k)) { ok = false; break; } }
          if (ok) { const u = cov.get(K(x + i, y + j, z - 1)), o = cov.get(K(x + i, y + j, z + t.h)); if (u) un.add(this.finde(u)); if (o) un.add(this.finde(o)); }
        }
        if (!ok) continue;
        const s = a * b * (t.h === 3 ? stein : 1) + (un.size > 1 ? un.size * wt : 0) + r() * rausch;
        if (s > as) { as = s; alt = [t, a, b, fl[0]]; }
        for (let ci = 0; ci < fl.length; ci++) { const c = fl[ci], n = have[t.i + '|' + c]; if (n > 0) { const q = s + Math.min(n, 20) * 0.08 + (zone === 'glas' && this.farben.klar.has(c) ? 14 : 0) + (zone === 'augen' ? -ci * 9 : 0); if (q > sc) { sc = q; best = [t, a, b, c]; } } }
      }
      if (!alt) { cov.set(K(x, y, z), null); continue; }
      const [t, a, b, c] = best || alt, br = { x, y, z, a, b, h: t.h, i: t.i, c, fehlt: !best };
      if (best) have[t.i + '|' + c]--;
      neu.push(br); this.wurzel.set(br, br); this.zellen(br, (k) => cov.set(k, br));
      this.nachbarn(br, (u) => { const p = this.finde(u), q = this.finde(br); if (p !== q) this.wurzel.set(p, q); });
    }
    return neu;
  }
  weg(b) { if (!b.fehlt) this.have[b.i + '|' + b.c] = (this.have[b.i + '|' + b.c] || 0) + 1; this.zellen(b, (k) => this.cov.delete(k)); this.wurzel.delete(b); }
  hin(b) { if (!b.fehlt) this.have[b.i + '|' + b.c]--; this.zellen(b, (k) => this.cov.set(k, b)); }
  start() { const z = [...this.m.keys()].map(U).sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]); this.fuelle(z); this.punkte = this.verbinde(); return this; }
  /** Grossräumige Nachbarschaftssuche: Umgebung loser oder fehlender Steine neu legen. */
  repariere(n, bis = Infinity) {
    const r = this.r;
    while (n-- > 0 && this.punkte && Date.now() < bis) {
      const g = new Map(); for (const b of this.wurzel.keys()) { const q = this.finde(b); g.set(q, (g.get(q) || 0) + 1); }
      let haupt = null, gm = 0; for (const [q, s] of g) if (s > gm) { gm = s; haupt = q; }
      const bad = []; for (const b of this.wurzel.keys()) if (b.fehlt || this.finde(b) !== haupt) bad.push(b);
      if (!bad.length) break;
      const bb = bad[Math.floor(r() * bad.length)], cx = bb.x + Math.floor(r() * bb.a), cy = bb.y + Math.floor(r() * bb.b), R = 2 + Math.floor(r() * 4), dz = Math.floor(r() * 3), z0 = bb.z - (r() < 0.5 ? dz : 0), z1 = bb.z + bb.h - 1 + (r() < 0.5 ? dz : 0), alt = new Set();
      for (let z = z0; z <= z1; z++) for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const b = this.cov.get(K(cx + i, cy + j, z)); if (b) alt.add(b); }
      const zs = []; for (const b of alt) this.zellen(b, (k) => zs.push(U(k)));
      for (const b of alt) this.weg(b); this.verbinde();
      const q = r(); zs.sort(q < 0.5 ? (a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1] : (a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
      // Manchmal lieber flache Platten: Sie greifen über mehrere Lagen ineinander und halten Überstände
      const flach = r() < 0.35, neu = this.fuelle(zs, flach ? 30 : 12, flach ? 0.4 : 1.8, r() < 0.3 ? 16 : 6), p = this.verbinde();
      if (p <= this.punkte) this.punkte = p; else { for (const b of neu) this.weg(b); for (const b of alt) this.hin(b); this.verbinde(); }
    }
    return this;
  }
  fertig(form) {
    const steine = [...new Set(this.cov.values())].filter(Boolean).sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y);
    const zs = [...new Set(steine.map((b) => b.z))], stufe = new Map(zs.map((z, i) => [z, i])), fehlt = {}, teile = {};
    for (const b of steine) { b.s = stufe.get(b.z); const k = b.i + '|' + b.c; (b.fehlt ? fehlt : teile)[k] = ((b.fehlt ? fehlt : teile)[k] || 0) + 1; }
    // «Schwebt» ein Stein beim Bauen, hält er erst mit dem nächsten Schritt
    for (const b of steine) { b.lose = b.z > 0; if (b.lose) for (let i = 0; i < b.a; i++) for (let j = 0; j < b.b; j++) if (this.cov.get(K(b.x + i, b.y + j, b.z - 1))) b.lose = false; }
    const g = new Set(steine.map((b) => this.finde(b)));
    return { steine, schritte: zs.length, teile, fehlt, n: steine.length, nFehlt: steine.filter((b) => b.fehlt).length, gruppen: g.size, cm: form.masse().cm, steht: steht(steine) };
  }
}
function huelle(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), l = [], u = [];
  for (const q of p) { while (l.length > 1 && c(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop(); l.push(q); }
  for (const q of p.reverse()) { while (u.length > 1 && c(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); }
  return l.slice(0, -1).concat(u.slice(0, -1));
}
/** Liegt der Schwerpunkt über der Standfläche? */
export function steht(steine) {
  let m = 0, X = 0, Y = 0; const p = []; const z0 = Math.min(...steine.map((b) => b.z));
  for (const b of steine) { const v = b.a * b.b * b.h; m += v; X += v * (b.x + b.a / 2); Y += v * (b.y + b.b / 2); if (b.z === z0) p.push([b.x, b.y], [b.x + b.a, b.y], [b.x, b.y + b.b], [b.x + b.a, b.y + b.b]); }
  const h = huelle(p), s = [X / m, Y / m];
  return h.every((a, i) => { const b = h[(i + 1) % h.length]; return (b[0] - a[0]) * (s[1] - a[1]) - (b[1] - a[1]) * (s[0] - a[0]) >= 0; });
}

/**
 * Sucht den besten Plan.
 * farbregel: 'egal' | 'auto' | Farbindex der Hauptfarbe; ohne: gesperrte Farbindizes;
 * palette: typische Farbnamen des Modells [haupt, zweit, akzent], wenn nichts anderes gewünscht ist.
 */
export function plane(form, kat, frei, { farbregel = 'egal', palette = null, ohne = [], seed = 7, zeit = 3000 } = {}) {
  const ende = Date.now() + zeit, sperre = new Set(ohne), menge = kat.farben.map(() => 0), bauset = new Set(kat.bau.map((b) => b.i)), flaeche = new Map(kat.bau.map((b) => [b.i, b.a * b.b * b.h]));
  for (const k in frei) { const [f, c] = k.split('|').map(Number); if (bauset.has(f)) menge[c] += frei[k] * flaeche.get(f); }
  const klar = new Set(kat.farben.filter((f) => f.trans).map((f) => f.i)), alle = kat.farben.map((f) => f.i).filter((c) => !sperre.has(c)), voll = alle.filter((c) => !klar.has(c)).sort((a, b) => menge[b] - menge[a]);
  const da = voll.filter((c) => menge[c] > 0), opt = [], mk = (haupt, zweit, akz) => { const f = { haupt, zweit, akzent: akz, glas: [...klar].filter((c) => !sperre.has(c)).concat(zweit), dunkel: [...DUNKEL(kat).filter((c) => !sperre.has(c)), ...zweit], augen: [...DUNKEL(kat).filter((c) => !sperre.has(c)), ...voll], klar, alle: {} }; for (const z of ['haupt', 'zweit', 'akzent', 'glas', 'dunkel', 'augen']) { if (!f[z].length) f[z] = voll.length ? voll : [0]; for (const c of f[z]) f.alle[c] = 1; } return f; };
  if (farbregel === 'egal') opt.push(mk(da.length ? da : voll, da.length ? da : voll, da.length ? da : voll));
  else {
    // Zweitfarbe: genug Vorrat und guter Kontrast; Schwarz nur, wenn sonst nichts passt
    const rgb = (c) => [0, 2, 4].map((i) => parseInt(kat.farbe(c).rgb.slice(i, i + 2), 16)), weit = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) / 255;
    const gut = (a, b) => (a === b ? -1 : Math.min(menge[b], 1500) / 1500 + weit(a, b) - (kat.farbe(b).en === 'Black' ? 0.5 : 0));
    const namen = (n) => (n || []).map((x) => kat.farben.find((f) => f.name === x)?.i).filter((c) => c !== undefined && !sperre.has(c) && menge[c] > 0);
    const [ph, pz, pa] = (palette || []).map(namen), fest = farbregel !== 'auto', H = fest ? [+farbregel] : [...(ph || []), ...da.slice(0, 5)];
    for (const a of H.length ? H : [voll[0]]) {
      const Z = da.filter((c) => c !== a).sort((x, y) => gut(a, y) - gut(a, x)).slice(0, 6), z = [...(fest ? [] : pz || []).filter((c) => c !== a), ...Z, a];
      for (const b of z) { const c = [...(pa || []), ...Z].find((x) => x !== a && x !== b) ?? b; opt.push(mk([a], [b], [c, b])); }
    }
  }
  const l = [];
  if (palette && farbregel !== 'egal') { const p = new Leger(form, kat.bau, frei, opt[0], seed).start().repariere(1500, Date.now() + zeit * 0.35); if (!p.punkte) return p.fertig(form); } // zuerst die gewünschten Farben ernsthaft versuchen
  for (let i = 0; i < 3; i++) for (const f of opt) { if (l.length && Date.now() > ende - zeit * 0.45) break; const p = new Leger(form, kat.bau, frei, f, seed + i * 977).start(); if (!p.punkte) return p.fertig(form); l.push(p); }
  l.sort((a, b) => a.punkte - b.punkte);
  for (const p of l.slice(0, 3)) if (!p.repariere(4000, ende - (l.length > 1 ? zeit * 0.1 : 0)).punkte) return p.fertig(form);
  return l.sort((a, b) => a.punkte - b.punkte)[0].fertig(form);
}
const DUNKEL = (kat) => kat.farben.filter((f) => /^(Black|Dark Bluish Gray)$/.test(f.en)).map((f) => f.i);
/** Ein Stein fehlt doch: aus dem Bestand nehmen und nur dort neu planen. */
export function ohneStein(frei, b) { const o = { ...frei }, k = b.i + '|' + b.c; if (o[k] > 1) o[k]--; else delete o[k]; return o; }
