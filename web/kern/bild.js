/**
 * Bildrechnung ohne Oberfläche. Ein Bild ist {w,h,d} mit d = RGBA-Bytes (wie ImageData).
 * Boden-Koordinaten sind immer Millimeter.
 */
export const abb = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
export function umkehr(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  if (Math.abs(D) < 1e-14) return null;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / D);
}
export const mal = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
function loese(A, b) { // Gauss mit Pivot
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-12) return null;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (f) { for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
  }
  for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= A[i][c] * b[c]; b[i] /= A[i][i]; }
  return b;
}
/** Homographie von → nach aus mindestens 4 Punktpaaren (kleinste Quadrate, normalisiert). */
export function homographie(von, nach) {
  const norm = (p) => { let x = 0, y = 0, s = 0; for (const q of p) { x += q[0]; y += q[1]; } x /= p.length; y /= p.length; for (const q of p) s += Math.hypot(q[0] - x, q[1] - y); s = Math.SQRT2 * p.length / (s || 1); return [s, 0, -s * x, 0, s, -s * y, 0, 0, 1]; };
  const T = norm(von), U = norm(nach), A = Array.from({ length: 8 }, () => new Array(8).fill(0)), b = new Array(8).fill(0);
  for (let i = 0; i < von.length; i++) {
    const [x, y] = abb(T, von[i][0], von[i][1]), [u, v] = abb(U, nach[i][0], nach[i][1]);
    for (const [r, t] of [[[x, y, 1, 0, 0, 0, -u * x, -u * y], u], [[0, 0, 0, x, y, 1, -v * x, -v * y], v]]) for (let j = 0; j < 8; j++) { b[j] += r[j] * t; for (let k = 0; k < 8; k++) A[j][k] += r[j] * r[k]; }
  }
  const h = loese(A, b); if (!h) return null;
  const H = mal(umkehr(U), mal([...h, 1], T)); return H.map((v) => v / H[8]);
}
/** Verkleinert durch Mitteln auf höchstens max Pixel Kantenlänge. */
export function kleiner(b, max) {
  const f = Math.max(b.w, b.h) / max; if (f <= 1) return { ...b, f: 1 };
  const w = Math.round(b.w / f), h = Math.round(b.h / f), d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * f), y1 = Math.min(b.h, Math.max(y0 + 1, Math.floor((y + 1) * f)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * f), x1 = Math.min(b.w, Math.max(x0 + 1, Math.floor((x + 1) * f))); let r = 0, g = 0, c = 0, n = 0;
      for (let j = y0; j < y1; j++) for (let i = x0, k = (j * b.w + x0) * 4; i < x1; i++, k += 4) { r += b.d[k]; g += b.d[k + 1]; c += b.d[k + 2]; n++; }
      const o = (y * w + x) * 4; d[o] = r / n; d[o + 1] = g / n; d[o + 2] = c / n; d[o + 3] = 255;
    }
  }
  return { w, h, d, f };
}
export function huelle(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), l = [], u = [];
  for (const q of p) { while (l.length > 1 && c(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop(); l.push(q); }
  for (const q of p.reverse()) { while (u.length > 1 && c(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); }
  return l.slice(0, -1).concat(u.slice(0, -1));
}
const flaeche = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(s) / 2; };
function viereck(h) { // Hülle vereinfachen: immer die kürzeste Kante durch Verlängern der Nachbarn ersetzen
  h = h.slice();
  const schnitt = (a, b, c, d) => { const D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; };
  while (h.length > 4) {
    let best = null, bf = 1e18; const n = h.length;
    for (let i = 0; i < n; i++) { // Kante i..i+1 entfernen
      const a = h[(i + n - 1) % n], b = h[i], c = h[(i + 1) % n], d = h[(i + 2) % n], s = schnitt(a, b, d, c); if (!s) continue;
      const t = (s[0] - b[0]) * (b[0] - a[0]) + (s[1] - b[1]) * (b[1] - a[1]), u = (s[0] - c[0]) * (c[0] - d[0]) + (s[1] - c[1]) * (c[1] - d[1]); if (t < -1e-6 || u < -1e-6) continue;
      const f = flaeche([b, s, c]); if (f < bf) { bf = f; best = [i, s]; }
    }
    if (!best) return null;
    const [i, s] = best; if (i === h.length - 1) { h[i] = s; h.shift(); } else h.splice(i, 2, s);
  }
  return h.length === 4 ? h : null;
}
/**
 * Viereck aus den vier stärksten Geraden im Umriss. Ein Teil, das am Blatt liegt, erzeugt nur kurze
 * Umrissstücke und kann darum – anders als bei der Hülle – keine Ecke verschieben.
 */
function geradenViereck(rand) {
  let P = rand.length > 480 ? rand.filter((_, i) => i % Math.ceil(rand.length / 480) === 0) : rand.slice(), z = 7; const n = P.length, G = [];
  const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
  while (G.length < 7 && P.length > 12) {
    let best = null, bz = 0;
    for (let v = 0; v < 500; v++) {
      const a = P[(zufall() * P.length) | 0], b = P[(zufall() * P.length) | 0], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 14) continue;
      let c = 0; for (const k of P) if (Math.abs((k[0] - a[0]) * dy - (k[1] - a[1]) * dx) < l * 0.9) c++; if (c > bz) { bz = c; best = [a, [dx / l, dy / l]]; }
    }
    if (!best || bz < Math.max(8, n * 0.03)) break;
    const [a, u] = best, I = P.filter((k) => Math.abs((k[0] - a[0]) * u[1] - (k[1] - a[1]) * u[0]) < 1.1), sx = I.reduce((s, k) => s + k[0], 0) / I.length, sy = I.reduce((s, k) => s + k[1], 0) / I.length;
    let xx = 0, xy = 0, yy = 0; for (const k of I) { xx += (k[0] - sx) ** 2; xy += (k[0] - sx) * (k[1] - sy); yy += (k[1] - sy) ** 2; } const w = 0.5 * Math.atan2(2 * xy, xx - yy);
    G.push({ p: [sx, sy], u: [Math.cos(w), Math.sin(w)], z: bz }); P = P.filter((k) => Math.abs((k[0] - a[0]) * u[1] - (k[1] - a[1]) * u[0]) >= 1.8);
  }
  const par = (g, h) => Math.abs(g.u[0] * h.u[0] + g.u[1] * h.u[1]), kreuz = (g, h) => { const D = g.u[0] * h.u[1] - g.u[1] * h.u[0], t = ((h.p[0] - g.p[0]) * h.u[1] - (h.p[1] - g.p[1]) * h.u[0]) / D; return [g.p[0] + t * g.u[0], g.p[1] + t * g.u[1]]; };
  const paare = []; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) if (par(G[i], G[j]) > 0.8 && Math.abs((G[j].p[0] - G[i].p[0]) * G[i].u[1] - (G[j].p[1] - G[i].p[1]) * G[i].u[0]) > 20) paare.push([G[i], G[j]]);
  let gut = null, gz = 0;
  for (const [a, b] of paare) for (const [c, d] of paare) { if (par(a, c) > 0.75 || par(b, d) > 0.75 || par(a, d) > 0.75 || par(b, c) > 0.75) continue; const v = a.z + b.z + c.z + d.z; if (v > gz) { gz = v; gut = [kreuz(a, c), kreuz(c, b), kreuz(b, d), kreuz(d, a)]; } }
  if (!gut) return null; let f = 0; for (let i = 0; i < 4; i++) f += gut[i][0] * gut[(i + 1) % 4][1] - gut[(i + 1) % 4][0] * gut[i][1]; return f < 0 ? gut.reverse() : gut;
}
/** Sucht das weisse A4-Blatt. Gibt die vier Ecken in Bildpixeln zurück oder null. */
export function findeA4(bild, fein = 560) {
  const b = kleiner(bild, fein), n = b.w * b.h, V = new Float32Array(n), S = new Float32Array(n), kand = [], L = new Uint8Array(n), st = new Int32Array(n), xl = new Int16Array(b.h), xr = new Int16Array(b.h), yo = new Int16Array(b.w), yu = new Int16Array(b.w);
  // Im Schatten oder bei gemischtem Licht ist Papier nicht weiss, sondern bläulich. Dann hebt es sich nur im Blau vom Boden ab.
  for (const blau of [false, true]) { const hist = [];
  if (blau) for (let i = 0; i < n; i++) { const r = b.d[i * 4], g = b.d[i * 4 + 1], c = b.d[i * 4 + 2]; V[i] = c; S[i] = c >= g - 4 && g >= r - 6 ? 0.55 * ((c - Math.min(r, g)) / (c + 1)) : 1; if (i % 7 === 0) hist.push(c); }
  else for (let i = 0; i < n; i++) { const r = b.d[i * 4], g = b.d[i * 4 + 1], c = b.d[i * 4 + 2], mx = Math.max(r, g, c), mn = Math.min(r, g, c); V[i] = mn; S[i] = (mx - mn) / (mx + 1); if (i % 7 === 0) hist.push(mn); }
  hist.sort((x, y) => x - y); const pz = (q) => hist[Math.floor(q * (hist.length - 1))];
  const u0 = pz(0.4), o0 = pz(0.97), hell = [...new Set([0.45, 0.6, 0.72, 0.82, 0.9].map(pz).concat([1, 2, 3, 4, 5, 6, 7, 8].map((i) => Math.round(u0 + ((o0 - u0) * i) / 9))))].sort((x, y) => x - y).filter((v, i, l) => !i || v - l[i - 1] > 2);
  const schon = new Set(); // dieselbe Fläche kommt bei vielen Schwellen wieder
  for (const sat of blau ? [0.12, 0.24] : [0.07, 0.12, 0.18, 0.3]) for (const v of hell) {
    if (v < 60) continue;
    for (let i = 0; i < n; i++) L[i] = V[i] >= v && S[i] <= sat ? 1 : 0;
    for (let i = 0; i < n; i++) {
      if (L[i] !== 1) continue; let top = 0, a = 0, rand = 0; st[top++] = i; L[i] = 2; xr.fill(-1); yu.fill(-1); let s0 = 0, s1 = 0, s2 = 0;
      while (top) {
        const k = st[--top], x = k % b.w, y = (k / b.w) | 0; a++; s0 += b.d[k * 4]; s1 += b.d[k * 4 + 1]; s2 += b.d[k * 4 + 2]; if (!x || !y || x === b.w - 1 || y === b.h - 1) rand++;
        if (xr[y] < 0) xl[y] = xr[y] = x; else if (x < xl[y]) xl[y] = x; else if (x > xr[y]) xr[y] = x;
        if (yu[x] < 0) yo[x] = yu[x] = y; else if (y < yo[x]) yo[x] = y; else if (y > yu[x]) yu[x] = y;
        if (x > 0 && L[k - 1] === 1) { L[k - 1] = 2; st[top++] = k - 1; } if (x < b.w - 1 && L[k + 1] === 1) { L[k + 1] = 2; st[top++] = k + 1; }
        if (y > 0 && L[k - b.w] === 1) { L[k - b.w] = 2; st[top++] = k - b.w; } if (y < b.h - 1 && L[k + b.w] === 1) { L[k + b.w] = 2; st[top++] = k + b.w; }
      }
      if (a < n * 0.006 || a > n * 0.7 || rand > Math.sqrt(a) * 0.25) continue;
      const kz = i + ':' + Math.round((a / n) * 1500); if (schon.has(kz)) continue; schon.add(kz);
      const sum = [s0, s1, s2], p = []; for (let y = 0; y < b.h; y++) if (xr[y] >= 0) p.push([xl[y], y], [xr[y] + 1, y], [xl[y], y + 1], [xr[y] + 1, y + 1]);
      const hu = huelle(p); if (a < 0.5 * flaeche(hu)) continue; // zerfranster Fleck, kein Papier
      const rand4 = p; for (let x = 0; x < b.w; x++) if (yu[x] >= 0) rand4.push([x + 0.5, yo[x]], [x + 0.5, yu[x] + 1]);
      for (const q of [geradenViereck(rand4), viereck(hu)]) {
        if (!q || q.some((e) => !(e[0] > -b.w && e[1] > -b.h && e[0] < 2 * b.w && e[1] < 2 * b.h))) continue;
        const F = flaeche(q), voll = a / F, se = q.map((e, j) => Math.hypot(e[0] - q[(j + 1) % 4][0], e[1] - q[(j + 1) % 4][1])), l1 = (se[0] + se[2]) / 2, l2 = (se[1] + se[3]) / 2, ver = Math.max(l1, l2) / Math.min(l1, l2);
        const schief = Math.max(Math.abs(se[0] - se[2]) / l1, Math.abs(se[1] - se[3]) / l2); if (voll < 0.82 || voll > 1.2 || ver > 2.4 || schief > 0.55) continue;
        const hellw = (sum[0] + sum[1] + sum[2]) / 3 / a / 255, punkte = 3 - Math.abs(1 - voll) * 3 - Math.abs(Math.log(ver / 1.414)) * 2.2 - schief + Math.min(0.5, Math.sqrt(a / n)) + hellw - sat; if (punkte > 1.9) kand.push({ punkte, q, w3: sum.map((v) => v / a) });
      }
    }
  }
  }
  // Die Helligkeitsschwelle kann das Blatt im Schatten anschneiden. Darum zählt, wo ringsum eine echte Kante liegt.
  kand.sort((a, b2) => b2.punkte - a.punkte); const wahl = []; for (const k of kand) if (wahl.length < 14 && !wahl.some((o) => o.q.every((p, i) => Math.hypot(p[0] - k.q[i][0], p[1] - k.q[i][1]) < 1.5))) wahl.push(k);
  let gut = null; for (const k of wahl) { const halt = [], e = verfeinere(bild, k.q.map((p) => [p[0] * b.f, p[1] * b.f]), b.f * 3 + 3, halt, k.w3), fehler = kameraFehler(e, bild.w, bild.h), wert = k.punkte + 2.5 * Math.min(...halt) + halt.reduce((s, v) => s + v, 0) / 4 - 6 * Math.max(0, Math.min(0.5, fehler - 0.04)); if (!gut || wert > gut.wert) gut = { wert, e, halt, fehler }; }
  return gut && gut.wert > 3 ? Object.assign(gut.e, { halt: Math.min(...gut.halt), fehler: gut.fehler }) : null;
}
/** Passen die Ecken zu einem A4-Blatt vor einer echten Kamera? 0 = genau, ab etwa 0.15 kaum möglich. */
export function kameraFehler(ecken, w, h) {
  const G = umkehr(massstab(ecken)); let best = 9; // mm → Bild
  for (const f of [0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.35, 1.6, 2, 3, 8]) {
    const F = f * Math.max(w, h), sp = [0, 1].map((i) => [(G[i] - (w / 2) * G[6 + i]) / F, (G[3 + i] - (h / 2) * G[6 + i]) / F, G[6 + i]]), [a, b] = sp, la = Math.hypot(...a), lb = Math.hypot(...b), e = Math.max(Math.abs(Math.log(la / lb)), Math.abs((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb))); if (e < best) best = e;
  }
  return best;
}
/**
 * Blickwinkel: Wie weit verschiebt sich ein Punkt je mm Höhe auf dem Boden, vom Bild aus gesehen? H: Bild → mm.
 * Gibt eine Funktion (x, y in mm) → [sx, sy] zurück; 0 = senkrecht von oben.
 */
export function blick(bild, H, f = 0.78) {
  const G = umkehr(H), F = f * Math.max(bild.w, bild.h), [a, b, t] = [0, 1, 2].map((i) => [(G[i] - (bild.w / 2) * G[6 + i]) / F, (G[3 + i] - (bild.h / 2) * G[6 + i]) / F, G[6 + i]]), l = (Math.hypot(...a) + Math.hypot(...b)) / 2;
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pr = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], X = -pr(a, t) / (l * l), Y = -pr(b, t) / (l * l), Z = Math.abs(pr(c, t)) / (l * l * l); // Ort und Höhe der Kamera in mm
  return (x, y) => { const u = [(x - X) / Z, (y - Y) / Z], m = Math.hypot(...u), k = m > 0.95 ? 0.95 / m : 1; return Number.isFinite(m) ? [u[0] * k, u[1] * k] : [0, 0]; };
}
/** Blattkanten in voller Auflösung nachmessen. */
export function verfeinere(b, ecken, w, halt = [], papier = [255, 255, 255]) {
  const W3 = papier.map((v) => Math.max(...papier) / Math.max(v, 1));
  const hell = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= b.w || y >= b.h) return -1; const k = (y * b.w + x) * 4; return Math.min(b.d[k] * W3[0], b.d[k + 1] * W3[1], b.d[k + 2] * W3[2]); }; // Papier zählt als weiss
  const mx = ecken.reduce((s, e) => s + e[0], 0) / 4, my = ecken.reduce((s, e) => s + e[1], 0) / 4, linien = [];
  for (let i = 0; i < 4; i++) {
    const p = ecken[i], q = ecken[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L; if (nx * (mx - p[0]) + ny * (my - p[1]) > 0) { nx = -nx; ny = -ny; }
    let pk = [];
    for (let t = 0.06; t <= 0.941; t += 0.02) {
      const x = p[0] + t * (q[0] - p[0]), y = p[1] + t * (q[1] - p[1]); let bg = 6, bo = null;
      for (let o = -w; o <= w; o += 0.5) { let g = 0, ok = true; for (const e of [1, 2, 3]) { const a = hell(x + nx * (o - e), y + ny * (o - e)), c = hell(x + nx * (o + e), y + ny * (o + e)); if (a < 0 || c < 0) ok = false; g += a - c; } if (ok && g / 3 > bg) { bg = g / 3; bo = o; } }
      if (bo !== null) pk.push([x + nx * bo, y + ny * bo]);
    }
    // Gerade mit den meisten Kantenpunkten; an beiden Enden darf sie nicht weiter als das Suchband von der groben Kante weg
    let g = null, bz = 0; const ab = (x) => (x[0] - p[0]) * nx + (x[1] - p[1]) * ny, an = (x) => ((x[0] - p[0]) * (q[0] - p[0]) + (x[1] - p[1]) * (q[1] - p[1])) / L, P = pk.map((k) => [an(k), ab(k)]);
    for (let a = 0; a < P.length; a++) for (let c = a + 1; c < P.length; c++) { const d = P[c][0] - P[a][0]; if (d < L * 0.25) continue; const m = (P[c][1] - P[a][1]) / d, n = P[a][1] - m * P[a][0]; if (Math.abs(n) > w || Math.abs(n + m * L) > w) continue; let z = 0; for (const k of P) if (Math.abs(k[1] - n - m * k[0]) < 1.5) z++; if (z > bz) { bz = z; g = [m, n]; } }
    if (bz < 8 || bz < P.length * 0.4) g = null;
    else { // Ausgleichsgerade durch die passenden Punkte
      const I = P.filter((k) => Math.abs(k[1] - g[1] - g[0] * k[0]) < 1.5), sx = I.reduce((s, k) => s + k[0], 0) / I.length, sy = I.reduce((s, k) => s + k[1], 0) / I.length, m = I.reduce((s, k) => s + (k[0] - sx) * (k[1] - sy), 0) / I.reduce((s, k) => s + (k[0] - sx) ** 2, 0), n = sy - m * sx, pt = (t) => [p[0] + (t * (q[0] - p[0])) / L + nx * (n + m * t), p[1] + (t * (q[1] - p[1])) / L + ny * (n + m * t)]; g = [pt(0), pt(L)];
    }
    halt.push(g ? bz / 45 : 0); linien.push(g || [p, q]);
  }
  const o = [];
  for (let i = 0; i < 4; i++) { const [a, b2] = linien[(i + 3) % 4], [c, d] = linien[i], D = (b2[0] - a[0]) * (d[1] - c[1]) - (b2[1] - a[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-6) return ecken; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D, s = [a[0] + t * (b2[0] - a[0]), a[1] + t * (b2[1] - a[1])]; o.push(Math.hypot(s[0] - ecken[i][0], s[1] - ecken[i][1]) < w * 3 ? s : ecken[i]); }
  return o;
}
/** Ecken eines A4-Blatts → Abbildung Bild → mm. */
export function massstab(ecken) {
  const s = ecken.map((e, i) => Math.hypot(e[0] - ecken[(i + 1) % 4][0], e[1] - ecken[(i + 1) % 4][1])); let e = ecken.slice();
  if (s[0] + s[2] > s[1] + s[3]) e = [e[1], e[2], e[3], e[0]]; // erste Kante ist die kurze
  const k = flaechenrichtung(e) > 0; const ziel = k ? [[0, 0], [210, 0], [210, 297], [0, 297]] : [[210, 0], [0, 0], [0, 297], [210, 297]];
  return homographie(e, ziel);
}
const flaechenrichtung = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s; };
/** Weissabgleich und Helligkeit am Blatt: Faktoren für R, G, B. */
export function weiss(bild, ecken) {
  const c = [0, 1].map((j) => ecken.reduce((s, e) => s + e[j], 0) / 4), w = [[], [], []];
  for (let i = 0; i < 400; i++) { const u = (i % 20) / 19 * 1.6 - 0.8, v = Math.floor(i / 20) / 19 * 1.6 - 0.8, a = ecken[0], b = ecken[1], d = ecken[3], x = Math.round(c[0] + (u * (b[0] - a[0]) + v * (d[0] - a[0])) / 2), y = Math.round(c[1] + (u * (b[1] - a[1]) + v * (d[1] - a[1])) / 2); if (x < 0 || y < 0 || x >= bild.w || y >= bild.h) continue; const k = (y * bild.w + x) * 4; for (let j = 0; j < 3; j++) w[j].push(bild.d[k + j]); }
  if (w[0].length < 50) return [1, 1, 1];
  return w.map((l) => { l.sort((a, b) => a - b); return Math.min(2, Math.max(0.6, 232 / (l[Math.floor(l.length * 0.6)] + 1))); });
}
/** Wie unruhig ist die Fläche im Viereck? Leeres Papier liegt nahe 0, eine Platte mit Noppen oder ein Prospekt klar über 0.05. */
export function unruhe(bild, ecken) {
  const Hi = umkehr(massstab(ecken)), g = (x, y) => { const u = abb(Hi, x, y), i = Math.round(u[0]), j = Math.round(u[1]); return i < 0 || j < 0 || i >= bild.w || j >= bild.h ? -1 : bild.d[(j * bild.w + i) * 4 + 1]; }; let n = 0, s = 0;
  for (let y = 12; y < 285; y += 7) for (let x = 12; x < 198; x += 7) { const a = g(x, y), b = g(x + 5, y), c = g(x, y + 5); if (a < 0 || b < 0 || c < 0) continue; n++; if (Math.max(Math.abs(a - b), Math.abs(a - c)) > 0.06 * (a + 1)) s++; }
  return n ? s / n : 1;
}
/** Farbe des Bodens gleich neben dem Blatt, als Vergleich für Stellen mit anderem Licht. H: Bild → mm. */
export function bodenfarbe(bild, H) {
  const Hi = umkehr(H), w = [[], [], []]; for (let y = -45; y <= 342; y += 5) for (let x = -45; x <= 255; x += 5) { if (x > -8 && x < 218 && y > -8 && y < 305) continue; const u = abb(Hi, x, y), i = Math.round(u[0]), j = Math.round(u[1]); if (i < 0 || j < 0 || i >= bild.w || j >= bild.h) continue; const k = (j * bild.w + i) * 4; for (let c = 0; c < 3; c++) w[c].push(bild.d[k + c]); }
  return w[0].length < 60 ? null : w.map((l) => { l.sort((a, b) => a - b); return l[l.length >> 1]; });
}
/** Örtliche Auflösung in Pixel je mm am Bodenpunkt (x,y); Hi = mm → Bild. */
export function dichte(Hi, x, y) { const a = abb(Hi, x, y), b = abb(Hi, x + 1, y), c = abb(Hi, x, y + 1); return Math.sqrt(Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))); }
/**
 * Entzerrt ein Stück Boden: links oben (x0,y0) mm, Grösse w×h Pixel bei p Pixel je mm.
 * Gibt Fliesskomma-RGB 0..1 (Kanäle hintereinander) und die Gültigkeitsmaske zurück.
 */
export function entzerre(b, Hi, x0, y0, w, h, p, gain = [1, 1, 1]) {
  const o = new Float32Array(3 * w * h), g = new Uint8Array(w * h), n = w * h;
  const ds = dichte(Hi, x0 + w / p / 2, y0 + h / p / 2) / p, k = Math.max(1, Math.min(6, Math.round(ds))), G = gain.map((v) => v / 255 / (k * k)); // Mittelung beim Verkleinern
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, q = 0, c = 0, ok = true; const aus = [0, 0];
    for (let j = 0; j < k && ok; j++) for (let i = 0; i < k; i++) {
      const X = x0 + (x + (i + 0.5) / k) / p, Y = y0 + (y + (j + 0.5) / k) / p, W = Hi[6] * X + Hi[7] * Y + Hi[8], u = (Hi[0] * X + Hi[1] * Y + Hi[2]) / W - 0.5, v = (Hi[3] * X + Hi[4] * Y + Hi[5]) / W - 0.5;
      if (!(u >= 0 && v >= 0 && u < b.w - 1 && v < b.h - 1)) { ok = false; aus[0] = u; aus[1] = v; break; }
      const ui = u | 0, vi = v | 0, a = u - ui, e = v - vi, z = (vi * b.w + ui) * 4, z2 = z + b.w * 4, w0 = (1 - a) * (1 - e), w1 = a * (1 - e), w2 = (1 - a) * e, w3 = a * e;
      r += b.d[z] * w0 + b.d[z + 4] * w1 + b.d[z2] * w2 + b.d[z2 + 4] * w3; q += b.d[z + 1] * w0 + b.d[z + 5] * w1 + b.d[z2 + 1] * w2 + b.d[z2 + 5] * w3; c += b.d[z + 2] * w0 + b.d[z + 6] * w1 + b.d[z2 + 2] * w2 + b.d[z2 + 6] * w3;
    }
    const t = y * w + x; if (ok) { g[t] = 1; o[t] = Math.min(1, r * G[0]); o[t + n] = Math.min(1, q * G[1]); o[t + 2 * n] = Math.min(1, c * G[2]); } else { const z = (Math.max(0, Math.min(b.h - 1, Math.round(aus[1]))) * b.w + Math.max(0, Math.min(b.w - 1, Math.round(aus[0])))) * 4; for (let j = 0; j < 3; j++) o[t + j * n] = Math.min(1, ((b.d[z + j] || 0) * gain[j]) / 255); } // Rand fortsetzen, sonst sieht der Finder dort eine Kante
  }
  return { w, h, d: o, ok: g };
}
/** Sichtbarer Bodenbereich in mm, soweit er scharf genug ist. */
export function bereich(b, H, Hi, { min = 0.9, max = 3000 } = {}) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let j = 0; j <= 24; j++) for (let i = 0; i <= 24; i++) {
    const u = (i / 24) * b.w, v = (j / 24) * b.h; if (H[6] * u + H[7] * v + H[8] <= 0) continue; const [x, y] = abb(H, u, v);
    if (Math.abs(x) > max || Math.abs(y) > max || dichte(Hi, x, y) < min) continue; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return x1 > x0 ? { x0, y0, x1, y1 } : null;
}
export function grau(b) { const o = new Float32Array(b.w * b.h); for (let i = 0; i < o.length; i++) o[i] = b.d[i * 4] * 0.3 + b.d[i * 4 + 1] * 0.59 + b.d[i * 4 + 2] * 0.11; return { w: b.w, h: b.h, d: o }; }
/** Schärfe eines Graubilds: Streuung des Laplace-Filters. */
export function schaerfe(g) { let s = 0, q = 0, n = 0; for (let y = 1; y < g.h - 1; y += 2) for (let x = 1; x < g.w - 1; x += 2) { const k = y * g.w + x, v = 4 * g.d[k] - g.d[k - 1] - g.d[k + 1] - g.d[k - g.w] - g.d[k + g.w]; s += v; q += v * v; n++; } return q / n - (s / n) ** 2; }
