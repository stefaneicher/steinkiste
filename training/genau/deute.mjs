// lk/lf (float16→32 roh) → Antworten der App: node deute.mjs <k.bin> <f.bin> <n> <aus.json>
import { readFileSync, writeFileSync } from 'fs'; const W = new URL('../../web/', import.meta.url).pathname, { Katalog } = await import(W + 'kern/katalog.js'), { Erkenner } = await import(W + 'kern/erkennung.js');
const [, , a, b, n, z] = process.argv, kat = new Katalog(JSON.parse(readFileSync(W + 'daten/katalog.json'))), e = new Erkenner(null, null, null, kat), A = readFileSync(a), B = readFileSync(b), K = new Float32Array(A.buffer, A.byteOffset, n * 1002), F = new Float32Array(B.buffer, B.byteOffset, n * 48), o = [];
for (let i = 0; i < n; i++) { const d = e.deute({ lk: K.subarray(i * 1002, i * 1002 + 1002), lf: F.subarray(i * 48, i * 48 + 48) }); o.push([d.vorschlaege.map((v) => v.form), +d.vorschlaege[0].p.toFixed(4), d.farbe, +d.pFarbe.toFixed(4), +d.gruppe.toFixed(3), +d.leer.toFixed(3)]); }
writeFileSync(z, JSON.stringify(o));
