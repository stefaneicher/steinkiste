/** Führt nur Netze aus. Der Rechenteil (arbeiter.js) startet davon mehrere, damit sie auf verschiedenen Kernen laufen. */
import * as ort from '../fremd/ort/ort.wasm.min.mjs';
const netz = {}, wurzel = new URL('../', import.meta.url); let kette = Promise.resolve();
self.onmessage = ({ data: { nr, was, name, wasm, datei, ein } }) => {
  kette = kette.then(async () => {
    try {
      if (was === 'start') { ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: new URL('fremd/ort/ort-wasm-simd-threaded.mjs', wurzel).href }; ort.env.logLevel = 'error'; self.postMessage({ nr }); return; }
      if (was === 'lade') { netz[name] = await ort.InferenceSession.create(new Uint8Array(datei), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); self.postMessage({ nr }); return; }
      const f = {}; for (const k in ein) f[k] = new ort.Tensor('float32', ein[k].data, ein[k].dims);
      const r = await netz[name].run(f), aus = {}; for (const k in r) aus[k] = { data: Float32Array.from(r[k].data), dims: [...r[k].dims] }; self.postMessage({ nr, aus }, Object.values(aus).map((a) => a.data.buffer));
    } catch (e) { self.postMessage({ nr, fehler: e.message || String(e) }); }
  });
};
