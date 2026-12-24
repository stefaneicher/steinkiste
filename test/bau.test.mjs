import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Katalog } from '../web/kern/katalog.js'; import { plane, K } from '../web/kern/bau.js'; import { ARTEN, formVon } from '../web/kern/modelle.js';
export const kat = new Katalog(JSON.parse(readFileSync(new URL('../web/daten/katalog.json', import.meta.url))));
export const probe = (n = 1) => { const o = {}; for (const b of kat.bau) { const g = b.a * b.b, m = g <= 2 ? 30 : g <= 4 ? 26 : g <= 8 ? 20 : g <= 16 ? 8 : 0; if (g <= 16 && (b.a <= 2)) for (const [i, f] of ['Rot', 'Blau', 'Gelb', 'Weiss', 'Hellgrau', 'Schwarz', 'Grün'].entries()) { const c = kat.farben.find((x) => x.name === f).i; o[b.i + '|' + c] = Math.round((m * n * (7 - i * 0.6)) / 5); } } return o; };
/** Unabhängige Nachzählung: jede Zelle genau einmal, nur Steine aus dem Bestand. */
export function pruefe(form, plan, frei) {
  const z = new Map(), t = {}, bau = new Map(kat.bau.map((b) => [b.i, b]));
  for (const b of plan.steine) {
    const k = bau.get(b.i); assert.ok(k && k.h === b.h && Math.min(b.a, b.b) === k.a && Math.max(b.a, b.b) === k.b);
    for (let q = 0; q < b.h; q++) for (let i = 0; i < b.a; i++) for (let j = 0; j < b.b; j++) { const c = K(b.x + i, b.y + j, b.z + q); assert.ok(form.m.has(c) && !z.has(c)); z.set(c, 1); }
    if (!b.fehlt) t[b.i + '|' + b.c] = (t[b.i + '|' + b.c] || 0) + 1;
  }
  assert.equal(z.size, form.m.size); for (const k in t) assert.ok(t[k] <= (frei[k] || 0), k);
}
for (const a of ARTEN) test('Vorlage ' + a.name, () => {
  const frei = probe(1.5), z = [];
  for (const cm of [a.min, 14, 20]) { const f = formVon(a.id, cm), p = plane(f, kat, frei, { zeit: 1500 }); pruefe(f, p, frei); z.push(`${cm} cm: ${p.cm.map((x) => x.toFixed(0)).join('×')}, ${p.n} Teile, fehlt ${p.nFehlt}, Gruppen ${p.gruppen}, steht ${p.steht}`); assert.equal(p.gruppen, 1, a.id + ' ' + cm); assert.equal(p.nFehlt, 0); assert.ok(p.steht, a.id + ' kippt ' + cm); }
  const f = formVon(a.id, 14), p = plane(f, kat, frei, { farbregel: 'auto', palette: a.farben }); pruefe(f, p, frei); z.push('Farben: ' + [...new Set(p.steine.map((b) => kat.farbe(b.c).name))].join('/') + ` fehlt ${p.nFehlt} Gr ${p.gruppen}`);
  console.log(a.name + ' | ' + z.join(' | '));
});
