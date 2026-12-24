/**
 * Vorlagen: jede erzeugt aus einer Länge in cm eine Rasterform.
 * x = vorn nach hinten, y = quer, z = Höhe in Platten (Stein = 3).
 */
import { Form } from './bau.js';
const R = Math.round, X = Math.max, N = Math.min;
const noppen = (cm, min, max = 60) => N(max, X(min, R(cm / 0.8)));
const gerade = (n) => n + (n % 2);

function flugzeug(cm, art) {
  const L = noppen(cm, 10, 56), seg = art === 'segler', dd = art === 'doppel', w = L >= 22 && !seg ? 2 : 1, f = new Form(); let z = 0;
  const k = (x0, x1, y0, y1, h, zone) => f.kasten(X(0, x0), N(L - 1, x1), y0, y1, z, h, zone), rumpf = (a, b, h) => k(a, b, -w, w - 1, h, 'haupt');
  const ch = seg ? 2 : X(2, R(L * 0.2)), x0 = R(L * 0.3), x1 = x0 + ch - 1, hs = R(L * (seg ? 0.75 : dd ? 0.4 : 0.46)), ct = X(2, R(L * 0.13)), ts = X(3, R(L * 0.19));
  const strebe = (h) => { if (dd) for (const s of [-hs + 2, hs - 3]) k(x0, x0 + 1, s, s, h, 'haupt'); };
  rumpf(2, L - 3, 1); z++;
  for (let i = 0; i < 2; i++) { rumpf(1, L - 2, 1); k(x0, x1, -hs, hs - 1, 1, 'zweit'); z++; }
  for (let i = 0; i < w; i++) { rumpf(0, L - 1, 3); strebe(3); z += 3; }
  for (let i = 0; i < 2; i++) { rumpf(0, L - 1, 1); k(L - ct, L - 1, -ts, ts - 1, 1, 'zweit'); strebe(1); z++; }
  k(x0, x0 + X(1, R(ch * 0.6)), -w, w - 1, 3, dd ? 'haupt' : 'glas'); k(L - ct, L - 1, -1, 0, 3, 'zweit'); strebe(3); z += 3;
  if (dd) { k(x0, x1, -hs, hs - 1, 2, 'zweit'); k(L - ct, L - 1, -1, 0, 2, 'zweit'); } else k(L - X(1, ct - 1), L - 1, -1, 0, 3, 'zweit');
  return f;
}
function auto(cm, art) {
  const lkw = art === 'laster', L = noppen(cm, 10, 40), W = X(4, gerade(R(L * 0.45))), y0 = -W / 2, y1 = W / 2 - 1, f = new Form(), r = X(2, R(L * 0.16)), rh = L >= 20 ? 6 : 3;
  const v = X(1, R(L * 0.12)), h = L - 1 - v - r + 1;
  f.kasten(v + r + 0, h - 1, y0 + 1, y1 - 1, 1, 2);                                  // Unterboden zwischen den Rädern
  f.kasten(0, L - 1, y0 + 1, y1 - 1, rh - 1, 1); if (rh > 3) f.kasten(1, L - 2, y0 + 1, y1 - 1, 3, 2);
  for (const x of [v, h]) for (const s of [0, 1]) f.kasten(x, x + r - 1, s ? y1 : y0, s ? y1 : y0, 0, rh, 'dunkel'), f.kasten(x, x + r - 1, s ? y1 - 1 : y0 + 1, s ? y1 - 1 : y0 + 1, 0, rh - 1, 'dunkel');
  f.kasten(0, L - 1, y0, y1, rh, 1); f.kasten(0, L - 1, y0, y1, rh + 1, 3);
  f.kasten(0, 0, y0, y0, rh + 1, 3, 'akzent'); f.kasten(0, 0, y1, y1, rh + 1, 3, 'akzent');
  const z = rh + 4;
  if (lkw) { const c = X(3, R(L * 0.28)); f.kasten(0, c - 1, y0, y1, z, 3, 'glas'); f.kasten(1, c - 1, y0, y1, z, 3); f.kasten(0, c - 1, y0, y1, z + 3, 2); const wand = L >= 20 ? 6 : 3; f.kasten(c + 1, L - 1, y0, y1, z, wand, 'zweit'); f.kasten(c + 2, L - 2, y0 + 1, y1 - 1, z, wand, null); }
  else { const a = R(L * 0.3), b = R(L * 0.82), q = L >= 22 ? 6 : 3; f.kasten(a, b, y0, y1, z, q, 'glas'); f.kasten(a + 1, b - 1, y0 + 1, y1 - 1, z, q); f.kasten(a, a + 0, y0, y0, z, q); f.kasten(a, a, y1, y1, z, q); f.kasten(b, b, y0, y0, z, q); f.kasten(b, b, y1, y1, z, q); f.kasten(a, b, y0, y1, z + q, 2, 'zweit'); }
  return f;
}
function haus(cm) {
  const L = noppen(cm, 8, 40), W = X(6, gerade(R(L * 0.75))), f = new Form(), H = X(3, R(L * 0.32)) * 3, a = -W / 2, b = W / 2 - 1;
  f.kasten(0, L - 1, a, b, 0, 1, 'zweit'); f.kasten(2, L - 3, a + 2, b - 2, 0, 1, null); f.kasten(0, L - 1, a, b, 1, H); f.kasten(1, L - 2, a + 1, b - 1, 1, H, null);
  const t = X(2, R(L * 0.16)), th = N(H - 3, X(6, R(L * 0.24) * 3)), tx = R(L * 0.5 - t / 2); f.kasten(tx, tx + t - 1, a, a, 1, th, null);           // Tür
  const fb = X(1, R(L * 0.14)), fz = 1 + 3, fh = N(H - 6, X(3, R(L * 0.14) * 3)); if (fh > 0) { for (const x of [R(L * 0.12) + 1, L - 2 - R(L * 0.12) - fb + 1]) if (x + fb <= tx - 1 || x >= tx + t + 1) f.kasten(x, x + fb - 1, a, a, fz, fh, 'glas'); f.kasten(R(L / 2 - fb / 2), R(L / 2 - fb / 2) + fb - 1, b, b, fz, fh, 'glas'); }
  let z = 1 + H, i = -1;                                                               // Treppendach, innen hohl
  while (W - 2 * i - 2 * 1 >= 0 && b - i >= a + i) { const ya = a + i, yb = b - i; if (ya > yb) break; f.kasten(0, L - 1, ya, yb, z, 3, 'akzent'); if (yb - ya > 4) f.kasten(1, L - 2, ya + 2, yb - 2, z, 3, null); z += 3; i++; }
  return f;
}
function boot(cm) {
  const L = noppen(cm, 10, 48), W = X(4, gerade(R(L * 0.34))), f = new Form(), h = L >= 24 ? 3 : 2; let z = 0;
  const rumpf = (sp, kurz, hoch, zone) => { for (let x = kurz; x < L - (kurz ? 1 : 0); x++) { const b = N(W / 2 - sp, 1 + Math.floor((x - kurz) * 0.8)); if (b > 0) f.kasten(x, x, -b, b - 1, z, hoch, zone); } z += hoch; };
  rumpf(1, 2, 1, 'haupt'); rumpf(0, 1, 1, 'haupt'); for (let i = 0; i < h; i++) rumpf(0, 0, i === h - 1 ? 1 : 3, i === h - 1 ? 'zweit' : 'haupt');
  const a = R(L * 0.45), b = R(L * 0.8), w = X(1, W / 2 - 1); f.kasten(a, b, -w, w - 1, z, 3, 'haupt'); f.kasten(a, a, -w, w - 1, z, 3, 'glas'); z += 3; f.kasten(a, b, -w, w - 1, z, 1, 'zweit'); z++;
  const s = R(L * 0.62); f.kasten(s, s + 1, -1, 0, z, 6, 'akzent');
  return f;
}
function turm(cm) {
  const H = X(5, R(cm / 0.96)), D = X(6, gerade(R(H * 0.55))), f = new Form(), a = -D / 2, b = D / 2 - 1, k = (z, h, r, zone) => { f.kasten(a - r, b + r, a - r, b + r, z, h, zone); };
  k(0, 1, 1, 'zweit'); k(1, H * 3, 0, 'haupt'); f.kasten(a + 1, b - 1, a + 1, b - 1, 1, H * 3, null);
  f.kasten(-1, 0, a, a, 1, N(H - 2, X(2, R(H * 0.3))) * 3, null); if (H > 7) for (const y of [a, b]) f.kasten(-1, 0, y, y, 1 + R(H * 0.6) * 3, 3, 'glas');
  const z = 1 + H * 3; k(z, 2, 1, 'zweit'); for (let i = a - 1; i <= b + 1; i++) for (let j = a - 1; j <= b + 1; j++) if ((i === a - 1 || j === a - 1 || i === b + 1 || j === b + 1) && ((i - a + 1) >> 1) % 2 === 0 && ((j - a + 1) >> 1) % 2 === 0) f.kasten(i, i, j, j, z + 2, 3, 'haupt');
  return f;
}
function schloss(cm) {
  const L = noppen(cm, 14, 44), f = new Form(), H = X(3, R(L * 0.22)), t = X(4, gerade(R(L * 0.22))), a = -L / 2 | 0, b = a + L - 1;
  f.kasten(a, b, a, b, 0, 1, 'zweit'); f.kasten(a + 4, b - 4, a + 4, b - 4, 0, 1, null); f.kasten(a + 1, b - 1, a + 1, b - 1, 1, H * 3); f.kasten(a + 3, b - 3, a + 3, b - 3, 1, H * 3, null); for (let i = a + 1; i <= b - 1; i++) if ((i - a) % 4 < 2) { for (const j of [a + 1, b - 2]) { f.kasten(i, i, j, j + 1, 1 + H * 3, 3); f.kasten(j, j + 1, i, i, 1 + H * 3, 3); } }
  f.kasten(-1, 0, a + 1, a + 2, 1, X(2, H - 1) * 3, null);
  for (const x of [a, b - t + 1]) for (const y of [a, b - t + 1]) { const h = (H + 3) * 3; f.kasten(x, x + t - 1, y, y + t - 1, 1, h, 'haupt'); f.kasten(x + 1, x + t - 2, y + 1, y + t - 2, 1, h, null); for (let i = 0; i * 2 < t; i++) f.kasten(x + i, x + t - 1 - i, y + i, y + t - 1 - i, 1 + h + i * 3, 3, 'akzent'); }
  return f;
}
function rakete(cm) {
  const H = X(6, R(cm / 0.96)), r = X(2, R(H * 0.14)), f = new Form(), kern = (z, h, q, zone) => { for (let x = -q; x < q; x++) { const s = q > 2 ? N(q, R(Math.sqrt(q * q - (x + 0.5) ** 2) + 0.2)) : q; f.kasten(x, x, -s, s - 1, z, h, zone); } };
  const sp = X(1, R(H * 0.25)), fin = X(1, R(r * 0.9)); f.kasten(-1, 0, -1, 0, 0, 3, 'dunkel'); if (r > 2) kern(0, 3, r - 1, 'dunkel');
  for (let i = 0; i < H - sp; i++) kern(3 + i * 3, 3, r, i === 1 ? 'akzent' : 'haupt');
  const n = X(2, R(H * 0.28)); for (let i = 0; i < n; i++) { const w = R(fin * (1 - i / n)) + (i ? 0 : 1); if (w > 0) { f.kasten(-r - w, -r, -1, 0, i * 3, 3, 'zweit'); f.kasten(r - 1, r + w - 1, -1, 0, i * 3, 3, 'zweit'); f.kasten(-1, 0, -r - w, -r, i * 3, 3, 'zweit'); f.kasten(-1, 0, r - 1, r + w - 1, i * 3, 3, 'zweit'); } }
  const fz = 3 + R((H - sp) * 0.65) * 3; f.kasten(-1, 0, -r, -r, fz, 3, 'glas');
  for (let i = 0; i < sp; i++) kern(3 + (H - sp + i) * 3, 3, X(1, R(r * (1 - (i + 0.5) / sp))), 'zweit');
  return f;
}
function tier(cm, art) {
  const L = noppen(cm, 8, 34), f = new Form(), g = art === 'giraffe', d = art === 'dino', W = X(4, gerade(R(L * 0.34))), a = -W / 2, b = W / 2 - 1, bein = X(1, R(L * (g ? 0.34 : 0.2))) * 3, bw = X(1, Math.floor(W / 2) - 1), bl = X(1, R(L * 0.13)), k = X(3, R(L * 0.3)), h = X(1, R(L * (d ? 0.2 : 0.14))) * 3;
  const x0 = X(1, k - 2), x1 = d ? R(L * 0.72) : L - 2;
  for (const x of [x0, x1 - bl + 1]) { f.kasten(x, x + bl - 1, a, a + bw - 1, 0, bein, 'haupt'); f.kasten(x, x + bl - 1, b - bw + 1, b, 0, bein, 'haupt'); }
  f.kasten(x0, x1, a, b, bein, 1, 'zweit'); f.kasten(x0, x1, a, b, bein + 1, h, 'haupt'); f.kasten(x0, x1, a, b, bein + 1 + h, 1, 'haupt');
  const o = bein + h + 2; let kz = o;
  if (g) { const hl = X(3, R(L * 0.45)) * 3; f.kasten(x0, x0 + 1, -1, 0, o, hl, 'haupt'); for (let i = 1; i < hl / 3; i += 2) f.kasten(x0, x0 + 1, -1, 0, o + i * 3, 3, 'zweit'); kz = o + hl; } else f.kasten(x0, x0 + X(1, R(k / 2)), a + 1, b - 1, o, 1, 'haupt'), kz = o + 1;
  const kw = g ? 2 : X(2, W / 2), kx = g ? x0 - 2 : 0, ke = g ? x0 + 1 : k; f.kasten(kx, ke, -kw, kw - 1, kz, 1, 'haupt'); f.kasten(kx + (g ? 0 : 1), ke, -kw, kw - 1, kz + 1, 3, 'haupt'); f.kasten(kx, kx + 0, -1, 0, kz + 1, 3, 'akzent');
  f.kasten(kx + 1, kx + 1, -kw, -kw, kz + 1, 3, 'augen'); f.kasten(kx + 1, kx + 1, kw - 1, kw - 1, kz + 1, 3, 'augen'); f.kasten(kx + 1, ke, -kw, kw - 1, kz + 4, 1, 'haupt');
  f.kasten(ke - 1, ke, -kw, -kw, kz + 5, 3, 'zweit'); f.kasten(ke - 1, ke, kw - 1, kw - 1, kz + 5, 3, 'zweit');
  if (d) { for (let i = 0, x = x1 - 1; x < L; i++, x += 2) f.kasten(x, N(L - 1, x + 3), -X(1, W / 2 - 1 - i), X(1, W / 2 - 1 - i) - 1, bein + 1 + (i % 2), 1 + (i === 0 ? 1 : 0), 'haupt'); for (let x = x0 + X(1, R(k / 2)) + 2; x < x1; x += 3) f.kasten(x, x + 1, -1, 0, o, 3, 'akzent'); } else f.kasten(x1 - 1, x1, -1, 0, o, g ? 1 : 6, 'zweit');
  return f;
}
function roboter(cm) {
  const H = X(9, R(cm / 0.96)), f = new Form(), b = X(1, R(H * 0.28)), t = X(2, R(H * 0.34)), k = X(2, H - b - t - 1), W = X(4, gerade(R(H * 0.42))), T = X(2, gerade(R(H * 0.2))), q = X(1, W / 2 - 1), A = X(1, R(W * 0.2)); let z = 0;
  for (const y of [-W / 2, W / 2 - q]) { f.kasten(-1, T, y, y + q - 1, 0, 1, 'dunkel'); f.kasten(0, T - 1, y, y + q - 1, 1, b * 3, 'zweit'); } z = 1 + b * 3;
  f.kasten(0, T - 1, -W / 2, W / 2 - 1, z, 1, 'dunkel'); z++; f.kasten(0, T - 1, -W / 2, W / 2 - 1, z, t * 3, 'haupt'); f.kasten(0, 0, -1, 0, z + 3, X(1, t - 2) * 3, 'akzent');
  const o = z + t * 3; for (const y of [-W / 2 - A, W / 2]) { f.kasten(0, T - 1, y, y + A - 1, o - X(2, t - 1) * 3, X(2, t - 1) * 3, 'zweit'); f.kasten(0, T - 1, y, y + A - 1, o - X(2, t - 1) * 3 - 3, 3, 'dunkel'); }
  f.kasten(0, T - 1, -W / 2 - A, W / 2 + A - 1, o, 1, 'zweit'); f.kasten(0, T - 1, -1, 0, o + 1, 1, 'dunkel'); z = o + 2; const kw = X(2, R(W * 0.4)); f.kasten(0, T - 1, -kw, kw - 1, z, 1, 'haupt'); f.kasten(0, T - 1, -kw, kw - 1, z + 1, k * 3, 'haupt');
  f.kasten(0, 0, -kw, -kw, z + 1 + (k - 1) * 3, 3, 'augen'); f.kasten(0, 0, kw - 1, kw - 1, z + 1 + (k - 1) * 3, 3, 'augen'); f.kasten(0, T - 1, -kw, kw - 1, z + 1 + k * 3, 1, 'zweit'); f.kasten(0, 0, 0, 0, z + 2 + k * 3, 6, 'akzent');
  return f;
}
function baum(cm) {
  const H = X(6, R(cm / 0.96)), f = new Form(), s = X(1, R(H * 0.2)), r = X(2, R(H * 0.35)); f.kasten(-2, 1, -2, 1, 0, 1, 'zweit'); f.kasten(-1, 0, -1, 0, 1, s * 3, 'zweit');
  const n = H - s; for (let i = 0; i < n; i++) { const q = X(1, R(r * (1 - i / n) + (i % 2 ? 0 : 0.6))); f.kasten(-q, q - 1, -q, q - 1, 1 + (s + i) * 3, i === n - 1 ? 3 : 3, i === n - 1 ? 'akzent' : 'haupt'); if (q > 3) f.kasten(-q + 2, q - 3, -q + 2, q - 3, 1 + (s + i) * 3, 3, null), f.kasten(-1, 0, -1, 0, 1 + (s + i) * 3, 3, 'zweit'); }
  return f;
}
function bruecke(cm) {
  const L = noppen(cm, 12, 60), f = new Form(), W = 6, H = X(3, R(L * 0.16)) * 3, p = X(2, R(L * 0.1)); f.kasten(0, L - 1, -3, 2, H, 2, 'zweit'); for (const x of [0, L - p]) f.kasten(x, x + p - 1, -W / 2, W / 2 - 1, 0, H, 'haupt');
  if (L > 24) f.kasten(R(L / 2 - p / 2), R(L / 2 - p / 2) + p - 1, -2, 1, 0, H, 'haupt');
  for (const x of [p, L - p - 2]) f.kasten(x, x + 1, -3, 2, H - 3, 3, 'haupt'); for (const y of [-3, 2]) { f.kasten(0, L - 1, y, y, H + 2, 3, 'haupt'); } return f;
}
function zug(cm) {
  const L = noppen(cm, 14, 48), f = new Form(), W = 6; f.kasten(1, L - 2, -2, 1, 1, 2, 'dunkel'); for (let x = 1; x + 1 < L - 1; x += 4) for (const y of [-3, 2]) f.kasten(x, x + 1, y, y, 0, 3, 'dunkel');
  f.kasten(0, L - 1, -W / 2, W / 2 - 1, 3, 1, 'zweit'); const k = R(L * 0.62); f.kasten(1, k, -2, 1, 4, 6, 'haupt'); f.kasten(1, k, -2, 1, 10, 1, 'haupt'); f.kasten(3, 4, -1, 0, 11, 6, 'dunkel'); f.kasten(k - 4, k - 3, -1, 0, 11, 3, 'akzent');
  f.kasten(k + 1, L - 1, -3, 2, 4, 6, 'zweit'); f.kasten(k + 2, L - 2, -2, 1, 4, 6, null); f.kasten(k + 1, L - 1, -3, 2, 10, 3, 'zweit'); f.kasten(k + 2, L - 2, -3, 2, 10, 3, 'glas'); f.kasten(k + 2, L - 2, -2, 1, 10, 3, null); f.kasten(k, L - 1, -3, 2, 13, 2, 'haupt'); return f;
}
function herz(cm) {
  const n = noppen(cm, 8, 40), f = new Form(), r = n / 2; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const y = (j + 0.5 - r) / r * 1.18, x = -((i + 0.5) - r * 0.94) / r * 1.22; if ((x * x + y * y - 1) ** 3 - y * y * x * x * x <= 0) f.kasten(i, i, j - R(r), j - R(r), 0, 2, 'haupt'); }
  const m = new Form(); m.m = new Map(f.m); for (let i = 2; i < n - 2; i++) for (let j = 2; j < n - 2; j++) { const y = (j + 0.5 - r) / r * 1.45, x = -((i + 0.5) - r * 0.94) / r * 1.5; if ((x * x + y * y - 1) ** 3 - y * y * x * x * x <= 0) m.kasten(i, i, j - R(r), j - R(r), 2, 1, 'zweit'); } return m;
}

/** mass: welche Kante die gewünschte Länge meint (0 = Länge, 2 = Höhe) */
export const ARTEN = [
  { id: 'flugzeug', farben: [['Weiss', 'Rot'], ['Rot', 'Blau'], ['Rot', 'Blau']], name: 'Flugzeug', woerter: ['flugzeug', 'flieger', 'jet', 'düsen'], mass: 0, min: 8, max: 45, bau: (c) => flugzeug(c, 'normal') },
  { id: 'segler', farben: [['Weiss'], ['Weiss', 'Rot'], ['Rot']], name: 'Segelflugzeug', woerter: ['segelflugzeug', 'segler', 'gleiter'], mass: 0, min: 8, max: 40, bau: (c) => flugzeug(c, 'segler') },
  { id: 'doppel', farben: [['Rot'], ['Weiss', 'Gelb'], ['Weiss']], name: 'Doppeldecker', woerter: ['doppeldecker', 'doppeldeckerflugzeug'], mass: 0, min: 10, max: 45, bau: (c) => flugzeug(c, 'doppel') },
  { id: 'auto', farben: [['Rot', 'Blau', 'Gelb'], ['Weiss', 'Hellgrau'], ['Gelb', 'Weiss']], name: 'Auto', woerter: [' auto', 'rennauto', 'wagen', 'rennwagen', 'taxi', 'polizeiauto'], mass: 0, min: 8, max: 32, bau: (c) => auto(c, 'auto') },
  { id: 'laster', farben: [['Orange', 'Gelb', 'Blau'], ['Hellgrau', 'Weiss'], ['Gelb']], name: 'Lastwagen', woerter: ['lastwagen', 'laster', 'lkw', 'camion', 'kipper', 'truck'], mass: 0, min: 10, max: 32, bau: (c) => auto(c, 'laster') },
  { id: 'zug', farben: [['Schwarz', 'Blau'], ['Rot'], ['Gelb']], name: 'Lokomotive', woerter: ['lokomotive', ' lok ', ' zug', 'eisenbahn', 'dampflok'], mass: 0, min: 11, max: 38, bau: zug },
  { id: 'boot', farben: [['Rot', 'Blau'], ['Weiss'], ['Rot', 'Gelb']], name: 'Schiff', woerter: ['boot', 'schiff', 'kutter', 'fähre'], mass: 0, min: 8, max: 38, bau: boot },
  { id: 'rakete', farben: [['Weiss'], ['Rot'], ['Blau', 'Rot']], name: 'Rakete', woerter: ['rakete', 'raumschiff', 'weltraum'], mass: 2, min: 7, max: 45, bau: rakete },
  { id: 'haus', farben: [['Weiss', 'Beige', 'Gelb'], ['Dunkelgrau', 'Grün'], ['Rot', 'Dunkelrot']], name: 'Haus', woerter: ['haus', 'häuschen', 'hütte', 'häusle', 'chalet'], mass: 0, min: 7, max: 32, bau: haus },
  { id: 'turm', farben: [['Hellgrau', 'Weiss'], ['Rot', 'Dunkelgrau'], ['Rot']], name: 'Turm', woerter: ['turm', 'leuchtturm'], mass: 2, min: 7, max: 45, bau: turm },
  { id: 'schloss', farben: [['Hellgrau'], ['Dunkelgrau'], ['Rot', 'Blau']], name: 'Schloss', woerter: ['schloss', 'burg', 'ritterburg', 'festung'], mass: 0, min: 12, max: 35, bau: schloss },
  { id: 'bruecke', farben: [['Hellgrau'], ['Dunkelgrau'], ['Rot']], name: 'Brücke', woerter: ['brücke', 'viadukt'], mass: 0, min: 10, max: 48, bau: bruecke },
  { id: 'roboter', farben: [['Hellgrau'], ['Blau', 'Rot'], ['Rot']], name: 'Roboter', woerter: ['roboter', 'robotter', 'mech'], mass: 2, min: 9, max: 40, bau: roboter },
  { id: 'hund', farben: [['Braun', 'Beige'], ['Weiss', 'Beige'], ['Rot']], name: 'Hund', woerter: ['hund', 'tier', 'katze', 'löwe', 'pferd', 'kuh'], mass: 0, min: 7, max: 27, bau: (c) => tier(c, 'hund') },
  { id: 'dino', farben: [['Grün', 'Rot'], ['Gelb', 'Beige'], ['Orange', 'Rot', 'Gelb']], name: 'Drache', woerter: ['drache', 'drachen', 'dino', 'dinosaurier', 'saurier', 'krokodil'], mass: 0, min: 9, max: 27, bau: (c) => tier(c, 'dino') },
  { id: 'giraffe', farben: [['Gelb', 'Beige'], ['Braun'], ['Schwarz']], name: 'Giraffe', woerter: ['giraffe'], mass: 0, min: 7, max: 22, bau: (c) => tier(c, 'giraffe') },
  { id: 'baum', farben: [['Grün', 'Dunkelgrün'], ['Braun'], ['Gelb']], name: 'Baum', woerter: ['baum', 'tanne', 'weihnachtsbaum', 'christbaum'], mass: 2, min: 6, max: 35, bau: baum },
  { id: 'herz', farben: [['Rot'], ['Weiss', 'Rosa'], ['Weiss']], name: 'Herz', woerter: ['herz'], mass: 0, min: 6, max: 32, bau: herz },
];
export const art = (id) => ARTEN.find((a) => a.id === id);
export const formVon = (id, cm) => { const a = art(id); return a.bau(N(a.max, X(a.min, cm))).mitte(); };
