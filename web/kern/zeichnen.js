/** Zeichnet Baupläne auf eine Leinwand (isometrisch, nur 2D-Canvas). */
import { K } from './bau.js';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), S = Math.sqrt(3) / 2;
const ton = (c, g, t) => c.map((v, i) => v + (g[i] - v) * t), css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;
/** Dreht den Plan in Vierteldrehungen um die Hochachse. */
function gedreht(steine, d) {
  return steine.map((b) => {
    let { x, y, a, b: bb } = b;
    for (let i = 0; i < d; i++) [x, y, a, bb] = [-y - bb, x, bb, a];
    return { x, y, z: b.z, a, b: bb, h: b.h, q: b };
  });
}
/**
 * opt: bis (Anzahl sichtbarer Schritte), drehung 0..3, grund (Hintergrund-RGB zum Abblassen), marke (Stein), rand
 * Gibt eine Funktion zurück, die zu einem Bildpunkt den Stein liefert.
 */
export function zeichnePlan(g, W, H, plan, kat, { bis = Infinity, drehung = 0, grund = [246, 242, 230], marke = null, rand = 14 } = {}) {
  g.clearRect(0, 0, W, H);
  const alle = gedreht(plan.steine, drehung);
  if (!alle.length) return () => null;
  // Blick von vorn oben: x nach rechts unten, y nach links unten
  const pr = (x, y, z) => [(x - y) * S, (x + y) * 0.5 - z * 0.4];
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const s of alle) for (const [x, y] of [[s.x, s.y], [s.x + s.a, s.y], [s.x, s.y + s.b], [s.x + s.a, s.y + s.b]]) for (const z of [s.z, s.z + s.h + 0.6]) {
    const q = pr(x, y, z); a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]);
  }
  const s = Math.min((W - 2 * rand) / (b - a), (H - 2 * rand) / (d - c));
  const P = (x, y, z) => { const q = pr(x, y, z); return [(q[0] - (a + b) / 2) * s + W / 2, (q[1] - (c + d) / 2) * s + H / 2]; };
  const da = alle.filter((q) => q.q.s < bis), occ = new Map(), letzte = Math.min(bis, plan.schritte) - 1, blass = bis <= plan.schritte, zellen = [];
  for (const q of da) for (let z = 0; z < q.h; z++) for (let i = 0; i < q.a; i++) for (let j = 0; j < q.b; j++) { occ.set(K(q.x + i, q.y + j, q.z + z), q); zellen.push([q.x + i, q.y + j, q.z + z, q]); }
  // Zelle für Zelle von hinten nach vorn, je Platte: so stimmt die Verdeckung immer
  zellen.sort((m, n) => m[2] - n[2] || m[0] + m[1] - n[0] - n[1]);
  const poly = (p, f) => { g.beginPath(); p.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = f; g.lineWidth = 0.7; g.stroke(); };
  for (const [x, y, z, q] of zellen) {
    const at = (i, j, k) => occ.get(K(x + i, y + j, z + k)), r = at(1, 0, 0), l = at(0, 1, 0), o = at(0, 0, 1);
    if (r && l && o) continue;
    const f = kat.farbe(q.q.c), h = hex(f.hex), alt = blass && q.q.s < letzte ? 0.58 : 0, m = q.q === marke, al = f.trans ? 0.72 : 1;
    const lin = q.q.fehlt ? '#e0007a' : m ? '#111' : `rgba(0,0,0,${alt ? 0.22 : 0.5})`, lw = q.q.fehlt || m ? 2 : Math.max(0.6, s * 0.05);
    const F = (t, w) => css(ton(ton(h, w, t), grund, alt), al), L = (p, u) => { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(u[0], u[1]); g.strokeStyle = lin; g.lineWidth = lw; g.stroke(); };
    const A = P(x, y, z + 1), B = P(x + 1, y, z + 1), C = P(x + 1, y + 1, z + 1), D = P(x, y + 1, z + 1), B0 = P(x + 1, y, z), C0 = P(x + 1, y + 1, z), D0 = P(x, y + 1, z), unten = at(0, 0, -1) !== q;
    if (!r) { poly([B, C, C0, B0], F(0.3, [0, 0, 0])); if (unten) L(B0, C0); if (l !== q) L(C, C0); if (at(0, -1, 0) !== q) L(B, B0); }
    if (!l) { poly([D, C, C0, D0], F(0.15, [0, 0, 0])); if (unten) L(D0, C0); if (at(-1, 0, 0) !== q) L(D, D0); if (r !== q) L(C, C0); }
    if (o) continue;
    poly([A, B, C, D], F(0.07, [255, 255, 255]));
    if (s > 3) { // Noppe
      const m2 = P(x + 0.5, y + 0.5, z + 1), R = s * 0.36, rh = s * 0.17;
      g.beginPath(); g.ellipse(m2[0], m2[1], R, R * 0.58, 0, 0, 7); g.fillStyle = F(0.3, [0, 0, 0]); g.fill(); g.fillRect(m2[0] - R, m2[1] - rh, 2 * R, rh);
      g.beginPath(); g.ellipse(m2[0], m2[1] - rh, R, R * 0.58, 0, 0, 7); g.fillStyle = F(0.18, [255, 255, 255]); g.fill();
      if (s > 7) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.5; g.stroke(); }
    }
    if (at(-1, 0, 0) !== q) L(A, D); if (r !== q) L(B, C); if (at(0, -1, 0) !== q) L(A, B); if (l !== q) L(D, C);
  }
  return (px, py) => { // Bildpunkt → vorderster Stein
    let best = null, bt = -1e9;
    for (const q of da) for (let i = 0; i < q.a; i++) for (let j = 0; j < q.b; j++) {
      const x = q.x + i, y = q.y + j, p = [P(x, y, q.z + q.h), P(x + 1, y, q.z + q.h), P(x + 1, y, q.z), P(x + 1, y + 1, q.z), P(x, y + 1, q.z), P(x, y + 1, q.z + q.h)];
      let drin = false;
      for (let u = 0, v = 5; u < 6; v = u++) if (p[u][1] > py !== p[v][1] > py && px < ((p[v][0] - p[u][0]) * (py - p[u][1])) / (p[v][1] - p[u][1]) + p[u][0]) drin = !drin;
      const t = x + y + (q.z + q.h) * 0.8; if (drin && t > bt) { bt = t; best = q.q; }
    }
    return best;
  };
}
/** Kleines Bild eines einzelnen Grundsteins. */
export function zeichneStein(g, W, H, t, farbe, kat) {
  return zeichnePlan(g, W, H, { schritte: 1, steine: [{ x: 0, y: 0, z: 0, a: t.b, b: t.a, h: t.h, i: t.i, c: farbe, s: 0 }] }, kat, { rand: 4 });
}
