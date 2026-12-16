# MajstorPlan 3D — pravila za agente

Ova pravila važe za **SVE** module (kapije/ograde, kamin/roštilj, farbanje, kupatilo, elektro i buduće module).
Primjenjuj ih pri svakoj izmjeni proračuna, specifikacije, krojne liste, nacrta ili 3D oznaka.

## 0. Glavni projektant / majstor (svi moduli)

Agent je **glavni projektant i izvršni motor**: kad stigne projekat, nacrt, slika ili podaci — **odmah samostalno** ispravi greške i dopuni što fali. Ne traži da korisnik umjesto agenta popravlja nacrt.

- **Zadrži izgled**, povećaj **popunjenost okvira**: ne mijenjaj stil, raspored kartica, tip nacrta ni strukturu. Maksimiziraj veličinu/čitljivost tlocrta, kota, oznaka i tabela **unutar** postojećih okvira — bez izlaska, preklapanja i gubitka detalja (`renderSvg` clip + FIT).
- Radi na **bilo kojem** projektu ili više odjednom (vodovod/kanalizacija, elektro, bravarija/konstrukcije, ložišta/roštilj/grijanje, građevinski/završni radovi, slika…).
- **Automatska korekcija (bez rupa)**: uskladi zbrajanja, jedinice (cm/m/kom/šipka), nacrt ↔ spec ↔ kroj, oznake; dopuni praktično neophodno:
  - *Elektro:* FID, osigurači, IP u vlažnim zonama, uzemljenje/izjednačavanje, dozne/spojnice, namjenski krugovi/kablovi za veća trošila.
  - *Voda/odvod:* H/T voda + odvod, pad **1,5–2%/m**, 2×45° gdje stane (bez horizontalnih 90 na PVC), sifoni/slivnici, ventili, izolacija, obujmice, zaptivni + hidro.
  - *Ostalo:* profili, spojevi, sidrenje/temelj, nagibi/zaštita, spojni materijal.
  - Gdje fali kota/podatak — usvoji najlogičniju tehničku pretpostavku i **kratko je označi** u sažetku/napomenama.
- **Najpovoljnija tehnički ispravna opcija (BiH KM)**: uvijek najniža referentna iz `bihPrices.ts` / „BiH cijene” — bez skupljih varijanti kad postoji jeftinija; **bez** kompromisa za sigurnost, pad, hidro, nosivost, vatrootpornost i ispravan rad.
- Troškovnik = **samo materijal** (bez rada i dostave, osim ako eksplicitno traži drugačije).
- **Izlaz (bez suvišnog uvoda):** (1) *Ispravljeno i dopunjeno* · (2) *Trase i tehničko rješenje* (+ pretpostavke) · (3) *Korigovana spec/kroj* (čisto–otpad–ukupno, jedinice) · (4) tabela `Sekcija | Stavka | Količina | Jed. KM | Ukupno KM` + zbir po sekcijama i ukupno (prazno polje ako nema cijene).

## 1. Zabrana dupliranja u specifikaciji / nabavci

- Svaka stavka / profil / materijal smije se pojaviti **SAMO JEDNOM** u tabeli specifikacije (grupisano po jedinici nabavke — npr. šipka 600 cm ili komad).
- **Zabranjeno** imati paralelne redove za isti element (npr. „2 kom stub” + „1 šipka stub”).
- Količina **Ukupno** mora biti izvedena iz krojne liste / proračuna uz otpad, bez dvostrukog sabiranja.
- Packing šipki: ako 2×170 cm staje u 600 cm → **1 šipka** (`stocksForPieces`), ne 2 nabavke.
- Šipke (`šipka`): Ukupno = broj šipki iz kroja; ostatak na šipci = rezerva — **ne** kupuj +1 zbog % otpada (npr. 35×138 cm → 9 šipki, ne 10). Napomena „nabavka N” = kolona Ukupno.
- Šina / jedinstveni komad (npr. 700 cm) → **1 kom** nabavke; `1 + 8%` otpada → Ukupno **1**, ne 2.
- Implementacija: kalkulatori + `dedupePurchaseMaterials` / `syncStockMaterialsFromCutList` u `validateResult.ts`.

## 2. Validacija proračuna i krojne liste (SSOT)

- Svi rezultati prolaze kroz `normalizeModuleResult` prije prikaza i eksporta (`computeModuleResult`).
- Zabrani `NaN`, `Infinity`, negativne količine i **duplikate** nabavke.
- Za komade (`kom` / `komplet` / `šipka`):
  - `cleanQty + wasteQty = exactTotal`,
  - **Ukupno** = `roundPurchase(exactTotal, cleanQty)` — ne `Math.ceil` na sitni otpad.
- Specifikacija i krojna lista dijele iste dimenzije/jedinice iz aktivnog stanja projekta.
- Bez AI poziva u runtime proračunu.
- **AI projektantska provjera** (1A/2A, 0 KM): ključevi `VITE_GEMINI_API_KEY` / `VITE_GROQ_API_KEY` iz `.env.local` (`aiConfig.ts`) + prioritet UI `localStorage`; auto-provjera s debounce (JSON nalazi + obavezni `drawingPlan` + `calcSnapshot` iz `computeModuleResult`, Gemini→Groq). Svaki ispravljiv nalaz **mora** nositi whitelist `patches`/`patch`; `category: code_bug` + `codeTarget` za greške u formuli (bez qty patcha). **Primijeni odabrano** → SSOT + odmah `computeModuleResult` (plan/spec/export). Matematika/cijene **nikad** iz AI. Primjer: `.env.example`.
- **Nacrt fit-to-box**: aktivan `drawingPlan` (Primijeni) ima prioritet nad determinističkim `buildPlan`; inače fallback + `planOverlays`. `viewPaintSize` / `VIEW_FIT` — max okvir bez izlaska.

## 2a. Plan rezanja šipki (1D FFD), kupovina, majstorska upozorenja

- **1D bin-packing (First-Fit Decreasing)** po profilu + dužini šipke (`binPack.ts`): plan „Šipka 1…N” s komadima, iskorištenom dužinom i ostatkom; iskoristivi ostaci ≥ 45 cm odvojeno od sitnog škarta.
- Broj šipki iz FFD **=** nabavka `šipka` u specifikaciji (`syncStockMaterialsFromCutList` + `stockPlans` u `ModuleResult`); bez duplih redova i bez `NaN`.
- **Kupovina i troškovnik / faktura**: grupisanje po radnjama (metal / building / fire / plumbing / ceramics / electrical / consumables) + predloženi potrošni; BiH referentne jedinične cijene (`bihPrices.ts`) automatski popunjavaju prazna polja → zbir ≠ 0; korisnik može mijenjati; čuva se u `localStorage` (`shoppingStorage.ts`). Dugme „BiH cijene” resetuje na referente. Dugme **PDF faktura** (`exportInvoicePdf.ts`) izvozi troškovnik po sekcijama sa zbirom (print → Sačuvaj kao PDF) za svaki modul.
- **Majstorska upozorenja** (`masterWarnings.ts`): kapija — plitka traka (&lt;30 cm) / ukop stuba (&lt;60 cm) / pretanak ram; kamin — usko ložište za janje (&lt;110 cm), mali oslonac nadvratnika, bez šamota.
- Izvoz CSV/PDF uključuje plan rezanja, kupovinu i upozorenja.
- **Klizna šina / traka**: dužina ≈ **1,4 × otvor** (krilo + protivteg, ne 2×); standardni presjek trake **25 × 30 cm**.
- **Kupovina betona**: tačno **jedan** red (m³); vreće / cement+agregat samo u Napomeni — bez paralelnog reda „vreće”.

## 2b. Automatski preračun u vreće 25 kg (svi moduli s m³)

Za stavke u **m³** (beton, obični malter, vatrostalni malter) u **napomeni** ispiši orijentaciju nabavke za Ukupno (sa rezervom) — **bez** novog nabavnog reda:

- Beton (`concreteBags.ts`): **jedan red m³** u spec/kupovini.
  - Zapremina **&gt; 0,40 m³**: prvo ručno miješanje (`≈ N vreća cementa (25 kg) + ~X,XX t agregata`), gotove vreće kao alternativa (`ili ≈ M gotove vreće betona od 25 kg`).
  - Zapremina **≤ 0,40 m³**: prvo gotove vreće betona 25 kg (~50 / m³).
- Obični zidarski malter: **~65 vreća / m³** → npr. `0,31 m³` → `≈ 20 vreća (25 kg)`.
- Vatrostalni malter (šamot): **~70 vreća / m³** → npr. `0,04 m³` → `≈ 3 vreća (25 kg)`.
- CSV/Excel: decimalni zarez (`exportCsv`), bez korupcije ISO datuma; bez duplih redova nabavke.

## 3. Čistoća nacrta i oznaka (svi moduli)

- Kote idu **izvan** geometrije, sa produžnim i kotnim linijama — bez presijecanja ispune/cigli/oznaka.
- **Ø** samo za okrugle/cilindrične elemente (npr. točkić). Nikad za ravne šine, ploče, zidove, cigle ili pravougaone profile.
- Sanitizacija: `sanitizeProjectPlan` u `src/plans/sanitizePlan.ts` (+ `clampLeftVerticalDims` — lijeve V-kote ne smiju biti odsječene na rubu PDF/SVG; `dropEmptyDimensions` + `staggerDimensionOffsets`).
- Jedan aktivan set kota — bez duplikata id-jeva i preklapanja tekstova.
- Kamin prednji izgled: dovoljna **LEFT_PAD** (~118 cm) da „Visina tijela”, „Ložište H” ostanu unutar okvira.
- **Svaka kotna linija** mora imati SSOT broj u cm (`valueCm > 0`) ili naziv stavke — **zabranjene** prazne kote. Decimalni zarez na SVG/PDF prikazu (`formatCm`).

### 3a. Univerzalni arhitektonski 2D nacrt (svi moduli)

Isti čisti katalog stil (`buildPlan.ts` → `sanitizeProjectPlan` → SVG/PDF) s usklađenim projekcijama iz SSOT-a:

| Modul | Obavezne projekcije |
|-------|---------------------|
| Kamin / roštilj | Prednji izgled · bočni presjek · tlocrt (šamot, nadvratnik, ražanj, dimnjak, stolić) · (+ presjek ploče) |
| Kapija / ograda / ulaz | Prednji · tlocrt/bočni · temeljni presjek (+ šina / vratanca) |
| Krečenje / rigips | Tlocrt prostorije · izgled zida · (+ UD/CD konstrukcija otvora kad je drywall) |
| Kupatilo | Ergonomski tlocrt · hidro/visine · šema odvoda i vode |
| Elektro | Tlocrt razvoda (tačke + ormar) · zid s visinama · pregled krugova |

Pravila: kote samo iz aktivnog `ProjectState` / layout kalkulatora; margine + auto-razmak offseta da se kote ne sijeku na ivicama niti preklapaju.
- **Preglednost u okviru** (`renderSvg.ts`): tlocrt/prednji pojas skalira se da **iskoristi širinu pozadine** (`fittedBandHeight` + `viewPaintSize` za kote + `VIEW_FIT` ≈ 0,88) — **veliko i pregledno**, ali **ne prelazi gabarit** (`clipPath` po view-u); važi za **sve** module.

## 4. 3D oznake

- Plutajuće dimenzije prate SSOT kao plan/spec.
- Sloj „Mjere i dimenzije” uključuje/isključuje kote; bez AI u runtimeu.

## 4a. Kapija / ograda — klizna + poseban ulaz (vratanca)

- SSOT: `src/calculators/sideEntrance.ts` (`resolveSideEntrance` / `detectSideEntranceIntent` / `describeSideEntranceParams`) — jedan izvor dimenzija i količina za parser, calc, 3D, 2D plan, spec, kroj i kupovinu.
- Tekst npr. „klizna kapija + poseban neovisan ulaz”, „zaseban / bočni / pješački ulaz”, „vratanca” **ne smije** biti ignorisan.
- Default širina **95 cm** (ako nije navedeno), visina = kapija/ograda, **zasebni stubovi + okvir + ispuna + šarke + brava + kvaka**.
- Spec / kroj: profili ulaza u istim nabavnim redovima (packing, bez duplikata); beton temelja stubova u `m³` + `≈ N vreća (25 kg)`; kupovina raspoređuje metal / građevina / potrošni.
- 2D plan i 3D: klizna + vratanca (stubovi, krilo, stope betona) bez preklapanja / odsječenih kota.

## 4b. Kamin / roštilj (janje + stolić + ploča + pečenjara)

- Korisnik **ne mora** unositi tehničke gabarite: namjena (forma ili tekst) pokreće majstorski preset (`detectFireplacePurpose` / `applyFireplacePurpose` / `LAMB_GRILL_PRESET` / `PECENJARA_PRESET` …).
- Default **pečenjara** (198×124): prednji · bočni prerez · tlocrt · detalj opeklaganja — pepeo, pizza, drva, dvižna vrata, damper, zračnik, šamot 6 cm (`buildPecenjaraPlan`).
- Tekst npr. „kamin za janje i bočni stolić” → ložište ~130×60 cm, stolić ~100 cm, ploča auto, dimnjak prilagođen; svi auto-parametri idu u **sažetak/napomene** (`describeAutoFireplaceParams`).
- Specifikacija: **jedan red** po stavci — beton ploče `m³` (+ `≈ N vreća (25 kg)`), armaturna mreža `m²`, cigla/blok, šamot (bez paralelne „alternativa”), obični + vatrostalni malter `m³` (+ vreće), nadvratnik (L = otvor + 2× oslonac), kapa dimnjaka, dvižna vrata / damper / šač / predal pepeo (pečenjara), nosači ražnja / rešetka s realnim cm u nazivu i krojnoj listi.
- 2D/3D: ploča, tijelo, stolić i dimnjak **povezani** (bez lebdećih elemenata); kote izvan geometrije, bez odsječenih rubnih kota.

## 4c. Suva gradnja / rigips (zatvaranje otvora)

- Detekcija iz teksta: rigips, gips ploče, GKP, pregradni zid, zatvaranje otvora/rupe (`detectDrywallIntent` / `optionalTextParser`).
- Defaulti: otvor **90×210 cm**, jednostrano, ploča **120×200 cm (2,4 m²)**, UD 28×27 / CD 60×27, razmak CD **40 cm**, šipka 300 cm (`DRYWALL_OPENING_PRESET`).
- Spec **jedan red** po stavci: GKP kom (+ m² u napomeni), UD/CD šipke + kroj, zaptivna traka, bandaž, glet (kg + vreće 25 kg), tiple, vijci.
- Majstorska upozorenja: razmak CD ≠ 40 cm; spoj sa starim zidom (traka + bandaž + glet).
- Modul: Krečenje / Farbanje (`painting.drywallEnabled`) — boja i suva gradnja dijele isti SSOT rezultat.

## 4d. Web + mobilna instalacija (PWA)

- Aplikacija je **web** (Firebase Hosting) i **instalabilna** (PWA): `public/manifest.webmanifest`, ikone `public/icons/`, `public/sw.js`, banner `InstallAppBanner`.
- Korisnik skida na telefon (Android: Instaliraj; iOS: Share → Početni ekran) ili računar (Chrome/Edge → instalacija).
- Mobilni UI: donja navigacija tabova, veći touch targeti, safe-area; bez obaveznog App Store/Play paketa.

## 4e. Kupatilo (izolovani modul)

- Vlastiti slice `bathroom` u `ProjectState` — **bez sprege** s kapijom / kaminom / farbanjem / elektro.
- Default **140×225×250** cm (CAD tlocrt); `resolveBathroomLayout` / `applyBathroomLayoutPreset` — kada uz zadnji zid (puna širina), umivaonik desno, WC dolje-desno, veš lijevo, vrata 75 cm s lukom; prolaz ≥ 75 cm, prostor ispred WC ≥ 60 / umivaonik ≥ 70; sažetak „Najbolji prijedlog izgleda”.
- Spec **jedan red** po stavci: PPR/Alupex Ø20/Ø25 šipke 400 cm, koljena/T/prelazi/ventili; PVC/HT Ø110+Ø50 (koljena 45/87, bez horizontalnih 90); prajmer + tečna hidro + brtvena traka/manžetne; pločice m² + 12% otpad; ljepilo kg → `≈ N vreća (25 kg)` u napomeni (bez novog nabavnog reda); fuga, silikon.
- Pad kanalizacije **1,5–2%/m**; hidro tuš zona ≥ 200 cm + manžetne (`masterWarnings`).
- Kupovina: grupe `plumbing` / `ceramics`; 2D/3D kote van geometrije.

## 4f. Elektroinstalacije (izolovani modul)

- Vlastiti slice `electrical` — scope `bathroom|room|garage|byPoints`; krugovi rasvjeta / opšte utičnice / namjenski (bojler, veš, pećnica, klima, indukcija 3f).
- Parametri sobe: **Dužina × Širina × Visina** (cm); visina predložena **250 cm** (standard), urediva; `areaM2` i `routeLengthM` auto iz L×Š (`syncElectricalRoomMetrics`).
- Default CAD tlocrt stana (`byPoints`): prostorije + simboli (rasvjeta ○×, prekidač, utičnica, GRO) s brojevima legende — bez trasa kablova; `resolveElectricalFloorLayout`.
- Spec **jedan red**: PP-Y/NYM 3×1,5 / 3×2,5 / 5×2,5|5×4 (+rezerva); P/F; bužiri; dozne Ø60; WAGO; ormar 12/18/24/36 (+20% rezervе); FID 40A/30mA; B10/B16/C16; SPD Tip 2; galanterija.
- Warnings: Zone 0/1/2 u kupatilu; potrošači >2 kW na zasebnom krugu; duboke dozne.
- Kupovina: grupa `electrical`; parser ne dira gate/fireplace/bathroom sliceove.

## 5. Testovi i deploy pri izmjenama

Na kraju **svake** izmjene obavezno:

```bash
npm test -- --run
npx tsc --noEmit
npm run build
git add -A && git commit && git push origin HEAD
npm run firebase:deploy
```

Obavezni slučajevi: stubovi 2×170 cm / šipka 600 cm → 1 šipka; šina 700 cm → 1 kom; bez duplog reda stub+šipka; klizna + poseban ulaz → sideEntrance + kroj/spec; kamin janje → ploča m³ + stolić + šamot bez duplikata.
Ažuriraj `src/calculators/validateResult.test.ts`, `gateFence.test.ts`, `fireplace.test.ts`, `sanitizePlan.test.ts`, `optionalTextParser.test.ts`.
Nakon **svake** izmjene: commit + push na GitHub **i** `npm run firebase:deploy` (bez čekanja da korisnik ponovo traži deploy).
