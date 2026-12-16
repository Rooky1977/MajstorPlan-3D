import type { ModuleId } from '../types/project'

export interface ModuleMeta {
  id: ModuleId
  title: string
  description: string
}

/** Registracija modula — lako dodavanje novih u budućnosti. */
export const MODULE_REGISTRY: ModuleMeta[] = [
  {
    id: 'gateFence',
    title: 'Kapija / Ograda',
    description: 'Jednokrilna ili dvokrilna kapija, stubovi, okvir, ispuna i krojna lista.',
  },
  {
    id: 'fireplace',
    title: 'Zidani kamin / Roštilj',
    description: 'Cigle, fuga, ložište, šamot, dimnjak i nadvratnik.',
  },
  {
    id: 'painting',
    title: 'Krečenje / Farbanje',
    description: 'Kvadratura, ruke, pokrivnost, grund i zaštitni materijal.',
  },
  {
    id: 'bathroom',
    title: 'Kupatilo',
    description: 'Voda, kanalizacija, keramika, hidroizolacija i optimalan raspored.',
  },
  {
    id: 'electrical',
    title: 'Elektroinstalacije',
    description: 'Struja, razvodni ormar, kablovi, FID i šeme krugova.',
  },
]
