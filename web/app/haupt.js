/** Startet die App und schaltet zwischen den drei Bereichen um. */
import { $, starte, melde } from './hilf.js';
import * as erfassen from './erfassen.js';
import * as kiste from './kiste.js';
import * as bauen from './bauen.js';
const seiten = ['erfassen', 'kiste', 'bauen'];
function zeige() {
  const h = location.hash.slice(1), s = seiten.includes(h) ? h : 'erfassen';
  for (const n of seiten) { $('s-' + n).hidden = n !== s; const a = document.querySelector(`nav a[href="#${n}"]`); if (n === s) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (s === 'erfassen') erfassen.zeichneStart(); if (s === 'kiste') kiste.zeigeKiste(); if (s === 'bauen') bauen.zeigeBauen(); window.scrollTo(0, 0);
}
try {
  await starte(); erfassen.start(); kiste.start(); bauen.start(); kiste.zeigeKiste(); addEventListener('hashchange', zeige); zeige();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Geraet && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => { /* ohne Zwischenspeicher weiter */ });
} catch (e) { melde('Die App konnte nicht starten: ' + e.message); throw e; }
