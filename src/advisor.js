/* AI poradce ProMontaz.cz (3.3): jen odkaz do ChatGPT v nové záložce. Žádné API, žádný iframe, žádný síťový požadavek.
   Zapnutí a adresa jsou v config.app.json → ai_advisor. Bez platného https odkazu je funkce vypnutá (Jarda funguje beze změny). */
import { norm } from './search.js';

/* → {url, minWords, words} | null (vypnuto nebo neplatná adresa) */
export function advisorCfg(a) {
  if (!a || a.enabled !== true) return null;
  var u;
  try { u = new URL(String(a.url || '')); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  var mw = parseInt(a.complex_min_words, 10);
  return {
    url: u.href,
    minWords: mw > 0 ? mw : 8,
    words: (a.complex_words || []).map(function (w) { return norm(String(w)).replace(/[^a-z0-9]/g, ''); }).filter(Boolean)
  };
}

/* Složitější dotaz = otazník, dlouhá věta, nebo slovo z config.app.json → ai_advisor.complex_words
   (krátké slovo (< 5 znaků) se musí shodovat celé, delší stačí začátkem: „porad“ → poradit, poraďte). Hledání produktu běží normálně,
   nabídka AI se jen přidá. Z dotazu se nic neodesílá. */
export function isComplex(q, cfg) {
  if (!cfg) return false;
  var t = String(q || '');
  if (t.indexOf('?') > -1) return true;
  var w = norm(t).split(/[^a-z0-9]+/).filter(Boolean);
  if (w.length >= cfg.minWords) return true;
  return w.some(function (x) {
    return cfg.words.some(function (k) { return x === k || (k.length >= 5 && x.indexOf(k) === 0); });
  });
}
