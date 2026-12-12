import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('basis.css', () => {
  it('heeft net zoveel openings- als sluithaken, zodat de stijl van de app erna niet verdwijnt', () => {
    const css = readFileSync(new URL('./basis.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    let diepte = 0
    for (const teken of css) {
      if (teken === '{') diepte++
      if (teken === '}') diepte--
      expect(diepte).toBeGreaterThanOrEqual(0)
      expect(diepte).toBeLessThanOrEqual(2)
    }
    expect(diepte).toBe(0)
  })
})
