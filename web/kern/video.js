/** Verfolgt den Boden über Videobilder hinweg: Merkmale, Abgleich, robuste Homographie. */
import { homographie, abb, umkehr } from './bild.js';
const PR = 4; // Radius der Merkmalsflecken
function glatt(g) { // 5er-Binomialfilter
  const { w, h, d } = g, t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, a = (i) => d[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[k] = (a(-2) + 4 * a(-1) + 6 * d[k] + 4 * a(1) + a(2)) / 16; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, a = (i) => t[Math.min(h - 1, Math.max(0, y + i)) * w + x]; o[k] = (a(-2) + 4 * a(-1) + 6 * t[k] + 4 * a(1) + a(2)) / 16; }
  return { w, h, d: o };
}
/** Ecken (Shi-Tomasi) gleichmässig verteilt, mit normiertem 9×9-Fleck als Beschreibung. */
export function merkmale(g0, proFeld = 6, feld = 40) {
  const g = glatt(g0), { w, h, d } = g, n = w * h, xx = new Float32Array(n), yy = new Float32Array(n), xy = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, a = d[k + 1] - d[k - 1], b = d[k + w] - d[k - w]; xx[k] = a * a; yy[k] = b * b; xy[k] = a * b; }
  const sum = (q) => { const s = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += q[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + r; } } return s; };
  const A = sum(xx), B = sum(yy), C = sum(xy), R = 3, bx = (s, x, y) => s[(y + R + 1) * (w + 1) + x + R + 1] - s[(y - R) * (w + 1) + x + R + 1] - s[(y + R + 1) * (w + 1) + x - R] + s[(y - R) * (w + 1) + x - R], E = new Float32Array(n), m = PR * 2 + 2;
  for (let y = m; y < h - m; y++) for (let x = m; x < w - m; x++) { const a = bx(A, x, y), b = bx(B, x, y), c = bx(C, x, y); E[y * w + x] = (a + b) / 2 - Math.sqrt(((a - b) / 2) ** 2 + c * c); }
  const P = [];
  for (let fy = 0; fy < h; fy += feld) for (let fx = 0; fx < w; fx += feld) {
    const l = []; for (let y = Math.max(m, fy); y < Math.min(h - m, fy + feld); y++) for (let x = Math.max(m, fx); x < Math.min(w - m, fx + feld); x++) { const k = y * w + x, v = E[k]; if (v > 40 && v >= E[k - 1] && v > E[k + 1] && v >= E[k - w] && v > E[k + w] && v >= E[k - w - 1] && v > E[k + w + 1]) l.push([v, x, y]); }
    l.sort((a, b) => b[0] - a[0]); l.slice(0, proFeld).forEach((q, i) => P.push([...q, i]));
  }
  const L = P.map(([, x, y, rang]) => {
    const f = new Float32Array(81); let s = 0, i = 0; for (let v = -PR; v <= PR; v++) for (let u = -PR; u <= PR; u++) { const q = d[(y + 2 * v) * w + x + 2 * u] ?? 0; f[i++] = q; s += q; }
    s /= 81; let e = 0; for (i = 0; i < 81; i++) { f[i] -= s; e += f[i] * f[i]; } e = Math.sqrt(e) || 1; for (i = 0; i < 81; i++) f[i] /= e; return { x, y, f, rang };
  }); L.glatt = g; return L;
}
/** Beschreibt jedes Merkmal durch die Kantenrichtungen seiner Umgebung (4×4 Felder, 8 Richtungen), ausgerichtet nach der stärksten Richtung. */
function beschreibe(M) {
  if (M.r) return M.r; const { w, h, d } = M.glatt, G = new Float32Array(w * h), W = new Float32Array(w * h), T = 2 * Math.PI;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x, a = d[k + 1] - d[k - 1], b = d[k + w] - d[k - w]; G[k] = Math.hypot(a, b); W[k] = Math.atan2(b, a); }
  const R = 9, raus = []; for (const p of M) { if (p.rang > 2) continue; // die stärksten je Feld genügen und sparen viel Zeit
    const hist = new Float32Array(36); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const x = p.x + u, y = p.y + v; if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; const k = y * w + x; hist[Math.floor(((W[k] + T) % T) / T * 36) % 36] += G[k] * Math.exp(-(u * u + v * v) / 60); }
    const H = hist.map((_, i) => hist[(i + 35) % 36] + 2 * hist[i] + hist[(i + 1) % 36]), m = Math.max(...H);
    for (let i = 0; i < 36; i++) { // auch eine zweite, fast gleich starke Richtung gilt
      if (H[i] < m * 0.8 || H[i] < H[(i + 35) % 36] || H[i] <= H[(i + 1) % 36]) continue; const t = ((i + 0.5) / 36) * T, c = Math.cos(t), s = Math.sin(t), f = new Float32Array(128);
      for (let v = -11; v <= 11; v++) for (let u = -11; u <= 11; u++) {
        const x = Math.round(p.x + u * c - v * s), y = Math.round(p.y + u * s + v * c); if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; const k = y * w + x, g = G[k] * Math.exp(-(u * u + v * v) / 128), X = (u + 11.5) / 23 * 4 - 0.5, Y = (v + 11.5) / 23 * 4 - 0.5, o = (((W[k] - t + 2 * T) % T) / T) * 8, x0 = Math.floor(X), y0 = Math.floor(Y), o0 = Math.floor(o);
        for (let q = 0; q < 8; q++) { const a = x0 + (q & 1), b = y0 + ((q >> 1) & 1), e = o0 + (q >> 2); if (a < 0 || b < 0 || a > 3 || b > 3) continue; f[(b * 4 + a) * 8 + (e % 8)] += g * (1 - Math.abs(X - a)) * (1 - Math.abs(Y - b)) * (1 - Math.abs(o - e)); }
      }
      let e = 0; for (const z of f) e += z; e ||= 1; for (let j = 0; j < 128; j++) f[j] = Math.sqrt(f[j] / e); raus.push({ x: p.x, y: p.y, f }); // Hellinger-Mass
    }
  }
  M.glatt = null; return (M.r = raus);
}
/** Erkennt dieselbe Stelle auch gedreht, aus anderer Höhe oder Tage später wieder. Schätzt a → b aus Merkmalen im ganzen Bild. */
export function wiedererkennen(MA, MB, zufall = Math.random) {
  const A = beschreibe(MA), B = beschreibe(MB), beste = (P, Q) => P.map((p) => { let b1 = -1, b2 = -1, q = -1; for (let i = 0; i < Q.length; i++) { const f = Q[i].f; let s = 0; for (let j = 0; j < 128; j++) s += p.f[j] * f[j]; if (s > b1) { if (q < 0 || Math.hypot(Q[q].x - Q[i].x, Q[q].y - Q[i].y) > 3) b2 = b1; b1 = s; q = i; } else if (s > b2 && Math.hypot(Q[q].x - Q[i].x, Q[q].y - Q[i].y) > 3) b2 = s; } return 1 - b1 < 0.72 * (1 - b2) ? q : -1; });
  const paare = [], schon = new Set(); beste(A, B).forEach((q, i) => { if (q < 0) return; const k = [A[i].x, A[i].y, B[q].x, B[q].y].join(); if (!schon.has(k)) { schon.add(k); paare.push([[A[i].x, A[i].y], [B[q].x, B[q].y]]); } }); if (paare.length < 10) return null;
  let gut = []; for (let n = 0; n < 1500; n++) { // Drehung, Grösse und Verschiebung aus zwei Paaren
    const [p, q] = paare[Math.floor(zufall() * paare.length)], [u, v] = paare[Math.floor(zufall() * paare.length)], dx = u[0] - p[0], dy = u[1] - p[1], l = dx * dx + dy * dy; if (l < 900) continue; const ex = v[0] - q[0], ey = v[1] - q[1], a = (dx * ex + dy * ey) / l, b = (dx * ey - dy * ex) / l, m = Math.hypot(a, b); if (m < 0.4 || m > 2.5) continue;
    const g = paare.filter(([s, t]) => { const x = s[0] - p[0], y = s[1] - p[1]; return Math.hypot(q[0] + a * x - b * y - t[0], q[1] + b * x + a * y - t[1]) < 4 + 0.05 * Math.hypot(x, y); }); if (g.length > gut.length) gut = g;
  }
  if (gut.length < 9) return null; let H = null; for (let i = 0; i < 5; i++) { const G = homographie(gut.map((q) => q[0]), gut.map((q) => q[1])); if (!G) return null; H = G; const g = paare.filter(([s, t]) => { const c = abb(H, ...s); return Math.hypot(c[0] - t[0], c[1] - t[1]) < 3; }); if (g.length < 9) return null; gut = g; }
  const x = gut.map((q) => q[0][0]), y = gut.map((q) => q[0][1]), breit = Math.min(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); return { H, paare: paare.length, drin: gut.length, breit };
}
/** Paart Merkmale zweier Bilder und schätzt die Abbildung a → b. weit = grösste erwartete Verschiebung. */
export function abgleich(A, B, weit = 160, vor = null, zufall = Math.random) {
  const paare = [];
  for (const p of A) {
    const [ex, ey] = vor ? abb(vor, p.x, p.y) : [p.x, p.y]; let b1 = -1, b2 = -1, q = null;
    for (const o of B) { if (Math.abs(o.x - ex) > weit || Math.abs(o.y - ey) > weit) continue; let s = 0; for (let i = 0; i < 81; i++) s += p.f[i] * o.f[i]; if (s > b1) { b2 = b1; b1 = s; q = o; } else if (s > b2) b2 = s; }
    if (q && b1 > 0.75 && 1 - b1 < 0.8 * (1 - b2)) paare.push([[p.x, p.y], [q.x, q.y]]);
  }
  if (paare.length < 10) return null;
  const drin = (H) => paare.filter(([a, b]) => { const c = abb(H, a[0], a[1]); return Math.abs(c[0] - b[0]) < 2.2 && Math.abs(c[1] - b[1]) < 2.2; }); let best = [];
  for (let i = 0; i < 700; i++) {
    const s = new Set(); while (s.size < 4) s.add(Math.floor(zufall() * paare.length)); const v = [...s].map((k) => paare[k]), H = homographie(v.map((q) => q[0]), v.map((q) => q[1]));
    if (!H || H.some((x) => !isFinite(x)) || Math.abs(H[6]) > 0.003 || Math.abs(H[7]) > 0.003) continue; const d = H[0] * H[4] - H[1] * H[3]; if (d < 0.4 || d > 2.5) continue;
    const l = drin(H); if (l.length > best.length) best = l; if (best.length > paare.length * 0.85 && i > 60) break;
  }
  if (best.length < Math.max(10, paare.length * 0.25)) return null;
  let H = null; for (let i = 0; i < 3; i++) { const G = homographie(best.map((q) => q[0]), best.map((q) => q[1])); if (!G) break; H = G; const l = drin(H); if (l.length < 8) break; best = l; }
  return H && { H, paare: paare.length, drin: best.length };
}
/**
 * Wählt aus {H (Bild → Boden), bild, schaerfe, weite} die Bilder, die zusammen allen Boden möglichst scharf und nah zeigen.
 * Jedes Feld soll am liebsten zweimal vorkommen, dann mitteln sich Fehler beim Benennen.
 */
export function schluesselbilder(L, max = 24) {
  if (L.length < 2) return L.slice(); const W = L.map((l) => l.weite).sort((a, b) => a - b), z = W[W.length >> 1] / 14, gut = L.map((l) => l.schaerfe).sort((a, b) => b - a)[L.length >> 2] || 1, felder = new Map();
  const sicht = L.map((l) => {
    const { w, h } = l.bild, e = [[0, 0], [w, 0], [w, h], [0, h]].map((p) => abb(l.H, ...p)), x0 = Math.min(...e.map((p) => p[0])), x1 = Math.max(...e.map((p) => p[0])), y0 = Math.min(...e.map((p) => p[1])), y1 = Math.max(...e.map((p) => p[1])), Hi = umkehr(l.H), o = [], q = Math.min(1, l.schaerfe / gut) * Math.min(1, (1.6 * W[W.length >> 1]) / l.weite);
    if ((x1 - x0) / z > 200 || (y1 - y0) / z > 200) return o; for (let y = Math.floor(y0 / z); y <= y1 / z; y++) for (let x = Math.floor(x0 / z); x <= x1 / z; x++) { const [u, v] = abb(Hi, (x + 0.5) * z, (y + 0.5) * z), r = Math.min(u, v, w - u, h - v) / w; if (r > 0) o.push([x + '|' + y, q * Math.min(1, 0.4 + r * 10)]); } return o; // am Bildrand sind Teile oft angeschnitten
  });
  const wert = (i) => { let g = 0; for (const [k, q] of sicht[i]) { const f = felder.get(k); g += f ? Math.max(0, q - f[0]) + (f[1] < 2 ? 0.25 * q : 0) : q; } return g; }, wahl = new Set(); let erst = 0;
  while (wahl.size < max) { let b = -1, m = 0; for (let i = 0; i < L.length; i++) if (!wahl.has(i)) { const g = wert(i); if (g > m) { m = g; b = i; } } if (b < 0 || m < erst * 0.03) break; erst ||= m; wahl.add(b); for (const [k, q] of sicht[b]) { const f = felder.get(k); if (f) { f[0] = Math.max(f[0], q); f[1]++; } else felder.set(k, [q, 1]); } }
  return L.filter((_, i) => wahl.has(i));
}
