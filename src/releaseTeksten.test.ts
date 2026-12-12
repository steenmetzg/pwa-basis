import { describe, expect, it } from 'vitest'
import { nieuweVersieMeldingen, teMelden, versieGezien } from './releaseTeksten.js'

const teksten = {
  releases: { '1.1': 'Tekst 1.1', '1.2': 'Tekst 1.2', '1.3': 'Tekst 1.3' },
  versies: { '1.2.3': 'Extra 1.2.3', '1.2.4': 'Extra 1.2.4' },
}

describe('teMelden (Timer AC19)', () => {
  it('eerste installatie: niets', () => {
    expect(teMelden('1.2.0', null, teksten)).toEqual([])
  })
  it('zelfde versie: niets', () => {
    expect(teMelden('1.2.3', '1.2.3', teksten)).toEqual([])
  })
  it('1.1.4 → 1.2.0: tekst van 1.2', () => {
    expect(teMelden('1.2.0', '1.1.4', teksten)).toEqual([{ release: '1.2', tekst: 'Tekst 1.2', extra: undefined }])
  })
  it('1.2.0 → 1.2.1 zonder extra: niets', () => {
    expect(teMelden('1.2.1', '1.2.0', teksten)).toEqual([])
  })
  it('1.2.1 → 1.2.3 met extra: alleen de extra tekst', () => {
    expect(teMelden('1.2.3', '1.2.1', teksten)).toEqual([{ release: '1.2', extra: 'Extra 1.2.3' }])
  })
  it('1.1.4 → 1.2.3: tekst van 1.2 met de extra tekst van 1.2.3', () => {
    expect(teMelden('1.2.3', '1.1.4', teksten)).toEqual([{ release: '1.2', tekst: 'Tekst 1.2', extra: 'Extra 1.2.3' }])
  })
  it('1.1.4 → 1.3.0: teksten van 1.3 en 1.2, nieuwste eerst, zonder tussenliggende extra teksten', () => {
    expect(teMelden('1.3.0', '1.1.4', teksten)).toEqual([
      { release: '1.3', tekst: 'Tekst 1.3', extra: undefined },
      { release: '1.2', tekst: 'Tekst 1.2', extra: undefined },
    ])
  })
  it('een release zonder tekst met wel een extra tekst toont de extra tekst', () => {
    expect(teMelden('2.0.1', '1.3.0', { releases: {}, versies: { '2.0.1': 'Extra' } })).toEqual([
      { release: '2.0', extra: 'Extra' },
    ])
  })
})

describe('nieuweVersieMeldingen', () => {
  it('onthoudt de laatst geopende versie', () => {
    const opties = { huidig: '1.2.0', sleutel: 'timer-laatst-geopende-versie', teksten }
    expect(nieuweVersieMeldingen(opties)).toEqual([])
    versieGezien(opties.sleutel, '1.1.0')
    expect(nieuweVersieMeldingen(opties)).toHaveLength(1)
    versieGezien(opties.sleutel, '1.2.0')
    expect(nieuweVersieMeldingen(opties)).toEqual([])
  })
  it('een app met oude gegevens maar zonder onthouden versie telt als bijgewerkt', () => {
    expect(
      nieuweVersieMeldingen({ huidig: '1.1.0', sleutel: 'x', teksten, eerderGebruikt: () => true }).map((m) => m.release),
    ).toEqual(['1.1'])
  })
})
