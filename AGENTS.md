# MajstorPlan 3D — pravila za agente

Ova pravila važe za **SVE** module (kapije/ograde, kamin/roštilj, farbanje i buduće module).
Primjenjuj ih pri svakoj izmjeni proračuna, specifikacije, krojne liste, nacrta ili 3D oznaka.

## 1. Validacija proračuna i krojne liste (SSOT)

- Svi rezultati prolaze kroz `normalizeModuleResult` u `src/calculators/validateResult.ts` prije prikaza tabele, krojne liste i nacrta (`computeModuleResult`).
- Zabrani `NaN`, `Infinity` i negativne količine — zamijeni / iscijepi na 0.
- Za komade (`kom` / `komplet` / `šipka`):
  - `cleanQty + wasteQty = exactTotal` (tačan zbir),
  - kolona **Ukupno** = `roundPurchase(exactTotal, cleanQty)` — **ne** `Math.ceil` na sitni otpad,
  - primjer: `1 + 0.08` → Ukupno **1**, nikad **2** osim ako je stvarno više komada/šipki.
- Krojna lista i specifikacija moraju koristiti iste dimenzije i jedinice iz aktivnog stanja projekta (isti SSOT parametri / geometrija).
- Ne uvoditi AI pozive u runtime proračun — samo deterministički kalkulatori.

## 2. Čistoća nacrta i oznaka (svi moduli)

- Kote visine, širine i razmaka idu **izvan** geometrije objekta, sa produžnim i kotnim linijama.
- Ne smiju sijeći letve, ispunu, cigle, zidove ni druge tekstualne oznake.
- Sanitizacija: `sanitizeProjectPlan` / `sanitizePlanView` u `src/plans/sanitizePlan.ts` (offset, dedupe, Ø).
- Oznaka **Ø** isključivo za okrugle/cilindrične elemente (npr. točkić). Nikad za ravne šine, ploče, zidove ili pravougaone profile.
- Renderuj jedan aktivan set kota / sloj — bez duplikata id-jeva i preklapanja tekstova.

## 3. 3D oznake

- Plutajuće dimenzije i part-chip oznake prate iste SSOT vrijednosti kao plan/spec.
- Sloj „Mjere i dimenzije” uključuje/isključuje kote; bez AI u runtimeu.

## 4. Testovi pri izmjenama

Pri izmjeni proračuna, validacije ili nacrta pokreni:

```bash
npm test -- --run
npx tsc --noEmit
npm run build
```

Dodaj / ažuriraj unit testove u `src/calculators/validateResult.test.ts` i `src/plans/sanitizePlan.test.ts`.
