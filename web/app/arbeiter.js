/** Rechnet im Hintergrund: Erkennung und Baupläne. Enthält nur Verdrahtung, die Arbeit macht der Kernel. */
import { Katalog } from '../kern/katalog.js';
import { findeA4, massstab, weiss, bodenfarbe, umkehr, mal, abb, kleiner, grau, schaerfe, bereich, entzerre, dichte } from '../kern/bild.js';
import { schluesselbilder } from '../kern/video.js';
import { Erkenner, verschmelze, bestaetigt } from '../kern/erkennung.js';
import { Verfolger, Schau } from '../kern/live.js';
import { Massschaetzer } from '../kern/massnetz.js';
import { plane } from '../kern/bau.js';
import { art, formVon } from '../kern/modelle.js';
import { formAusEntwurf } from '../kern/entwurf.js';
import { Netze, kerne } from './netze.js';

const wurzel = new URL('../', import.meta.url);
let kat, erk, lade, letzte = null, mass, video = null, live = null, folge = null, abbruch = false;
const holeKat = async () => (kat ||= new Katalog(await (await fetch(new URL('daten/katalog.json', wurzel))).json()));
async function holeErkenner(melde) {
  if (erk) return erk; await holeKat(); melde('Erkennung laden', 0);
  const ort = await import('../fremd/ort/ort.wasm.min.mjs'), teile = [['fremd/ort/ort-wasm-simd-threaded.wasm', 14.8], ['netze/finder.onnx', 3], ['netze/namen.onnx', 8], ['netze/rahmen.onnx', 5.7]], sum = teile.reduce((s, t) => s + t[1], 0); let da = 0;
  const bin = [];
  for (const [p, mb] of teile) {
    const r = await fetch(new URL(p, wurzel)); if (!r.ok) throw new Error(p.endsWith('.onnx') && r.status === 404 ? 'Die Teile-Erkennung ist in dieser Fassung noch nicht eingebaut.' : 'Datei fehlt: ' + p);
    const l = r.body.getReader(), s = []; let n = 0; for (;;) { const { done, value } = await l.read(); if (done) break; s.push(value); n += value.length; melde('Erkennung laden', Math.min(1, (da + Math.min(mb, n / 1e6)) / sum)); }
    const a = new Uint8Array(n); let o = 0; for (const x of s) { a.set(x, o); o += x.length; } bin.push(a.buffer); da += mb;
  }
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = bin[0]; ort.env.wasm.wasmPaths = { mjs: new URL('fremd/ort/ort-wasm-simd-threaded.mjs', wurzel).href }; ort.env.logLevel = 'error';
  lade = (_, b) => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  if (kerne() > 1) try { const v = await Netze.starte(kerne(), bin[0]); lade = (name, b) => v.lade(name, b); } catch { /* dann rechnet dieser Arbeiter selbst */ }
  const f = await lade('finder', bin[1]), n = await lade('namen', bin[2]), g = await lade('rahmen', bin[3]);
  return (erk = new Erkenner(ort, f, n, kat, g));
}
/** Massstab ohne Blatt schätzen; das Netz dafür wird erst geladen, wenn es gebraucht wird. */
async function ohneBlatt(bild, melde) {
  const e = await holeErkenner(melde);
  if (mass === undefined) try { const r = await fetch(new URL('netze/mass.onnx', wurzel)); mass = r.ok ? new Massschaetzer(e, await lade('mass', await r.arrayBuffer())) : null; } catch { return null; }
  if (!mass) return null; const s = await mass.schaetze(bild, (w) => { melde('Grösse der Teile schätzen', w); if (abbruch) throw new Error('abgebrochen'); }); if (!s) return null;
  const m = s.massstab, H = [1 / m, 0, 0, 0, 1 / m, 0, 0, 0, 1]; melde('Licht einschätzen', 1); return { bild, H, gain: await mass.licht(bild, H, halt), blatt: null, geschaetzt: true };
}
const halt = () => { if (abbruch) throw new Error('abgebrochen'); };
/** Führt Erkennung über eine Reihe von Ansichten {bild,H,gain,blatt} aus. */
async function werteAus(sichten, melde) {
  const e = await holeErkenner(melde), gruppen = new Map();
  for (let i = 0; i < sichten.length; i++) {
    const s = sichten[i], t = (a) => (i + a) / sichten.length; halt();
    const { stuecke } = await e.finde(s.bild, s.H, { gain: s.gain, ausser: s.blatt ? [s.blatt] : [], boden: s.boden, genau: sichten.length <= 3, melde: (v) => { melde('Teile suchen', t(v * 0.6)); } }); halt();
    await e.benenne(s.bild, s.H, stuecke, { gain: s.gain, drehungen: sichten.length > 3 ? 1 : 4, melde: (v) => melde('Teile benennen', t(0.6 + 0.4 * v)) });
    if (!gruppen.has(s.gr || 0)) gruppen.set(s.gr || 0, []); verschmelze(gruppen.get(s.gr || 0), [stuecke]);
  }
  for (const [g, L] of gruppen) { const S = sichten.filter((s) => (s.gr || 0) === g); if (S.length > 2) gruppen.set(g, bestaetigt(L, S)); }
  const alle = []; let rechts = null; // Fotos mit anderer Blattlage nebeneinander legen
  for (const [g, L] of gruppen) {
    const x0 = Math.min(0, ...L.map((r) => r.x - r.w)), x1 = Math.max(210, ...L.map((r) => r.x + r.w)), dx = rechts === null ? 0 : rechts - x0 + 60; rechts = x1 + dx;
    for (const r of L) { r.x += dx; alle.push(r); } if (dx) for (const s of sichten) if ((s.gr || 0) === g) s.H = mal([1, 0, dx, 0, 1, 0, 0, 0, 1], s.H);
  }
  letzte = { alle, streng: sichten.length > 3 }; return { teile: deuteAlle(null), karte: uebersicht(sichten, alle) };
}
function deuteAlle(setTeile) {
  const m = setTeile && new Map(setTeile);
  return letzte.alle.map((r, i) => { const d = erk.deute(r, { setTeile: m }), b = r.bildchen, n = b.w * b.h, p = new Uint8ClampedArray(n * 4); for (let k = 0; k < n; k++) { p[k * 4] = b.d[k] * 255; p[k * 4 + 1] = b.d[k + n] * 255; p[k * 4 + 2] = b.d[k + 2 * n] * 255; p[k * 4 + 3] = 255; } return { i, x: r.x, y: r.y, w: r.w, h: r.h, rand: r.rand, sichten: r.sichten, dichte: r.dichte, bild: p, ...d }; })
    .filter((r) => r.leer < 0.5 && !(letzte.streng && r.sichten < 2 && r.gruppe <= 0.5 && r.vorschlaege[0].p < 0.35) && // im Video nur einmal gesehen und undeutlich: meist Schrift, Schatten oder Verwischtes
      !(r.rand && r.sichten < 2 && r.vorschlaege[0].p < 0.5));
}
/** Bodenbild von oben, je Punkt aus der schärfsten Ansicht. */
function uebersicht(sichten, alle) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  if (alle.length) for (const r of alle) { x0 = Math.min(x0, r.x - r.w); y0 = Math.min(y0, r.y - r.h); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  else for (const s of sichten) { const b = bereich(s.bild, s.H, umkehr(s.H)); if (b) { x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1); } }
  x0 -= 20; y0 -= 20; x1 += 20; y1 += 20; const p = Math.min(1.8, 1500 / Math.max(x1 - x0, y1 - y0)), w = Math.max(1, Math.round((x1 - x0) * p)), h = Math.max(1, Math.round((y1 - y0) * p)), d = new Uint8ClampedArray(w * h * 4), K = 60, V = sichten.map((s) => umkehr(s.H));
  for (let ty = 0; ty < h; ty += K) for (let tx = 0; tx < w; tx += K) {
    const cx = x0 + (tx + K / 2) / p, cy = y0 + (ty + K / 2) / p, o = sichten.map((s, i) => { const [u, v] = abb(V[i], cx, cy), rand = Math.min(u, v, s.bild.w - u, s.bild.h - v); return [rand < 0 ? rand : dichte(V[i], cx, cy) + Math.min(1, rand / 100), i]; }).sort((a, b) => b[0] - a[0]);
    const kw = Math.min(K, w - tx), kh = Math.min(K, h - ty), da = new Uint8Array(kw * kh);
    for (const [, i] of o.slice(0, 3)) { const e = entzerre(sichten[i].bild, V[i], x0 + tx / p, y0 + ty / p, kw, kh, p, sichten[i].gain), n = kw * kh; let offen = 0; for (let k = 0; k < n; k++) if (!da[k]) { if (!e.ok[k]) { offen++; continue; } da[k] = 1; const z = ((ty + ((k / kw) | 0)) * w + tx + (k % kw)) * 4; d[z] = e.d[k] * 255; d[z + 1] = e.d[k + n] * 255; d[z + 2] = e.d[k + 2 * n] * 255; d[z + 3] = 255; } if (!offen) break; }
  }
  return { x0, y0, p, w, h, d };
}
const blattfeld = { x0: -6, y0: -6, x1: 216, y1: 303 };
function sichtAusEcken(bild, ecken) { const H = massstab(ecken); return { bild, H, gain: weiss(bild, ecken), blatt: blattfeld }; }

/** Lage eines Bildes: Abbildung, Mitte und Breite am Boden. */
function lage(H, bild) { H = H.map((v) => v / H[8]); const c = abb(H, bild.w / 2, bild.h / 2), r = abb(H, bild.w, bild.h / 2); return { H, mitte: c, weite: 2 * Math.hypot(c[0] - r[0], c[1] - r[1]) }; }
/** Zu viele Bilder im Speicher: Vermessene haben Vorrang, von den übrigen Abschnitten bleiben wenige, falls sie später noch Anschluss finden. */
function duenneAus(L, fest) {
  const offen = L.filter((l) => !fest(l.teil)); if (offen.length < L.length && offen.length > 10) { const weg = new Set(offen.slice(0, offen.length - 7)); return L.filter((l) => !weg.has(l)); }
  const g = new Map(); for (const l of L) if (offen.length === L.length || fest(l.teil)) g.set(l.teil, (g.get(l.teil) || 0) + 1);
  const [teil, n] = [...g].sort((a, b) => b[1] - a[1])[0], w = n > 6 && new Set(schluesselbilder(L.filter((l) => l.teil === teil), Math.floor(n * 0.8))); return w ? L.filter((l) => l.teil !== teil || w.has(l)) : L.slice(1);
}
const tu = {
  async foto({ bilder, ecken }, melde) {
    const s = [], ohne = [];
    for (let i = 0; i < bilder.length; i++) { melde('A4-Blatt suchen', i / bilder.length); const e = ecken?.[i] || findeA4(bilder[i]); const x = e ? sichtAusEcken(bilder[i], e) : await ohneBlatt(bilder[i], melde); if (x) s.push(x); else ohne.push(i); }
    if (ohne.length) return { ohneBlatt: ohne }; // jedes Foto hat sein eigenes Blatt, die Koordinaten passen nur bei gleicher Blattlage zusammen
    const ge = s.some((x) => x.geschaetzt) && { geschaetzt: true }; if (s.length === 1) return { ...(await werteAus(s, melde)), ...ge };
    // Mehrere Fotos: gleiche Blattlage angenommen, wenn sich die Bilder überdecken; sonst nebeneinander legen
    return { ...(await werteAus(ordne(s), melde)), ...ge };
  },
  async videostart() { video = { F: new Verfolger(Math.random, { flaechen: true }), L: [], boden: new Map(), zeit: new Map() }; },
  /** Ein Videobild: verfolgen, Schärfe messen, gutes Bild je Stelle behalten. */
  async videobild({ bild, t }) {
    const V = video, k = kleiner(bild, 640), f = k.f, r = V.F.schritt(k), fest = (n) => V.F.messbar.has(n);
    for (const { von, nach, T } of r.ereignisse) { V.L = V.L.map((l) => (l.teil === von ? { ...l, ...lage(mal(T, l.H), l.bild), teil: nach } : l)); for (const z of V.zeit.values()) if (z.teil === von) z.teil = nach; }
    V.zeit.set(Math.round(t * 100), { t, teil: r.roh ? r.teil : null }); if (!r.roh) { V.zuvor = { t, riss: true }; return { stellen: V.L.length, riss: true }; }
    const H = mal(r.roh, [1 / f, 0, 0, 0, 1 / f, 0, 0, 0, 1]), x = { t, schaerfe: schaerfe(grau(k)), bild, teil: r.teil, ...lage(H, bild) }, l = V.L[V.L.length - 1], Z = V.zuvor; if (Z && r.ereignisse.length) Z.mitte = null;
    x.tempo = !Z ? 0 : Z.mitte && Z.teil === x.teil ? Math.hypot(Z.mitte[0] - x.mitte[0], Z.mitte[1] - x.mitte[1]) / x.weite / Math.max(0.03, Math.abs(t - Z.t)) : Z.riss ? 2 : 0; V.zuvor = { t, teil: x.teil, mitte: x.mitte }; // in Bildbreiten je Sekunde if (r.blatt && !V.boden.has(r.teil)) V.boden.set(r.teil, bodenfarbe(bild, H));
    if (l && l.teil === x.teil && Math.hypot(l.mitte[0] - x.mitte[0], l.mitte[1] - x.mitte[1]) < l.weite * 0.08 && Math.abs(Math.log(l.weite / x.weite)) < 0.15) { if (x.schaerfe > l.schaerfe * 1.05) V.L[V.L.length - 1] = { ...x, mitte: l.mitte, weite: l.weite }; } else V.L.push(x);
    if (V.L.length > 40) V.L = duenneAus(V.L, fest);
    return { stellen: V.L.length, blatt: r.blatt };
  },
  async videoende({ ecken }, melde) {
    const V = video; if (!V.L.length) return { leer: true }; const gain = new Map(V.F.messbar);
    if (!gain.size) { // nie ein Blatt gesehen: Ecken von Hand im ersten Bild
      const l = V.L[0], b = l.bild; if (!ecken) return { ohneBlatt: [0], bild: { w: b.w, h: b.h, d: b.d.slice() } };
      const T = mal(massstab(ecken), umkehr(l.H)); gain.set(l.teil, weiss(b, ecken)); V.boden.set(l.teil, bodenfarbe(b, massstab(ecken))); V.L = V.L.map((x) => (x.teil === l.teil ? { ...x, ...lage(mal(T, x.H), x.bild) } : x));
    }
    const da = V.L.filter((l) => gain.has(l.teil)), sm = da.map((l) => l.schaerfe).sort((a, b) => a - b)[da.length >> 1], klar = da.filter((l) => l.schaerfe > sm * (l.tempo < 0.6 ? 0 : l.tempo < 1.4 ? 0.45 : 1)), // schnell und unscharf: verwischt
       G = klar.length > 2 ? klar : da, s = [...gain].flatMap(([n, g]) => { const l = G.filter((x) => x.teil === n); if (!l.length) return []; return schluesselbilder(l, Math.max(4, Math.round((30 * l.length) / G.length))).map((x) => ({ bild: x.bild, H: x.H, gr: n, gain: g, blatt: blattfeld, boden: V.boden.get(n) })); });
    const luecken = []; for (const z of [...V.zeit.values()].sort((a, b) => a.t - b.t)) { const u = luecken[luecken.length - 1]; if (gain.has(z.teil)) { if (u) u.zu = true; } else if (u && !u.zu) u.bis = z.t; else luecken.push({ von: z.t, bis: z.t }); }
    const o = await werteAus(s, melde); video = null; return { ...o, luecken: luecken.filter((u) => u.bis - u.von >= 1).map((u) => [u.von, u.bis]) };
  },
  // Live: Verfolgen und Erkennen laufen in zwei Arbeitern nebeneinander
  async folgestart() { folge = new Verfolger(); },
  async folge({ bild }) { return folge.schritt(bild); },
  async livestart({ gesucht }, melde) { live = { schau: new Schau(await holeErkenner(melde)), sichten: [] }; live.schau.suche(gesucht); },
  async liveschau({ bild, H, gain, merken }) {
    const t = await live.schau.schau(bild, H, gain); if (!merken) return t;
    const c = abb(H, bild.w / 2, bild.h / 2), r = abb(H, bild.w, bild.h / 2), weite = Math.hypot(c[0] - r[0], c[1] - r[1]), s = schaerfe(grau(kleiner(bild, 480))), x = { bild, H, gain, c, s, blatt: blattfeld }, i = live.sichten.findIndex((q) => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < weite * 0.45);
    if (i >= 0) { if (s > live.sichten[i].s) live.sichten[i] = x; } else { live.sichten.push(x); if (live.sichten.length > 14) live.sichten.shift(); } return t;
  },
  async liveende({ zaehlen }) { const L = live; live = null; if (!zaehlen || !L) return null; const alle = L.schau.alle.filter((o) => o.d); letzte = { alle }; return { teile: deuteAlle(null), karte: uebersicht(L.sichten, alle) }; },
  async neudeuten({ setTeile }) { return { teile: deuteAlle(setTeile) }; },
  async plane({ id, cm, entwurf, frei, opt }) {
    await holeKat(); const a = id && art(id); if (a) opt = { palette: a.farben, ...opt };
    return plane(entwurf ? formAusEntwurf(entwurf) : formVon(id, cm), kat, frei, opt);
  },
  /** Grösstes Modell, das der Vorrat vollständig hergibt. */
  async groesstes({ id, frei, opt }, melde) {
    await holeKat(); const a = art(id); let lo = a.min, hi = a.max, best = null; opt = { palette: a.farben, ...opt, zeit: 1200 }; const p0 = plane(formVon(id, lo), kat, frei, opt); if (p0.nFehlt || p0.gruppen > 1) return { cm: lo, plan: p0 }; best = { cm: lo, plan: p0 };
    while (hi - lo >= 1) { const m = Math.round((lo + hi + 0.5) / 2); melde('Grösse suchen', 1 - (hi - lo) / (a.max - a.min)); const p = plane(formVon(id, m), kat, frei, opt); if (!p.nFehlt && p.gruppen === 1) { best = { cm: m, plan: p }; lo = m; } else hi = m - 1; } return best;
  },
};
/** Fotos mit verschobenem Blatt erkennen und als getrennte Felder nebeneinander legen. */
function ordne(s) {
  const klein = s.map((x) => ({ ...x, Hi: umkehr(x.H) })), o = [];
  const gleich = (a, b) => { // Vergleich der Umgebung des Blatts in beiden Ansichten
    let n = 0, d = 0; const p = 0.25; for (const [x, y, w, h] of [[-90, 0, 80, 297], [220, 0, 80, 297], [0, -90, 210, 80], [0, 307, 210, 80]]) { const W = Math.round(w * p), H = Math.round(h * p), u = entzerre(a.bild, a.Hi, x, y, W, H, p, a.gain), v = entzerre(b.bild, b.Hi, x, y, W, H, p, b.gain), N = W * H; const mu = [0, 0], q = []; for (let i = 0; i < N; i++) if (u.ok[i] && v.ok[i]) { const g1 = u.d[i] + u.d[i + N] + u.d[i + 2 * N], g2 = v.d[i] + v.d[i + N] + v.d[i + 2 * N]; q.push([g1, g2]); mu[0] += g1; mu[1] += g2; } if (q.length < 60) continue; mu[0] /= q.length; mu[1] /= q.length; let c = 0, s1 = 0, s2 = 0; for (const [g, k] of q) { c += (g - mu[0]) * (k - mu[1]); s1 += (g - mu[0]) ** 2; s2 += (k - mu[1]) ** 2; } if (s1 < 1e-3 * q.length || s2 < 1e-3 * q.length) continue; d += c / Math.sqrt(s1 * s2); n++; } return n && d / n > 0.55; };
  for (const x of klein) { const g = x.geschaetzt ? null : o.find((y) => !y.geschaetzt && gleich(y, x)); o.push({ ...x, gr: g ? g.gr : o.length }); }
  return o;
}
let kette = Promise.resolve();
self.onmessage = ({ data: { nr, was, daten } }) => {
  if (was === 'abbruch') { abbruch = true; return; }
  kette = kette.then(async () => { if (was === 'foto' || was === 'videostart') abbruch = false; try { const r = await tu[was](daten || {}, (text, wert) => self.postMessage({ nr, text, wert })); self.postMessage({ nr, fertig: true, r }); } catch (e) { self.postMessage({ nr, fehler: e.message || String(e) }); } });
};
