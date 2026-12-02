# Jarda: prodejní asistent ProMontaz.cz

Lehký průvodce nákupem bez AI a bez placených služeb. Najde materiál v katalogu (fotka, cena s DPH, kód, odkaz), vloží jednoduché produkty do košíku přes Shoptet, sestaví seznam k nacenění a odešle B2B poptávku i s přílohami. Na dotazy k dopravě, platbě, objednávkám a fakturám odpovídá jen texty z configu a odkazy. Nic si nevymýšlí: žádná skladovost, termíny, slevy ani technická doporučení.

**Stav (2. 12. 2026):** zákazníci mají **3.2.0** (kanál `stable`, vydáno na základě předběžného schválení majitele). Rollback: `"stable": "3.1.1"` + `npm run build` + commit do `main`. Viz [Novinky 3.2](#novinky-32).
**3.3.0 (AI poradce) je připravena jako testovací verze, `stable` zůstává 3.2.0** – viz [Novinky 3.3](#novinky-33) a postup vydání tam.

**3.1.1** (oprava proti 3.1.0, chyba byla i v 3.0.7):
- Poptávka s přílohami spouštěla automatické sledování formulářů v GA4 (`form_start` a `form_submit`, zjištěno živě s funkčním gtag.js). Gtag přepisuje `HTMLFormElement.prototype.submit`, proto se skrytý formulář teď odesílá nativní funkcí z prázdného iframe. Ověřeno skutečnou poptávkou: přijata, 0× `form_*`.
- `quote.probe_timeout_ms` zvednut 6 → 12 s. FormSubmit odpovídal za 5–6 s a Jarda pak zbytečně hlásil „neodpovídá“ (jen config, platí pro všechny verze).

| | v2 (dřív v produkci) | v3 |
|---|---|---|
| Soubor ve Shoptetu | `dist/jarda.min.js?v=2` | `dist/stable/jarda.min.js` (kanál) |
| Stahuje se se stránkou | 23 kB JS (9,6 kB gzip) + config + logo 11,5 kB | zavaděč 8 kB (3,5 kB gzip) + config + logo 2,5 kB |
| Při otevření | CSS 9 kB | aplikace s CSS 43 kB (15,5 kB gzip) + `config.app.json` |
| Měření v GA4 | **nedorazí** (`dataLayer.push`, web nemá GTM) | `gtag('event', …, {send_to: 'GA4'})` |

## Nasazení: jeden řádek v Zápatí napořád

Zápatí bude mít jediný řádek, **kanál** `dist/stable/jarda.min.js`:
```html
<script defer src="https://dotejdne-cmd.github.io/promontaz-jarda/dist/stable/jarda.min.js"></script>
```
- Kanál dnes ukazuje na **v2**, takže zákazníci po výměně řádku nepoznají rozdíl (malý stub 0,6 kB gzip, který načte v2).
- **Test jiné verze jen ve vašem prohlížeči:** otevřete `https://www.promontaz.cz/?pmj_ver=3.0.7`. Volba se uloží do localStorage tohoto prohlížeče a platí na všech stránkách, dokud ji nezrušíte přes `?pmj_ver=reset`. `?pmj_ver=2` vynutí v2. Neexistující verze se sama vrátí na výchozí. Ostatní zákazníci nic nepoznají.
- `?pmj=test` jen označí testovací poptávky (předmět „TEST –“, `jarda_test` v měření). Verzi nevybírá. Pro test v3 použijte obojí: `?pmj_ver=3.0.7&pmj=test`.
- **Přepnutí všech zákazníků** (bez úpravy Shoptetu): v `package.json` nastavit `"jarda": {"stable": "3.0.4"}`, spustit `npm run build` a commitnout do `main`. Do 10 minut (cache GitHub Pages) mají všichni v3. Kanál je pak kopie zavaděče v3, takže nepřibude žádný požadavek navíc.
- **Rollback:** `"stable": "2"` (nebo předchozí verze), build a commit. Do 10 minut je zpět. Nouzově: `config.json → "enabled": false` vypne v3, nebo v Zápatí vrátit přímo `…/dist/jarda.min.js?v=2`.
- Dvě instance nevzniknou: každá verze se ukončí, pokud už Jarda na stránce běží (`window.__pmj`), i kdyby v Zápatí zůstal i starý řádek.

## Verzování a vydání

- Kód je v `src/`. `npm run build` vytvoří `dist/<verze z package.json>/` (`jarda.min.js` = zavaděč, `jarda-app.min.js` = aplikace se styly).
- **Každá změna kódu = nová verze** v `package.json`, tedy nový adresář a nová adresa v Zápatí. Prohlížeče tak nikdy nemíchají starý a nový kód a cache nevadí.
- `dist/jarda.min.js` a `dist/jarda.css` jsou zmrazená v2 (kontrolní součty v `scripts/build.mjs`). Zdroj v2 je v commitu `1bd35e3` na `main` (lokální tag `v2.0.0`).
- CI (`.github/workflows/test.yml`) při každém push spustí:
  - jednotkové testy,
  - build s rozpočty velikosti (zavaděč ≤ 4,1 kB gzip, aplikace ≤ 29 kB gzip – stahuje se až při interakci),
  - kontrolu, že `dist/` odpovídá `src/`,
  - kontrolu, že se zveřejněné verze nezměnily (`check:release`),
  - regresní testy v prohlížeči.

## Úpravy bez programování

| Soubor | Co v něm je | Kdy se stahuje |
|---|---|---|
| `config.json` | Zapnutí/vypnutí, auto-bublina, kontakty, odkazy, fakta o dopravě a platbě, základní texty (sdílené s v2) | se stránkou (~2 kB gzip) |
| `config.app.json` | Pravidla pro rozpoznání dotazů, synonyma, texty v3, nastavení poptávky a košíku | až při otevření Jardy |

- `facts.*`: minimální objednávka (450 Kč, ověřeno v košíku Shoptetu 19. 11. 2026), doprava od 143,10 Kč s DPH, kabely jen na adresu, platba. `free_shipping_from_czk` zůstává `null`, protože 3.0.x by vypsala hranici bez výjimek.
- `shipping` (config.app.json, čte 3.1+): ověřená pravidla dopravy z /doprava-platba/ (hmotnost, dřevo, palety), doprava zdarma od 5 999 Kč **s výjimkami** (`free_note`) a datum ověření `verified`. Build odmítne dopravu zdarma bez výjimek a bez data ověření. Na webu má přednost hodnota ze Shoptetu (`cartInfo.freeShippingFrom`).
- `calculators`: 12 kalkulaček z /kalkulacky/ s klíčovými slovy. Hledání „osb 18“ nabídne kalkulačku OSB.
- `cart_add.b2b_hint_from_czk`: od této částky (15 000 Kč) Jarda v nákupním řádku nabídne nacenění. Nic neslibuje, žádné slevy.
- `intent_rules`: `{záměr: {phrases, words}}`. Fráze má 3 body, slovo 2 body. Jedno slovo ve věcném dotazu (např. „telefonní kabel“) zákazníka nepřesměruje: Jarda hledá produkt a záměr jen nabídne jako tlačítko.
- `synonyms`: jen technicky rovnocenné výrazy. Převzato ze schváleného seznamu promontaz-search v3.
- `cart_add.enabled`: tlačítko „Do košíku“ (jen produkty bez variant, viz níže).
- `quote`: formáty a limity příloh, volby termínu.
- `intents` a `search_replace` v `config.json` čte i v2. Jejich tvar neměňte.

## Funkce v3

**Hledání.**
- Lokální index z promontaz-search: jen čtení, stahuje se až při prvním hledání (~1 MB gzip) a připravuje po dávkách.
- Normalizace rozměrů, diakritiky a koncovek. Čísla se nedoplňují (`m8 ≠ m80`).
- Řazení: přesná shoda v názvu, první slovo, vše v názvu.
- Synonyma a vyhledání podle kódu a EAN.
- Karta produktu: náhled 100×100 ze Shoptetu (`/user/shop/related/`), cena s DPH (u variant „od“), kód, „+ k nacenění“, „Do košíku“ nebo „Vybrat variantu“.
- Bez výsledku: Jarda řekne, které slovo v katalogu není, a výsledky bez něj nabídne jen na kliknutí. Dotaz lze přidat k nacenění.
- Přes 5 výsledků vede odkaz na `/vyhledavani/?string=…`.

**Do košíku.** Volá `shoptet.cartShared.addToCart({productCode, amount: 1})`.
- Jen produkty bez variant a jen pokud Shoptet API na stránce existuje.
- „✓ V košíku“ se ukáže až po události `ShoptetCartUpdated`. Jinak Jarda nabídne otevřít produkt.
- Ověřeno na živém webu (testovací košík).
- Kódy v indexu odpovídají kódům ve Shoptetu (namátkou ověřeno přes Shoptet API).

**Rozpoznání dotazů.** Materiál, B2B nacenění, doprava, platba, existující objednávka, faktura/doklad, obchodník. U nejasného dotazu se Jarda zeptá.

**Kontext stránky.**
- Produkt: čip „Větší množství? Naceníme“ (s množstvím z pole Množství).
- Montážní sada: „Co obsahuje sada“, pouze komponenty uvedené v popisu jako `(SKU …)`.
- Košík: chybějící částka do minima (z dataLayer) a „Poslat košík k nacenění“.
- Automatická bublina: max 1× za relaci, ne v košíku ani v pokladně, kontextový text, trvale vypnutelná.

**B2B poptávka.**
- Viditelná pole: seznam (předvyplněný), přílohy, e-mail nebo telefon, PSČ.
- Pod rozbalením: IČO (s kontrolou), termín, poznámka.
- Přílohy stejně jako ověřený formulář /nacenit-material/: PDF, XLSX, CSV, JPG, PNG, max 10 souborů a 10 MB, kontrola skutečného formátu souboru.
- **ZIP se nepřijímá**: FormSubmit s ním ověřený není a jiný formulář na webu ho také nebere.

**Spolehlivé odeslání.**
- Odesílá se skrytý formulář. Viditelný zůstává, takže návrat tlačítkem Zpět nic nesmaže.
- Rozepsaná poptávka se drží v `sessionStorage` (jen tato karta), seznam v `localStorage`.
- Dvojí odeslání brání zámek tlačítka. Po návratu z bfcache (iOS) se zámek uvolní.
- `jarda_quote_submit` = formulář odeslán. `jarda_quote_accepted` = FormSubmit poptávku přijal a vrátil zákazníka na `?pmj_sent=ID`. To **není** potvrzení doručení do schránky, to ze stránky ověřit nejde.
- Bez návratu do 20 s: při dalším otevření Jarda upozorní („možná se neodeslala“) a seznam zůstává.
- Obnovení stránky s `?pmj_sent` se nezapočítá dvakrát.

**Osobní údaje.** E-mail, telefon, IČO ani poznámka nikdy nejdou do měření. Hledané výrazy se čistí od e-mailů a telefonních čísel. Kontakt se ukládá jen do `sessionStorage` a po přijetí se maže.

## Novinky 3.3

**AI poradce ProMontaz.cz** (oficiální firemní poradce v ChatGPT). Jarda ho jen **nabídne odkazem**; žádné API, žádný iframe, žádná knihovna, žádná placená služba a žádný síťový požadavek (ChatGPT se nestahuje, dokud zákazník neklikne – ověřeno testem).

- **Kde se nabízí.**
  - Hlavní nabídka: čip **„✨ Poradit se s AI“** (za „Vložit seznam materiálu“) a pod čipy věta, že se poradce otevře v ChatGPT.
  - Neúspěšné hledání (bez výsledků) a nedostupný katalog: věta „Nenašli jste?…“, tlačítko a upozornění na ChatGPT.
  - Složitější dotaz (výsledky se zobrazí jako vždy, nabídka AI přibude pod nimi): dotaz s otazníkem, aspoň 8 slov, nebo slovo z `ai_advisor.complex_words` (jak, jaký, proč, čím, poradit, doporučit, rozdíl, vhodný, srovnat…). Běžné hledání („OSB 18“, „vrut 5x60“) AI nenabízí.
- **Jak se otevře.** Je to obyčejný odkaz `<a target="_blank" rel="noopener noreferrer">`. Stránka ProMontaz.cz ani panel Jardy se nemění, takže **košík, seznam k nacenění, rozepsaná poptávka i přílohy zůstanou** (test porovnává stav před a po kliku). `noreferrer` = ChatGPT nedostane adresu stránky. Z dotazu ani ze seznamu se do ChatGPT nic nepředává.
- **Jasně řečeno zákazníkovi.** U každé nabídky: „AI poradce se otevře v ChatGPT v nové záložce. Váš košík, seznam i rozepsaná poptávka tu zůstanou. Odpovědi AI jsou orientační, cenu a dostupnost potvrdí obchodník. Do chatu nepište osobní údaje.“ Čtečka obrazovky čte „Poradit se s AI. Poradce se otevře v ChatGPT v nové záložce.“
- **Konfigurace** (`config.app.json` → `ai_advisor`, texty v `texts_v3.ai_*`):
  ```json
  "ai_advisor": { "enabled": true, "url": "https://chatgpt.com/b/promontaz-cz", "complex_min_words": 8, "complex_words": ["jak", "jaky", "porad", …] }
  ```
  `enabled: false` funkci vypne (nabídka zmizí všude), neplatná nebo ne-https adresa také. Změna se projeví do 10 min (cache Pages), bez nového buildu. Build odmítne `url` mimo `https://chatgpt.com/…` a texty, které by neříkaly „ChatGPT“. Config čtou jen 3.3+ (starší verze klíč ignorují).
- **Měření.** Nová událost **`jarda_ai_advisor_click`** jen do GA4 (`send_to: GA4`): `ai_source` (`menu` / `no_results` / `index_error` / `complex`) a `page_type`, plus běžné `jarda_version`. Bez hledaného výrazu, seznamu a osobních údajů. Počítá klik levým i prostředním tlačítkem; otevření „z kontextové nabídky“ nezachytí nic.
- **Beze změny.** Hledání, nákup, košík, poptávka, navigace Zpět i měření ostatních událostí. Zavaděč zůstal 4,03 kB gzip (limit 4,1), aplikace 28,15 kB gzip (limit 29, 3.2.0: 27,65), stahuje se jen při interakci.
- **Přístupnost a mobil.** Odkaz je v `<a>` (ne tlačítko), vizuálně stejný čip s čárkovaným okrajem; ≥ 44 px na mobilu, tmavší text poznámky (kontrast ≥ 4,5 : 1). Emulace iPhone 13 v Chromiu, ne fyzický iPhone.

**Postup vydání 3.3.0** (podle stávajícího systému):

1. Test na živém webu: nasadit `dist/3.3.0/` do `main` (`stable` zůstává 3.2.0, zákazníci nic nepoznají) a otevřít `https://www.promontaz.cz/?pmj_ver=3.3.0&pmj=test`. Zpět: `?pmj_ver=reset`.
2. Ručně ověřit checklist níže (hlavně že odkaz opravdu otevře firemního poradce – z vývojového prostředí ho ověřit nešlo).
3. Po schválení majitele: `package.json → "jarda": {"stable": "3.3.0"}`, `npm run build`, commit „Vydání (schváleno majitelem): stable → 3.3.0“ do `main`. Do 10 min mají všichni 3.3.0.
4. **Rollback:** `"stable": "3.2.0"` + `npm run build` + commit. Rychlé vypnutí jen AI bez návratu verze: `ai_advisor.enabled: false` v `config.app.json`. Zveřejněné adresáře `dist/3.x.y/` se nemění.

**Checklist ručního testu 3.3.0** (`?pmj_ver=3.3.0&pmj=test`):

- [ ] Hlavní nabídka: čip „✨ Poradit se s AI“ + věta o ChatGPT. Klik otevře **novou záložku** s firemním poradcem, záložka s webem i Jarda zůstanou.
- [ ] Před klikem v záložce Síť (DevTools) nic z chatgpt.com.
- [ ] Do košíku vložit zboží, přidat položky do seznamu, rozepsat poptávku (telefon + příloha) → klik na AI → vrátit se: košík, seznam, text i příloha beze změny.
- [ ] Hledání „zlatý hřebík 3x50“ → nabídka AI. „osb 18?“ → výsledky + nabídka AI. „osb 18“ → bez nabídky AI.
- [ ] iPhone Safari a Android Chrome: čip i tlačítko jdou klepnout, otevře se nová záložka (případně aplikace ChatGPT), po návratu je Jarda otevřený.
- [ ] GA4 DebugView: `jarda_ai_advisor_click` s `ai_source` a `page_type`, nic dalšího.

## Novinky 3.2

Zákazník nikdy neuvízne a nic neztratí. Žádné nové chatovací funkce, žádná nová data.

- **Navigace.** Nad polem pro psaní je při každém kroku **← Zpět** (s názvem předchozího kroku, např. „← Výsledky „vrut 5x60““), **← Změnit volbu** (když předchozí krok byla volba v nabídce nebo upřesnění dotazu) a **Hlavní nabídka**. V nabídce je **Pokračovat** – návrat do rozpracované činnosti; po přechodu na jinou stránku webu „Dokončit rozepsanou poptávku“, „Seznam k nacenění (N)“ a „Poslední hledání“.
  - Model: zásobník logických obrazovek (nejvýš 12) v paměti. Obrazovka se při Zpět jen znovu vykreslí z dat v paměti – nic se znovu nehledá, neověřuje, nevkládá do košíku ani do seznamu, neodesílá ani neměří. Krok, který už v zásobníku je, ho zkrátí (Seznam → Poptávka → Seznam nevytvoří smyčku). `window.history` se nepoužívá.
  - Produkt z výsledků („Do košíku“) je vlastní krok: ověření balení → Zpět na výsledky. Po vložení do košíku: „Zobrazit košík“, „Pokračovat v nákupu“ (zpět na výsledky), „Hledat další“.
  - **Upravit hledání** (u výsledků i bez výsledků) vrátí poslední dotaz i s množstvím do pole. Šipka nahoru v prázdném poli totéž.
- **Poptávka – jeden stav pro celou stránku.** Přílohy jsou v paměti a přežijí Zpět, úpravu seznamu i opakované otevření poptávky (dřív se při každém otevření smazaly). Texty a kontakt se ukládají okamžitě (dřív se zpožděním 400 ms). Zámek odeslání platí i pro znovu vykreslený formulář; „Zkusit přesto odeslat“ po výpadku odešle aktuální formulář. Na stránce je vždy jen jeden formulář. Po přijetí poptávky vede Zpět jen do nabídky.
  - Životní cyklus: prázdná → rozepsaná → kontrola → odesílá se (zámek) → přijatá (seznam, koncept i přílohy smazány) | nepřijatá / bez odpovědi / výpadek (zámek uvolněn, vše zůstává).
  - Po načtení jiné stránky prohlížeč soubory neuchová – Jarda to řekne a jmenuje je („vyberte znovu“).
- **Kontrola před odesláním bez dalšího kroku.** Seznam je ve formuláři jako přehled (množství, název, kód; chybějící počet zvýrazněný) s tlačítkem „Upravit seznam“. Pole pod ním je jen pro doplnění („Další materiál nebo poznámka“). FormSubmit dostává stejné pole „Seznam materiálu“ jako dřív.
- **Neuvedený počet už není 1 kus.** `r.l.q || 1` a podobné výchozí hodnoty vytvářely falešně potvrzené množství (např. „1× Dotaz: zlatý hřebík 3x50 20 ks“). Teď `q = 0` = „počet neuveden“: v seznamu prázdné zvýrazněné pole, v poptávce „– POČET NEUVEDEN“, v CSV prázdná buňka. Sloučení stejné položky bez počtu nic nepřičte. Řádek vloženého seznamu jde jako text bez množství v názvu a s počtem zvlášť.
- **Jednotka a balení už u ceny.** Z indexu promontaz-search (pozice 10 a 11): „319 Kč / bal (100 ks) s DPH“, „37 Kč / m“ – stejné pravidlo jako vyhledávání 3.2.0, jen u produktů bez variant a jen když index jednotku zná. Před vložením do košíku Jarda dál ověřuje stránku produktu (noční index ověření nenahrazuje).
- **Seznam.** Počet se mění i hned v potvrzení „Přidáno do seznamu“ (bez nového hledání). Štítek „produkt KÓD“ vs. „k upřesnění“, souhrn „N položek · u M chybí počet“, odebrání s možností **Vrátit**. Položku, která už v seznamu je, nejde z výsledků přidat znovu („✓ V seznamu“).
- **Košík bez blokujícího okna.** Shoptet po vložení otevíral okno „Přidáno do košíku“ (rozšířená objednávka), které si bralo fokus klávesnice – do otevřeného Jardy pak nešlo psát (platilo i pro 3.1.1, na mobilu je okno navíc schované pod panelem). Jarda teď volá `addToCart(…, silent = true)`: hlavička košíku i `ShoptetCartUpdated` fungují dál, potvrzení a „Zobrazit košík“ dává Jarda. Nastavení Shoptetu se nemění; při nákupu mimo Jardu se okno zobrazuje jako dřív.
- **Košík.** Druhé vložení téhož produktu během probíhajícího vložení se ignoruje (dvojklik). Při dalším otevření produktu Jarda řekne „Z Jardy už máte v košíku 1 bal. – další vložení se přičte“.
- **Vložený seznam.** Rozepsaný text přežije Zpět; „Přidat vše k nacenění“ jde jen jednou. Navržený produkt je označen „Návrh“ (s jednotkou), nezaškrtnutý jde jako text.
- **Mobil.** Na iOS Safari panel sleduje viditelnou oblast (`visualViewport`), takže pole a tlačítka nejsou pod klávesnicí. Dlouhá obrazovka (výsledky, poptávka) se ukáže od začátku, ne od konce. Všechna tlačítka ≥ 44 px (i „Seznam“ v hlavičce a odkazová tlačítka). Testováno v emulaci iPhone 13 v Chromiu, ne na fyzickém iPhonu.
- **Přístupnost.** Navigace je `<nav>`; po Zpět dostane fokus nová obrazovka. Primární tlačítka mají tmavší oranžovou (#B85600): bílý text na #E8730C měl kontrast 3,05 : 1, WCAG AA chce 4,5 : 1.
- **Měření.** Nová událost `jarda_nav` (`nav`: back/home/resume/edit_query, `from`, `to` = typ kroku, např. results/product/quote). Bez dotazu i osobních údajů. `jarda_quote_start` se měří jednou za stránku.
- Velikost aplikace 27,6 kB gzip (3.1.1: 24,0 kB), stahuje se jen při interakci; zavaděč beze změny (4,03 kB).

## Novinky 3.1

Zaměřeno na dokončený nákup a kvalitní poptávky, ne na nové chatovací funkce.

- **Množství v dotazu.** „200 ks vrut 5x60“, „kabel CYKY 3x2,5 50 m“, „20× OSB 18“. Dřív takový dotaz nenašel nic (číslo 200 se bralo jako rozměr).
- **Ověřený nákup (Do košíku).** Před vložením Jarda načte stránku produktu v e-shopu a převezme z ní jednotku (`/ bal`, `/ m`), parametr „Obsah balení“, min/krok/max pole Množství, cenu s DPH a kód. Pak:
  - „250 ks“ u vrutů po 1000 ks převede na **1 bal.**,
  - zobrazí cenu celkem a hlídá min/krok,
  - u nejasné jednotky se zeptá.
  Bez ověření (jiný kód, chyba sítě, varianty) se do košíku nic nevloží a Jarda nabídne odkaz na produkt. Index se staví jednou za noc a jednotky ani balení nemá, proto se čte stránka. Ověřeno na živém webu: do skutečného košíku Shoptetu šlo 1 bal. VR_10005 a 25 m kabelu.
- **Vložený seznam materiálu.** Čip „Vložit seznam materiálu“ nebo vložení víceřádkového textu do pole (i tabulka z Excelu). Každý řádek se dohledá v katalogu a označí: nalezeno / upřesněte rozměr nebo typ / mimo katalog / chybí počet. Jedním tlačítkem jde vše k nacenění: nalezené jako konkrétní produkt, ostatní jako text.
- **Export seznamu.** CSV pro Excel (středník, UTF-8) a kopírování. Jen položky, žádné kontaktní údaje.
- **Kalkulačky.** Čip „Spočítat spotřebu“ vypíše 12 kalkulaček. Hledání nabídne odpovídající kalkulačku. Kalkulačky mohou výsledek poslat Jardovi, viz níže.
- **Doprava.** Ověřené podmínky: 143,10 / 220 / 330 Kč podle hmotnosti, dřevo individuálně od 1 000 Kč, palety individuálně, zdarma od 5 999 Kč s výjimkami, kabely jen na adresu. Žádné dodací lhůty ani slib společné expedice.
- **Hledání: typ kabelu.** „cyky-j 3x2,5“ dřív nenašel nic a „cyky-o 3x1,5“ vracel i CYKY-J. Stejně tak „h07v-k“ vracel i H07V-U (pevný místo ohebného). Opraveno. Na 45 běžných dotazech nad produkčním indexem se jinak výsledky nezměnily.
- **Rychlost.** Katalog se začne stahovat s prvním napsaným znakem, ne až po Enteru. Aplikace se stahuje až při interakci: 23,8 kB gzip (dřív 18 kB). Zavaděč na každé stránce má 4,03 kB gzip (dřív 3,96 kB).
- **Oprava v šabloně Merkur.** Šablona skrývá nativní zaškrtávací políčka. Jarda je teď vynucuje vlastním stylem.

### Kalkulačka → Jarda (bez opisování)

Do skriptu kalkulačky ve Shoptetu přidejte tlačítko „Poslat k nacenění“ s tímto voláním. Funguje, i když se Jarda ještě nenačetl:
```js
function poslatJardovi(polozky) { // [{n: 'OSB 2500/1250/18 RH', c: 'J_00076', u: '/osb-desky/osb-2500-1250-18-rh/', q: 14, un: 'ks'}]
  (window.pmjQueue = window.pmjQueue || []).push({ items: polozky, source: 'kalk-osb' });
}
```
- Jarda položky vyčistí (jen text, odkazy jen na promontaz.cz, nejvýše 100 položek), přidá je do seznamu a otevře seznam.
- Do měření jde jen `jarda_api_add` se zdrojem a počtem.
- Kalkulačky dnes vkládají do košíku samy (`cartShared.addToCart`, počet balení). Tohle je doplněk pro větší odběry a poptávky.

## Měření (GA4)

Web nemá GTM, jen gtag.js se skupinou `GA4` (`G-3KY8CWHMHY`) a Google Ads. Jarda posílá události **jen do GA4** (`send_to: 'GA4'`), nikdy do Ads. Poptávky Jardy tak nejsou nákupní konverze. Souběžně jdou i do `dataLayer` (pro případný GTM a testy).

| Událost | Parametry |
|---|---|
| `jarda_open` | `jarda_source` (click/teaser/quote_accepted), `page_type` |
| `jarda_teaser_show`, `jarda_noauto` | `page_type` |
| `jarda_chip_click` | `chip`, `page_type` |
| `jarda_intent` | `intent`, `mode` (direct/mixed/clarify) |
| `jarda_search` | `search_term`, `results_count` (−1 = index nedostupný), `page_type` |
| `jarda_search_no_results` | `search_term`, `missing_term` |
| `jarda_product_click` | `item_id` (kód), `index`, `search_term` |
| `jarda_add_to_list` | `item_source` (search/product/set/cart/free_text/partial), `list_count` |
| `jarda_add_to_cart` | `item_id`, `result` (ok/fail), `quantity`, `qty_conversion` (default/same/pack/ask) |
| `jarda_cart_verify` | `item_id`, `result` (ok/variant/mismatch/error), `qty_conversion` |
| `jarda_list_import` | `lines`, `matched`, `ambiguous`, `unmatched`, `missing_qty` |
| `jarda_list_export` | `format` (csv/copy), `list_count` |
| `jarda_calc_click` | `calc`, `from` (chip/search) |
| `jarda_api_add` | `api_source` (např. kalk-osb), `items_added` |
| `jarda_nav` (3.2) | `nav` (back/home/resume/edit_query), `from`, `to` (typ kroku) |
| `jarda_ai_advisor_click` (3.3) | `ai_source` (menu/no_results/index_error/complex), `page_type` |
| `jarda_list_view` | `list_count` |
| `jarda_quote_start` | `list_count`, `quote_source` |
| `jarda_quote_submit` | `lead_id`, `items_count`, `attachments_count`, `has_zip`, `has_ico`, `quote_source` |
| `jarda_quote_accepted` | `lead_id`, `items_count`, `attachments_count` |
| `jarda_quote_unconfirmed` | `lead_id` |
| `jarda_whatsapp`, `jarda_contact_click` | `context`, `channel`, `list_count` |

Všechny události mají `jarda_version`. Postup v GA4 a návrh reportu je v [`docs/REPORT.md`](docs/REPORT.md).

**Obchodní konverze (doporučení pro GA4 → Administrace → Klíčové události):**

| Cíl | Událost | Poznámka |
|---|---|---|
| Poptávka přijata | `jarda_quote_accepted` | hlavní metrika; `lead_id` páruje s e-mailem na info@ |
| Zboží v košíku | `jarda_add_to_cart` s `result = ok` | v GA4 přes „Vytvořit událost“ (podmínka `result = ok`) jako `jarda_cart_ok` |
| Předání obchodníkovi | `jarda_whatsapp`, `jarda_contact_click` | kontakt mimo web |
| Kvalita hledání | `jarda_search_no_results`, `jarda_list_import.unmatched` | co v katalogu chybí |

Hledání → klik na produkt → košík: `jarda_search` → `jarda_product_click` / `jarda_cart_verify` → `jarda_add_to_cart`. Duplicity nevznikají: `jarda_quote_sent` jde jen do `dataLayer` (kompatibilita s v2), ne do GA4. Shoptet při vložení do košíku posílá vlastní `add_to_cart`, ten Jarda nijak nezdvojuje.

## Testy

```bash
npm ci
```
```bash
npm test
```
```bash
npm run build
```
```bash
npm run test:e2e
```
```bash
node test/live/live.cjs
```
```bash
npm run perf
```

- `npm test`: hledání, záměry, množství a seznam, nákupní údaje ze **skutečných stránek produktů** (`test/fixtures/*.html.gz`), neuvedený počet a jednotka z indexu, AI poradce (config, neplatná adresa, složitý dotaz). 42 testů (+1 přeskočený).
- `npm run test:e2e`: 70 scénářů v Chromiu nad `demo.html` (3.2: navigace Zpět/nabídka/pokračovat, přílohy a koncept při přechodech, dvojí odeslání, dvojí vložení do košíku; 3.3: AI poradce – nová záložka, `noreferrer`, zachování košíku/seznamu/poptávky, neúspěšné a složité hledání, vypnutí v configu, měření bez osobních údajů, mobil, axe) (desktop a mobil, přístupnost axe-core, bez sítě). `PROGRESS=1` vypisuje kroky průběžně.
- `PAGES=1 node test/live/ga4-commands.cjs` (`PAGES=stable` po přepnutí): GA4 na úrovni příkazů gtag na živém webu. Každá akce dává právě 1 událost, vždy `send_to: GA4`, bez osobních údajů a bez duplicity po obnovení. 8 kontrol.
- `REAL=1 node test/live/quote-real.cjs` (`LOCAL=1` = nenasazená verze, `ONLY=files`): **skutečná** testová poptávka na info@ (předmět „TEST –“, fiktivní telefon), bez přílohy i s přílohami. Kontroluje přijetí, prázdný seznam a 0× `form_*` v GA4. Spouštět jen vědomě.
- `test/live/channel.cjs` a `consent.cjs` jsou z doby přechodu v2 → kanál. `consent.cjs` potřebuje přístup na googletagmanager.com a google-analytics.com.
- `node test/live/local.cjs` (`MOBILE=1` pro iPhone, `PAGES=1` = soubory z Pages): **nenasazená** verze z tohoto repa na živém promontaz.cz. Podstrčí se jen v testovacím prohlížeči. Obsahuje ověřený nákup do skutečného košíku Shoptetu (bez objednávky), vložený seznam a dopravu. 8 kontrol.
- `node test/live/nav.cjs` (`MOBILE=1`, `PAGES=stable`): 3.2 na živém webu – Zpět/Změnit volbu/Hlavní nabídka/Pokračovat, jednotka u ceny, soužití s vyhledáváním webu 3.2 (search-v3). Nic se neodesílá ani nevkládá. 4 kontroly.
- `node test/live/live.cjs`: 11 kontrol na živém promontaz.cz. Web se nemění, poptávka se neodešle.
- `node test/live/channel.cjs`: kanál se skutečnými soubory z Pages. Nové Zápatí se simuluje jen v testovacím prohlížeči.
- `node test/live/consent.cjs`: GA4 před a po souhlasu s cookies (gcs, měřicí ID, nic do Ads, žádné `form_*`, žádné osobní údaje).
- `npm run perf`: srovnání bez Jardy / v2 / v3 na živém webu.

## Checklist ručního testu 3.1.0 (před přepnutím stable)

Testujte na `https://www.promontaz.cz/?pmj_ver=3.1.0&pmj=test`. Zpět na výchozí verzi: `?pmj_ver=reset`.

- [ ] Telefon: „250 ks vrut konstrukční 3,5x35 zz“ → Do košíku → nabídne **1 bal. (1000 ks) = 189 Kč** → Vložit → košík v hlavičce ukáže 1 bal.
- [ ] Telefon: „kabel cyky-j 3x2,5 25 m“ → 25 m. „cyky-o 3x1,5“ → jen CYKY-O.
- [ ] Produkt s variantami (např. MAMUT GLUE FLEXI) → jen „Vybrat variantu“, nic do košíku.
- [ ] „Vložit seznam materiálu“: zkopírovat 5–10 řádků z Excelu → zaškrtávací políčka jsou vidět → Přidat vše k nacenění → poptávka (jen telefon) → e-mail na info@ s položkami a jednotkami.
- [ ] Seznam → „Stáhnout pro Excel (CSV)“ → otevřít v Excelu, diakritika a sloupce jsou v pořádku (iPhone: soubor se uloží do Souborů).
- [ ] Doprava a platba: texty odpovídají /doprava-platba/ (143,10 / 220 / 330 Kč, dřevo, palety, zdarma od 5 999 Kč s výjimkami).
- [ ] Pomalá síť (Chrome DevTools → Slow 4G): hledání do ~7 s, ověření balení ~1–2 s. Při výpadku katalogu jde vše dál k nacenění.
- [ ] GA4 DebugView: `jarda_cart_verify`, `jarda_add_to_cart` (result ok), `jarda_list_import`, `jarda_quote_accepted`.
- [ ] Přepnutí všem: `package.json → "jarda": {"stable": "3.1.0"}`, `npm run build`, commit do `main`. Rollback: zpět `"3.0.7"`.

## Checklist ručního testu před přepnutím Zápatí (3.0)

Testujte s `?pmj=test` v anonymním okně.

- [ ] **Skutečná poptávka** s 1 fotkou + 1 XLSX a jen telefonem: e-mail na info@ s předmětem „TEST – Poptávka PM-… – widget Jarda – 2 příl.“, obě přílohy, tabulka polí. Po návratu poděkování a prázdný seznam.
- [ ] Poptávka jen s e-mailem: „Odpovědět“ míří na zákazníka.
- [ ] FormSubmit ukáže kontrolu „nejste robot“: po potvrzení návrat na stejnou stránku. Po zavření bez potvrzení a návratu Jarda ukáže „možná se neodeslala“.
- [ ] Do košíku z výsledků u 2–3 různých produktů (vrut, kabel, chemie). Košík v hlavičce se aktualizuje.
- [ ] iPhone (Safari): otevření, hledání s fotkami, fotka z fotoaparátu, odeslání, Zpět z FormSubmitu.
- [ ] Android (Chrome): totéž. Klávesnice nepřekryje pole.
- [ ] Desktop: Tab a Esc, cookie lišta (ikona pod ní, otevřený panel nad ní).
- [ ] GA4 → Admin → DebugView s `?pmj=test`: přichází `jarda_open`, `jarda_search`, `jarda_quote_accepted`.
- [ ] Google Ads: v Konverzích nepřibyla žádná akce z Jardy.
