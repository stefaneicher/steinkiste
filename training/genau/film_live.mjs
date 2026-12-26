// Film durch den Live-Betrieb der App: node live.mjs <ordner> <bilder> → <ordner>/live.json. Je Erkennung vergehen im Film so viele Bilder wie am Rechner.
import { readFileSync, writeFileSync } from 'fs'; import { createRequire } from 'module'; import { spawnSync } from 'child_process';
const W = new URL('../../web/', import.meta.url).pathname, { Katalog } = await import(W + 'kern/katalog.js'), { Erkenner } = await import(W + 'kern/erkennung.js'), { Verfolger, Schau } = await import(W + 'kern/live.js'), { umkehr, abb, kleiner, mal } = await import(W + 'kern/bild.js');
const ort = createRequire(process.cwd() + '/x.js')('onnxruntime-web'); ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';
const [, , o, nb, jede = 5] = process.argv, kat = new Katalog(JSON.parse(readFileSync(W + 'daten/katalog.json'))), s = async (n) => ort.InferenceSession.create(readFileSync(W + 'netze/' + n + '.onnx')); let q = 7; const z = () => (q = (q * 48271) % 2147483647) / 2147483647;
const e = new Erkenner(ort, await s('finder'), await s('namen'), kat), V = new Verfolger(z), S = new Schau(e); S.suche([]); const B = 1280, H0 = 720, F = [];
const { stdout } = spawnSync('python3', ['-c', `import cv2,sys\nfor i in range(${nb}):sys.stdout.buffer.write(cv2.cvtColor(cv2.imread(f'${o}/{i:03d}.jpg'),cv2.COLOR_BGR2RGBA).tobytes())`], { maxBuffer: 2 ** 31 });
let liste = [], warte = null; for (let i = 0; i < nb; i++) {
  const bild = { w: B, h: H0, d: new Uint8ClampedArray(stdout.buffer, stdout.byteOffset + i * B * H0 * 4, B * H0 * 4) }, k = kleiner(bild, 640), r = V.schritt(k);
  if (warte && i >= warte.i) { liste = warte.l; warte = null; }
  let H = null; if (r.H) { H = mal(r.H, [1 / k.f, 0, 0, 0, 1 / k.f, 0, 0, 0, 1]); if (!warte && r.ruhig) warte = { i: i + +jede, l: structuredClone(await S.schau(bild, H, r.gain)) }; }
  F.push({ H, l: liste });
}
writeFileSync(o + '/live.json', JSON.stringify(F)); const w = JSON.parse(readFileSync(o + '/wahr.json')); let g = 0, t1 = 0, c = 0, b = 0; const frei = new Set(liste);
for (const t of w) { let m = 12, x = null; for (const [X, Y] of [[t.x, t.y], [210 - t.x, 297 - t.y]]) for (const p of liste) { const d = Math.hypot(p.x - X, p.y - Y); if (d < m) { m = d; x = p; } } if (!x) continue; frei.delete(x); g++; t1 += x.form === t.form; c += x.farbe === t.farbe; b += x.form === t.form && x.farbe === t.farbe; }
console.log(o, 'ohne Lage', F.filter((f) => !f.H).length, 'Teile', w.length, 'gefunden', g, 'form', t1, 'farbe', c, 'beide', b, 'übrig', frei.size);
