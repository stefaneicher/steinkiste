/** Versteht einen gesprochenen oder getippten Wunsch, ohne Internet. */
const ZAHL = { ein: 1, eins: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, 'zwölf': 12, 'fünfzehn': 15, zwanzig: 20, 'fünfundzwanzig': 25, dreissig: 30, vierzig: 40, 'fünfzig': 50 };
const FARBEN = [['hell ?grau', 'Hellgrau'], ['dunkel ?grau', 'Dunkelgrau'], ['dunkel ?blau', 'Dunkelblau'], ['hell ?blau', 'Azurblau'], ['dunkel ?rot', 'Dunkelrot'], ['dunkel ?grün', 'Dunkelgrün'], ['hell ?grün', 'Limette'], ['rot', 'Rot'], ['blau', 'Blau'], ['gelb', 'Gelb'], ['grün', 'Grün'], ['weiss', 'Weiss'], ['schwarz', 'Schwarz'], ['grau', 'Hellgrau'], ['orange', 'Orange'], ['braun', 'Braun'], ['beige', 'Beige'], ['rosa|pink', 'Rosa'], ['lila|violett', 'Violett'], ['türkis', 'Türkis']];
export function verstehe(text, arten, kat) {
  const t = ' ' + text.toLowerCase().replace(/ß/g, 'ss').replace(/[.!?;:«»"]/g, ' ') + ' ', o = { art: null, cm: null, farbregel: null, ohne: [], anders: null };
  let laenge = 0; for (const a of arten) for (const w of a.woerter) if (t.includes(w) && w.length > laenge) { o.art = a.id; laenge = w.length; }
  const z = t.match(/(\d+(?:[.,]\d+)?|[a-zäöü]+) ?(cm|zentimeter|centimeter|mm|millimeter|meter|m)(?= )/);
  if (z) { const n = parseFloat(z[1].replace(',', '.')) || ZAHL[z[1]]; if (n) o.cm = /^(mm|milli)/.test(z[2]) ? n / 10 : /^(m|meter)$/.test(z[2]) ? n * 100 : n; }
  if (!o.cm) { if (/ (wie|als) (meine|eine|die) hand /.test(t)) o.cm = 17; else if (/finger/.test(t)) o.cm = 8; else if (/riesig|sehr gross|so gross wie möglich|maximal/.test(t)) o.cm = 34; else if (/mini|winzig/.test(t)) o.cm = 8; else if (/klein/.test(t)) o.cm = 11; else if (/ gross/.test(t)) o.cm = 26; else if (/mittel/.test(t)) o.cm = 18; }
  let rest = t;
  for (const [re, name] of FARBEN) {
    const f = kat.farben.find((x) => x.name === name); if (!f) continue;
    const nein = new RegExp('(?:ohne|kein(?:e|en)?|nicht) (?:' + re + ')(?:e|er|es|en|em)?(?= )');
    if (nein.test(rest)) { o.ohne.push(f.i); rest = rest.replace(nein, ' '); continue; }
    const ja = new RegExp(' (?:' + re + ')(?:e|er|es|en|em)?(?= )'); if (ja.test(rest)) { if (o.farbregel === null) o.farbregel = f.i; rest = rest.replace(ja, ' '); }
  }
  if (/farbe[n]? (ist |sind )?(mir )?egal|egal welche farbe|bunt|kunterbunt/.test(t)) o.farbregel = 'egal'; else if (o.farbregel === null && /passend|einfarbig|schöne farben/.test(t)) o.farbregel = 'auto';
  return o;
}
