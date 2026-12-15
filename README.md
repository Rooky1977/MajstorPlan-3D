# MajstorPlan 3D

Deterministička web aplikacija za proračun materijala i real-time 3D skicu (kapija/ograda, zidani kamin/roštilj, krečenje/farbanje).

## Princip

- Jedan izvor istine: isti parametri pokreću kalkulator i 3D geometriju.
- Bez zavisnosti od AI API-ja za rad, specifikaciju ili izvoz.
- Opcioni lokalni tekst parser: `src/services/optionalTextParser.ts`.

## Pokretanje

```bash
npm install
npm run dev
npm test
npm run build
```

## Firebase Hosting

1. `firebase login`
2. U `.firebaserc` postavi svoj project ID
3. `firebase use --add` (po potrebi)
4. `npm run firebase:deploy`

## Stack

React · TypeScript · Vite · Tailwind CSS · Three.js (`@react-three/fiber`, `@react-three/drei`) · Vitest · Zustand
