// Sestaví verzovanou v3 do dist/<verze>/ a zkontroluje rozpočty, config a zmrazenou v2.
// esbuild je jen nástroj pro build, do webu se nedostane.
import { build, transform } from 'esbuild';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const V = pkg.version, OUT = `dist/${V}`;
const fail = m => { console.error('✗ ' + m); process.exitCode = 1; };

// 1) zmrazená v2 (běží v produkci z dist/jarda.min.js) – nesmí se změnit
const FROZEN = {
  'dist/jarda.min.js': '50ec3d0dbece0d847800ebf0f57d1849f4130878cd008adbf70dbc08d4f95f57',
  'dist/jarda.css': '5c50d50c35d3c287ac64d6352f2b1cf139f5a08e54842cc4fbe022bb13165740'
};
for (const [f, h] of Object.entries(FROZEN)) {
  const got = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  if (process.env.PRINT_FROZEN) console.log(f, got);
  else if (got !== h) fail(`${f} se změnil – v2 je v produkci zmrazená`);
}

// 2) configy
const cfg = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const app = JSON.parse(fs.readFileSync('config.app.json', 'utf8'));
for (const k of ['whatsapp', 'index_url', 'formsubmit_endpoint', 'links', 'facts', 'texts', 'intents']) if (!(k in cfg)) fail(`config.json: chybí ${k}`);
for (const k of ['intent_rules', 'texts_v3', 'quote', 'contact']) if (!(k in app)) fail(`config.app.json: chybí ${k}`);
if (app.shipping) {
  if (app.shipping.free_from_czk != null && !app.shipping.free_note) fail('config.app.json: doprava zdarma bez podmínek (shipping.free_note)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(app.shipping.verified || '')) fail('config.app.json: shipping.verified (datum ověření na webu)');
}
if (app.ai_advisor && app.ai_advisor.enabled) { // AI poradce (3.3): jen odkaz do ChatGPT, žádné API
  let u = null; try { u = new URL(app.ai_advisor.url); } catch {}
  if (!u || u.protocol !== 'https:' || u.hostname !== 'chatgpt.com' || u.username || u.password) fail('config.app.json: ai_advisor.url musí být https://chatgpt.com/…');
  for (const k of ['ai_label', 'ai_aria', 'ai_note', 'ai_hint_nofind', 'ai_hint_complex']) if (!app.texts_v3[k]) fail(`config.app.json: texts_v3.${k} chybí`);
  if (!/ChatGPT/.test(app.texts_v3.ai_note || '') || !/ChatGPT/.test(app.texts_v3.ai_aria || '')) fail('config.app.json: texty AI poradce musí říkat, že se otevře v ChatGPT');
}
for (const c of app.calculators || []) if (!/^\/kalkulacky\/[a-z0-9-]+\/$/.test(c.u) || !c.t) fail(`config.app.json: kalkulačka ${c.u}`);
if (!Array.isArray(cfg.intents.doprava)) fail('config.json: intents musí zůstat ve tvaru pro v2 (pole slov)');
if (cfg.facts.free_shipping_from_czk != null && !process.env.ALLOW_FREE_SHIPPING) console.warn('! doprava zdarma je zapnutá – musí ji potvrdit majitel');

// 3) build
const css = (await transform(fs.readFileSync('src/jarda.css', 'utf8'), { loader: 'css', minify: true, target: ['safari12'] })).code;
fs.mkdirSync(OUT, { recursive: true });
const common = { bundle: true, minify: true, format: 'iife', target: ['es2017', 'safari12'], legalComments: 'none' };
await build({ ...common, entryPoints: ['src/loader.js'], outfile: `${OUT}/jarda.min.js`, define: { __VERSION__: JSON.stringify(V) },
  banner: { js: `/* ProMontaz – Jarda ${V} | github.com/dotejdne-cmd/promontaz-jarda */` } });
await build({ ...common, entryPoints: ['src/guard.js'], outfile: `${OUT}/guard.min.js`, banner: { js: `/* ProMontaz – Jarda ${V} ochrana formuláře */` } });
await build({ ...common, entryPoints: ['src/app.js'], outfile: `${OUT}/jarda-app.min.js`, define: { __VERSION__: JSON.stringify(V), __CSS__: JSON.stringify(css) },
  banner: { js: `/* ProMontaz – Jarda ${V} app */` } });

// 3b) kanál dist/stable/jarda.min.js – jediný řádek v Zápatí; výchozí verze pro všechny
const STABLE = String((pkg.jarda || {}).stable || '2');
fs.mkdirSync('dist/stable', { recursive: true });
if (STABLE === '2') {
  await build({ ...common, entryPoints: ['src/stub.js'], outfile: 'dist/stable/jarda.min.js', define: { __TARGET__: '"2"' },
    banner: { js: '/* ProMontaz – Jarda kanál stable → v2 */' } });
} else {
  if (!/^\d+\.\d+\.\d+$/.test(STABLE) || !fs.existsSync(`dist/${STABLE}/jarda.min.js`)) fail(`kanál stable → ${STABLE}: dist/${STABLE}/jarda.min.js neexistuje`);
  else fs.copyFileSync(`dist/${STABLE}/jarda.min.js`, 'dist/stable/jarda.min.js');
}
console.log(`dist/stable/jarda.min.js → ${STABLE === '2' ? 'v2 (dist/jarda.min.js)' : STABLE}`);

// 4) rozpočty (raw i gzip) – zavaděč se stahuje s každou stránkou, aplikace až při interakci
const BUDGET = { [`${OUT}/jarda.min.js`]: [10 * 1024, 4.1 * 1024] /* 3.1: +window.PMJ pro kalkulačky (~70 B gzip) */, [`${OUT}/jarda-app.min.js`]: [84 * 1024, 29 * 1024] /* jen při interakci; 3.0.4 +záloha FormSubmitu; 3.1 +ověřený nákup, vložený seznam, export; 3.2 +navigace Zpět/nabídka, stav poptávky, úpravy seznamu */, 'dist/stable/jarda.min.js': [10 * 1024, 4.1 * 1024] /* kopie zavaděče */, [`${OUT}/guard.min.js`]: [8 * 1024, 3 * 1024] /* jen na /nacenit-material/ */ };
for (const [f, [raw, gz]] of Object.entries(BUDGET)) {
  const b = fs.readFileSync(f), g = zlib.gzipSync(b, { level: 9 }).length;
  console.log(`${f}: ${(b.length / 1024).toFixed(1)} kB, gzip ${(g / 1024).toFixed(2)} kB`);
  if (b.length > raw || g > gz) fail(`${f} přesahuje rozpočet ${raw / 1024} kB / gzip ${gz / 1024} kB`);
}
