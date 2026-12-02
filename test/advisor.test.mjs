import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { advisorCfg, isComplex } from '../src/advisor.js';

const app = JSON.parse(fs.readFileSync(new URL('../config.app.json', import.meta.url)));
const A = app.ai_advisor;

test('AI poradce: config je zapnutý, https odkaz na ChatGPT, texty říkají, že se otevře v ChatGPT', () => {
  const c = advisorCfg(A);
  assert.ok(c);
  assert.equal(c.url, 'https://chatgpt.com/b/promontaz-cz');
  assert.equal(app.texts_v3.ai_label, '✨ Poradit se s AI');
  assert.match(app.texts_v3.ai_note, /ChatGPT/);
  assert.match(app.texts_v3.ai_aria, /ChatGPT/);
  assert.match(app.texts_v3.ai_aria, /nové záložce/);
});
test('AI poradce: vypnuto nebo neplatná adresa = funkce se nezobrazí', () => {
  assert.equal(advisorCfg(undefined), null);
  assert.equal(advisorCfg({}), null);
  assert.equal(advisorCfg({ ...A, enabled: false }), null);
  assert.equal(advisorCfg({ ...A, enabled: 'true' }), null, 'jen výslovné true');
  assert.equal(advisorCfg({ ...A, url: '' }), null);
  assert.equal(advisorCfg({ ...A, url: 'chatgpt.com/b/x' }), null);
  assert.equal(advisorCfg({ ...A, url: 'http://chatgpt.com/b/x' }), null, 'jen https');
  assert.equal(advisorCfg({ ...A, url: 'javascript:alert(1)' }), null);
  assert.equal(advisorCfg({ ...A, url: 'https://user:pw@chatgpt.com/b/x' }), null);
});
test('složitý dotaz: otazník, dlouhá věta, otázka/rada; běžné hledání produktu ne', () => {
  const c = advisorCfg(A);
  for (const q of ['čím vyztužit podlahu nad garáží', 'jaký vrut do OSB?', 'poraďte s izolací', 'rozdíl mezi PIR a EPS', 'doporučení lepidla na dřevo',
    'potřebuji sestavit materiál na dřevostavbu rodinného domu o rozloze sto metrů', 'vrut 5x60?'])
    assert.ok(isComplex(q, c), q);
  for (const q of ['vrut 5x60', 'kramle 10x200', 'CYKY 3x2,5', 'OSB 18', '200 ks vrut 5x60', 'kabel CYKY 3x2,5 50 m', 'jakost'])
    assert.ok(!isComplex(q, c), q);
});
test('složitý dotaz: bez zapnuté funkce nikdy', () => {
  assert.equal(isComplex('jaký vrut do OSB?', null), false);
});
test('složitý dotaz: práh slov a slova jdou z configu', () => {
  const c = advisorCfg({ ...A, complex_min_words: 3, complex_words: ['xyzzy'] });
  assert.ok(isComplex('a b c', c));
  assert.ok(!isComplex('a b', c));
  assert.ok(isComplex('Xyzzy', c));
  assert.ok(!isComplex('jak', c), 'slova z výchozího seznamu už neplatí');
});
